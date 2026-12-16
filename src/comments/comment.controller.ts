import {Request, Response} from 'express';
import {StatusCodes} from 'http-status-codes';
import {inject, injectable} from 'inversify';
import {Logger} from '../logger/logger.interface.js';
import {OfferService} from '../offers/offer-service.interface.js';
import {Controller} from '../rest/controller.js';
import {HttpError} from '../rest/http-error.js';
import {currentUser, offerId} from '../rest/request-helpers.js';
import {HttpMethod} from '../rest/route.interface.js';
import {ValidateDtoMiddleware} from '../rest/validate-dto.middleware.js';
import {ValidateObjectIdMiddleware} from '../rest/validate-object-id.middleware.js';
import {Component} from '../types/component.enum.js';
import {toUserRdo} from '../user/rdo/user.rdo.js';
import {UserService} from '../user/user-service.interface.js';
import {CommentDocument, CommentService} from './comment-service.interface.js';
import {CommentBodyDto} from './dto/comment-body.dto.js';

@injectable()
export class CommentController extends Controller {
  constructor(
    @inject(Component.Logger) logger: Logger,
    @inject(Component.CommentService) private readonly comments: CommentService,
    @inject(Component.OfferService) private readonly offers: OfferService,
    @inject(Component.UserService) private readonly users: UserService
  ) {
    super(logger);
    this.addRoute({path: '/:offerId/comments', method: HttpMethod.Get, handler: this.index,
      middlewares: [new ValidateObjectIdMiddleware('offerId')]});
    this.addRoute({path: '/:offerId/comments', method: HttpMethod.Post, handler: this.create,
      middlewares: [new ValidateObjectIdMiddleware('offerId'), new ValidateDtoMiddleware(CommentBodyDto)]});
  }

  public async index(request: Request, response: Response): Promise<void> {
    await this.findOffer(offerId(request));
    const comments = await this.comments.findByOfferId(offerId(request));
    this.ok(response, await Promise.all(comments.map((comment) => this.toRdo(comment))));
  }

  public async create(request: Request<Record<string, string>, unknown, CommentBodyDto>, response: Response): Promise<void> {
    const offer = await this.findOffer(offerId(request));
    const {author, text, rating} = request.body;
    const user = author ? await this.users.findById(author) : currentUser(response);
    if (!user) {
      throw new HttpError(StatusCodes.BAD_REQUEST, 'Укажите существующего автора комментария в поле author');
    }
    const comment = await this.comments.create({text, rating, author: user._id, offer: offer._id});
    this.created(response, await this.toRdo(comment));
  }

  private async findOffer(id: string) {
    const offer = await this.offers.findById(id);
    if (!offer) {
      throw new HttpError(StatusCodes.NOT_FOUND, 'Предложение не найдено');
    }
    return offer;
  }

  private async toRdo(comment: CommentDocument) {
    const author = await this.users.findById(comment.author._id.toString());
    if (!author) {
      throw new HttpError(StatusCodes.NOT_FOUND, 'Автор комментария не найден');
    }
    return {id: comment.id, text: comment.text, rating: comment.rating,
      publicationDate: comment.publicationDate, author: toUserRdo(author)};
  }
}
