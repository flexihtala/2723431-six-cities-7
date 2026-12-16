import {Request, Response} from 'express';
import {StatusCodes} from 'http-status-codes';
import {UserDocument} from '../user/user-service.interface.js';
import {HttpError} from './http-error.js';

export function currentUser(response: Response): UserDocument | undefined {
  return response.locals.user as UserDocument | undefined;
}

export function requireUser(response: Response): UserDocument {
  const user = currentUser(response);
  if (!user) {
    throw new HttpError(StatusCodes.UNAUTHORIZED, 'Требуется авторизация');
  }
  return user;
}

export function offerId(request: Request): string {
  const id = request.params.offerId;
  if (!/^[\da-f]{24}$/i.test(id)) {
    throw new HttpError(StatusCodes.BAD_REQUEST, 'Некорректный идентификатор предложения');
  }
  return id;
}
