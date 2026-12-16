import {NextFunction, Request, Response} from 'express';
import {StatusCodes} from 'http-status-codes';
import {OfferDocument} from '../offers/offer-service.interface.js';
import {getDocument} from './document-exists.middleware.js';
import {HttpError} from './http-error.js';
import {Middleware} from './middleware.interface.js';
import {requireUser} from './request-helpers.js';

export class OfferOwnerMiddleware implements Middleware {
  public readonly usesDatabase = true;

  public execute(_request: Request, response: Response, next: NextFunction): void {
    const user = requireUser(response);
    const offer = getDocument<OfferDocument>(response, 'offerId');
    if (offer.author._id.toString() !== user.id) {
      throw new HttpError(StatusCodes.FORBIDDEN, 'Можно изменять и удалять только свои предложения');
    }
    next();
  }
}
