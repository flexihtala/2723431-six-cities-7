import {StatusCodes} from 'http-status-codes';
import {UserDocument, UserService} from '../user/user-service.interface.js';
import {HttpError} from './http-error.js';
import {DocumentExistsMiddleware} from './document-exists.middleware.js';
import {currentUser} from './request-helpers.js';

// На этом этапе userId заменяет обязательную авторизацию для избранного.
export class UserContextMiddleware extends DocumentExistsMiddleware<UserDocument> {
  constructor(users: UserService) {
    super(users, 'user', 'Пользователь не найден', (request, response) => {
      const id = request.query.userId;
      if (id === undefined && currentUser(response)) {
        return undefined;
      }
      if (typeof id !== 'string' || !/^[\da-f]{24}$/i.test(id)) {
        throw new HttpError(StatusCodes.BAD_REQUEST, 'Укажите корректный userId в параметрах запроса');
      }
      return id;
    });
  }
}
