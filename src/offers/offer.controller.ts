import {Request, Response} from 'express';
import {StatusCodes} from 'http-status-codes';
import {inject, injectable} from 'inversify';
import {FavoriteService} from '../favorites/favorite-service.interface.js';
import {Logger} from '../logger/logger.interface.js';
import {Controller} from '../rest/controller.js';
import {DocumentExistsMiddleware, getDocument} from '../rest/document-exists.middleware.js';
import {HttpError} from '../rest/http-error.js';
import {currentUser, offerId} from '../rest/request-helpers.js';
import {HttpMethod} from '../rest/route.interface.js';
import {ValidateDtoMiddleware} from '../rest/validate-dto.middleware.js';
import {ValidateObjectIdMiddleware} from '../rest/validate-object-id.middleware.js';
import {Component} from '../types/component.enum.js';
import {City} from '../types/offer.type.js';
import {UserDocument, UserService} from '../user/user-service.interface.js';
import {OfferBodyDto} from './dto/offer-body.dto.js';
import {UpdateOfferBodyDto} from './dto/update-offer-body.dto.js';
import {OfferDocument, OfferService} from './offer-service.interface.js';
import {toOfferRdo, toOfferSummaryRdo} from './rdo/offer.rdo.js';

@injectable()
export class OfferController extends Controller {
  constructor(
    @inject(Component.Logger) logger: Logger,
    @inject(Component.OfferService) private readonly offers: OfferService,
    @inject(Component.FavoriteService) private readonly favorites: FavoriteService,
    @inject(Component.UserService) users: UserService
  ) {
    super(logger, users);
    const offerExists = new DocumentExistsMiddleware(offers, 'offerId', 'Предложение не найдено');
    const authorExists = new DocumentExistsMiddleware(users, 'author', 'Автор предложения не найден',
      (_request, response) => getDocument<OfferDocument>(response, 'offerId').author._id.toString());
    this.addRoute({path: '/', method: HttpMethod.Get, handler: this.index});
    this.addRoute({path: '/', method: HttpMethod.Post, handler: this.create, middlewares: [
      new ValidateDtoMiddleware(OfferBodyDto),
      new DocumentExistsMiddleware(users, 'author', 'Автор предложения не найден', (request) => request.body.author)
    ]});
    this.addRoute({path: '/premium/:city', method: HttpMethod.Get, handler: this.premium});
    this.addRoute({path: '/:offerId', method: HttpMethod.Get, handler: this.show,
      middlewares: [new ValidateObjectIdMiddleware('offerId'), offerExists, authorExists]});
    this.addRoute({path: '/:offerId', method: HttpMethod.Patch, handler: this.update,
      middlewares: [new ValidateObjectIdMiddleware('offerId'), new ValidateDtoMiddleware(UpdateOfferBodyDto, true), offerExists, authorExists]});
    this.addRoute({path: '/:offerId', method: HttpMethod.Delete, handler: this.delete,
      middlewares: [new ValidateObjectIdMiddleware('offerId'), offerExists]});
  }

  public async index(request: Request, response: Response): Promise<void> {
    if (request.query.limit !== undefined && (typeof request.query.limit !== 'string' || !/^\d+$/.test(request.query.limit))) {
      throw new HttpError(StatusCodes.BAD_REQUEST, 'limit должен быть положительным целым числом');
    }
    const limit = request.query.limit === undefined ? 60 : Number(request.query.limit);
    if (!Number.isSafeInteger(limit) || limit < 1) {
      throw new HttpError(StatusCodes.BAD_REQUEST, 'limit должен быть положительным целым числом');
    }
    const offers = await this.offers.findMany(limit);
    this.ok(response, await this.summaries(offers, response));
  }

  public async premium(request: Request, response: Response): Promise<void> {
    if (!['Paris', 'Cologne', 'Brussels', 'Amsterdam', 'Hamburg', 'Dusseldorf'].includes(request.params.city)) {
      throw new HttpError(StatusCodes.BAD_REQUEST, 'Неизвестный город');
    }
    const offers = await this.offers.findPremiumByCity(request.params.city as City);
    this.ok(response, await this.summaries(offers, response));
  }

  public async show(_request: Request, response: Response): Promise<void> {
    const offer = getDocument<OfferDocument>(response, 'offerId');
    const author = getDocument<UserDocument>(response, 'author');
    const user = currentUser(response);
    const isFavorite = user ? await this.favorites.exists(user.id, offer.id) : false;
    this.ok(response, toOfferRdo(offer, author, isFavorite));
  }

  public async create(request: Request<Record<string, string>, unknown, OfferBodyDto>, response: Response): Promise<void> {
    const {author, ...dto} = request.body;
    const user = author ? getDocument<UserDocument>(response, 'author') : currentUser(response);
    if (!user) {
      throw new HttpError(StatusCodes.BAD_REQUEST, 'Укажите существующего автора предложения в поле author');
    }
    const offer = await this.offers.create({...dto, author: user._id});
    this.created(response, toOfferRdo(offer, user), `/api/v1/offers/${offer.id}`);
  }

  public async update(request: Request<Record<string, string>, unknown, Partial<UpdateOfferBodyDto>>, response: Response): Promise<void> {
    const id = offerId(request);
    const user = getDocument<UserDocument>(response, 'author');
    const dto = request.body;
    const offer = await this.offers.updateById(id, user.id, dto);
    if (!offer) {
      throw new HttpError(StatusCodes.NOT_FOUND, 'Предложение не найдено');
    }
    const viewer = currentUser(response);
    this.ok(response, toOfferRdo(offer, user, viewer ? await this.favorites.exists(viewer.id, id) : false));
  }

  public async delete(request: Request, response: Response): Promise<void> {
    const id = offerId(request);
    const existing = getDocument<OfferDocument>(response, 'offerId');
    if (!await this.offers.deleteById(id, existing.author._id.toString())) {
      throw new HttpError(StatusCodes.NOT_FOUND, 'Предложение не найдено');
    }
    this.noContent(response);
  }

  private async summaries(offers: OfferDocument[], response: Response): Promise<ReturnType<typeof toOfferSummaryRdo>[]> {
    const user = currentUser(response);
    const favorites = user ? await this.favorites.findByUserId(user.id) : [];
    const ids = new Set(favorites.map((offer) => offer.id));
    return offers.map((offer) => toOfferSummaryRdo(offer, ids.has(offer.id)));
  }
}
