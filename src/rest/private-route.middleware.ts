import {NextFunction, Request, Response} from 'express';
import {StatusCodes} from 'http-status-codes';
import {HttpError} from './http-error.js';
import {Middleware} from './middleware.interface.js';

export class PrivateRouteMiddleware implements Middleware {
  public execute(_request: Request, response: Response, next: NextFunction): void {
    if (!response.locals.authenticatedUserId) {
      throw new HttpError(StatusCodes.UNAUTHORIZED, 'Требуется авторизация');
    }
    next();
  }
}
