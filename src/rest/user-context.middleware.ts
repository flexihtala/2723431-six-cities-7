import {NextFunction, Request, Response} from 'express';
import {StatusCodes} from 'http-status-codes';
import {UserService} from '../user/user-service.interface.js';
import {HttpError} from './http-error.js';
import {Middleware} from './middleware.interface.js';
import {currentUser} from './request-helpers.js';

// На этом этапе userId заменяет обязательную авторизацию для избранного.
export class UserContextMiddleware implements Middleware {
  constructor(private readonly users: UserService) {}

  public async execute(request: Request, response: Response, next: NextFunction): Promise<void> {
    const id = request.query.userId;
    if (id === undefined && currentUser(response)) {
      next();
      return;
    }
    if (typeof id !== 'string' || !/^[\da-f]{24}$/i.test(id)) {
      throw new HttpError(StatusCodes.BAD_REQUEST, 'Укажите корректный userId в параметрах запроса');
    }
    const user = await this.users.findById(id);
    if (!user) {
      throw new HttpError(StatusCodes.NOT_FOUND, 'Пользователь не найден');
    }
    response.locals.user = user;
    next();
  }
}
