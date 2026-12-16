import {NextFunction, Request, Response} from 'express';
import {StatusCodes} from 'http-status-codes';
import {HttpError} from './http-error.js';
import {Middleware} from './middleware.interface.js';

export class ValidateObjectIdMiddleware implements Middleware {
  constructor(private readonly parameter: string) {}

  public execute(request: Request, _response: Response, next: NextFunction): void {
    if (!/^[\da-f]{24}$/i.test(request.params[this.parameter] ?? '')) {
      throw new HttpError(StatusCodes.BAD_REQUEST, `Некорректный идентификатор: ${this.parameter}`);
    }
    next();
  }
}
