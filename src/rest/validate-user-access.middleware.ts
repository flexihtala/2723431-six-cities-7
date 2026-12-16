import {NextFunction, Request, Response} from 'express';
import {StatusCodes} from 'http-status-codes';
import {HttpError} from './http-error.js';
import {Middleware} from './middleware.interface.js';

export class ValidateUserAccessMiddleware implements Middleware {
  constructor(private readonly parameter: string) {}

  public execute(request: Request, response: Response, next: NextFunction): void {
    const userId = response.locals.authenticatedUserId as string | undefined;
    if (!userId) {
      throw new HttpError(StatusCodes.UNAUTHORIZED, 'Требуется авторизация');
    }
    if (userId !== request.params[this.parameter].toLowerCase()) {
      throw new HttpError(StatusCodes.FORBIDDEN, 'Можно изменять только свой профиль');
    }
    next();
  }
}
