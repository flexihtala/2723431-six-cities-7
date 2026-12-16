import {NextFunction, Request, Response} from 'express';
import {StatusCodes} from 'http-status-codes';
import {HttpError} from './http-error.js';
import {Middleware} from './middleware.interface.js';
import {currentUser} from './request-helpers.js';

export class AnonymousOnlyMiddleware implements Middleware {
  public readonly usesDatabase = true;

  public execute(_request: Request, response: Response, next: NextFunction): void {
    if (currentUser(response)) {
      throw new HttpError(StatusCodes.FORBIDDEN, 'Регистрация доступна только анонимным клиентам');
    }
    next();
  }
}
