import {Request, Response} from 'express';
import {StatusCodes} from 'http-status-codes';
import {inject, injectable} from 'inversify';
import {FavoriteService} from '../favorites/favorite-service.interface.js';
import {Logger} from '../logger/logger.interface.js';
import {Controller} from '../rest/controller.js';
import {HttpError} from '../rest/http-error.js';
import {currentUser, offerId, requireUser} from '../rest/request-helpers.js';
import {HttpMethod} from '../rest/route.interface.js';
import {transformDto} from '../rest/transform-dto.js';
import {Component} from '../types/component.enum.js';
import {City} from '../types/offer.type.js';
import {UserService} from '../user/user-service.interface.js';
import {OfferBodyDto} from './dto/offer-body.dto.js';
import {OfferDocument, OfferService} from './offer-service.interface.js';
import {toOfferRdo, toOfferSummaryRdo} from './rdo/offer.rdo.js';

@injectable()
export class OfferController extends Controller {
  constructor(
    @inject(Component.Logger) logger: Logger,
    @inject(Component.OfferService) private readonly offers: OfferService,
    @inject(Component.FavoriteService) private readonly favorites: FavoriteService,
    @inject(Component.UserService) private readonly users: UserService
  ) {
    super(logger);
    this.addRoute({path: '/', method: HttpMethod.Get, handler: this.list});
    this.addRoute({path: '/', method: HttpMethod.Post, handler: this.create});
    this.addRoute({path: '/premium/:city', method: HttpMethod.Get, handler: this.premium});
    this.addRoute({path: '/:offerId', method: HttpMethod.Get, handler: this.show});
    this.addRoute({path: '/:offerId', method: HttpMethod.Patch, handler: this.update});
    this.addRoute({path: '/:offerId', method: HttpMethod.Delete, handler: this.delete});
  }

  public async list(request: Request, response: Response): Promise<void> {
    const limit = request.query.limit === undefined ? 60 : Number(request.query.limit);
    if (!Number.isSafeInteger(limit) || limit < 1) {
      throw new HttpError(StatusCodes.BAD_REQUEST, 'limit должен быть положительным целым числом');
    }
    const offers = await this.offers.findMany(limit);
    this.ok(response, await this.summaries(offers, response));
  }

  public async premium(request: Request, response: Response): Promise<void> {
    const offers = await this.offers.findPremiumByCity(request.params.city as City);
    this.ok(response, await this.summaries(offers, response));
  }

  public async show(request: Request, response: Response): Promise<void> {
    const offer = await this.findOffer(offerId(request));
    const author = await this.users.findById(offer.author._id.toString());
    if (!author) {
      throw new Error('Автор предложения не найден');
    }
    const user = currentUser(response);
    const isFavorite = user ? await this.favorites.exists(user.id, offer.id) : false;
    this.ok(response, toOfferRdo(offer, author, isFavorite));
  }

  public async create(request: Request<Record<string, string>, unknown, OfferBodyDto>, response: Response): Promise<void> {
    const user = requireUser(response);
    const dto = transformDto(OfferBodyDto, request.body);
    const offer = await this.offers.create({...dto, author: user._id});
    this.created(response, toOfferRdo(offer, user), `/api/v1/offers/${offer.id}`);
  }

  public async update(request: Request<Record<string, string>, unknown, Partial<OfferBodyDto>>, response: Response): Promise<void> {
    const user = requireUser(response);
    const id = offerId(request);
    const existing = await this.findOffer(id);
    this.checkOwner(existing, user.id);
    const dto = transformDto(OfferBodyDto, request.body);
    const offer = await this.offers.updateById(id, user.id, dto);
    if (!offer) {
      throw new HttpError(StatusCodes.NOT_FOUND, 'Предложение не найдено');
    }
    this.ok(response, toOfferRdo(offer, user, await this.favorites.exists(user.id, id)));
  }

  public async delete(request: Request, response: Response): Promise<void> {
    const user = requireUser(response);
    const id = offerId(request);
    this.checkOwner(await this.findOffer(id), user.id);
    if (!await this.offers.deleteById(id, user.id)) {
      throw new HttpError(StatusCodes.NOT_FOUND, 'Предложение не найдено');
    }
    this.noContent(response);
  }

  private async findOffer(id: string): Promise<OfferDocument> {
    const offer = await this.offers.findById(id);
    if (!offer) {
      throw new HttpError(StatusCodes.NOT_FOUND, 'Предложение не найдено');
    }
    return offer;
  }

  private checkOwner(offer: OfferDocument, userId: string): void {
    if (offer.author._id.toString() !== userId) {
      throw new HttpError(StatusCodes.FORBIDDEN, 'Можно изменять и удалять только свои предложения');
    }
  }

  private async summaries(offers: OfferDocument[], response: Response): Promise<ReturnType<typeof toOfferSummaryRdo>[]> {
    const user = currentUser(response);
    const favorites = user ? await this.favorites.findByUserId(user.id) : [];
    const ids = new Set(favorites.map((offer) => offer.id));
    return offers.map((offer) => toOfferSummaryRdo(offer, ids.has(offer.id)));
  }
}
