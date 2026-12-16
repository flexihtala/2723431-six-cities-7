import {Request, Response} from 'express';
import {StatusCodes} from 'http-status-codes';
import {inject, injectable} from 'inversify';
import {Logger} from '../logger/logger.interface.js';
import {OfferDocument, OfferService} from '../offers/offer-service.interface.js';
import {toOfferSummaryRdo} from '../offers/rdo/offer.rdo.js';
import {Controller} from '../rest/controller.js';
import {HttpError} from '../rest/http-error.js';
import {offerId, requireUser} from '../rest/request-helpers.js';
import {HttpMethod} from '../rest/route.interface.js';
import {UserContextMiddleware} from '../rest/user-context.middleware.js';
import {ValidateObjectIdMiddleware} from '../rest/validate-object-id.middleware.js';
import {UserService} from '../user/user-service.interface.js';
import {Component} from '../types/component.enum.js';
import {FavoriteService} from './favorite-service.interface.js';

@injectable()
export class FavoriteController extends Controller {
  constructor(
    @inject(Component.Logger) logger: Logger,
    @inject(Component.FavoriteService) private readonly favorites: FavoriteService,
    @inject(Component.OfferService) private readonly offers: OfferService,
    @inject(Component.UserService) users: UserService
  ) {
    super(logger);
    this.addRoute({path: '/', method: HttpMethod.Get, handler: this.index, middlewares: [new UserContextMiddleware(users)]});
    this.addRoute({path: '/:offerId', method: HttpMethod.Put, handler: this.create, middlewares: [new ValidateObjectIdMiddleware('offerId'), new UserContextMiddleware(users)]});
    this.addRoute({path: '/:offerId', method: HttpMethod.Delete, handler: this.delete, middlewares: [new ValidateObjectIdMiddleware('offerId'), new UserContextMiddleware(users)]});
  }

  public async index(_request: Request, response: Response): Promise<void> {
    const user = requireUser(response);
    const offers = await this.favorites.findByUserId(user.id);
    this.ok(response, offers.map((offer) => toOfferSummaryRdo(offer, true)));
  }

  public async create(request: Request, response: Response): Promise<void> {
    const user = requireUser(response);
    const offer = await this.findOffer(offerId(request));
    await this.favorites.add({user: user._id, offer: offer._id});
    this.ok(response, toOfferSummaryRdo(offer, true));
  }

  public async delete(request: Request, response: Response): Promise<void> {
    const user = requireUser(response);
    const offer = await this.findOffer(offerId(request));
    await this.favorites.remove(user.id, offer.id);
    this.noContent(response);
  }

  private async findOffer(id: string): Promise<OfferDocument> {
    const offer = await this.offers.findById(id);
    if (!offer) {
      throw new HttpError(StatusCodes.NOT_FOUND, 'Предложение не найдено');
    }
    return offer;
  }
}
