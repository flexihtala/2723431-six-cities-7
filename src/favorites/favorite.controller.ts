import {Request, Response} from 'express';
import {inject, injectable} from 'inversify';
import {Logger} from '../logger/logger.interface.js';
import {OfferDocument, OfferService} from '../offers/offer-service.interface.js';
import {toOfferSummaryRdo} from '../offers/rdo/offer.rdo.js';
import {Controller} from '../rest/controller.js';
import {DocumentExistsMiddleware, getDocument} from '../rest/document-exists.middleware.js';
import {PrivateRouteMiddleware} from '../rest/private-route.middleware.js';
import {requireUser} from '../rest/request-helpers.js';
import {HttpMethod} from '../rest/route.interface.js';
import {ValidateObjectIdMiddleware} from '../rest/validate-object-id.middleware.js';
import {UserService} from '../user/user-service.interface.js';
import {Component} from '../types/component.enum.js';
import {FavoriteService} from './favorite-service.interface.js';

@injectable()
export class FavoriteController extends Controller {
  constructor(
    @inject(Component.Logger) logger: Logger,
    @inject(Component.FavoriteService) private readonly favorites: FavoriteService,
    @inject(Component.OfferService) offers: OfferService,
    @inject(Component.UserService) users: UserService
  ) {
    super(logger, users);
    const offerExists = new DocumentExistsMiddleware(offers, 'offerId', 'Предложение не найдено');
    this.addRoute({path: '/', method: HttpMethod.Get, handler: this.index, middlewares: [new PrivateRouteMiddleware()]});
    this.addRoute({path: '/:offerId', method: HttpMethod.Put, handler: this.create,
      middlewares: [new PrivateRouteMiddleware(), new ValidateObjectIdMiddleware('offerId'), offerExists]});
    this.addRoute({path: '/:offerId', method: HttpMethod.Delete, handler: this.delete,
      middlewares: [new PrivateRouteMiddleware(), new ValidateObjectIdMiddleware('offerId'), offerExists]});
  }

  public async index(_request: Request, response: Response): Promise<void> {
    const user = requireUser(response);
    const offers = await this.favorites.findByUserId(user.id);
    this.ok(response, offers.map((offer) => toOfferSummaryRdo(offer, true)));
  }

  public async create(_request: Request, response: Response): Promise<void> {
    const user = requireUser(response);
    const offer = getDocument<OfferDocument>(response, 'offerId');
    await this.favorites.add({user: user._id, offer: offer._id});
    this.ok(response, toOfferSummaryRdo(offer, true));
  }

  public async delete(_request: Request, response: Response): Promise<void> {
    const user = requireUser(response);
    const offer = getDocument<OfferDocument>(response, 'offerId');
    await this.favorites.remove(user.id, offer.id);
    this.noContent(response);
  }

}
