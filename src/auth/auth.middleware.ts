import {RequestHandler} from 'express';
import asyncHandler from 'express-async-handler';
import {StatusCodes} from 'http-status-codes';
import {HttpError} from '../rest/http-error.js';
import {AuthService} from './auth-service.interface.js';

export function authenticate(auth: AuthService): RequestHandler {
  return asyncHandler(async (request, response, next) => {
    const header = request.header('Authorization');
    if (header !== undefined) {
      const match = /^Bearer (\S+)$/i.exec(header);
      const user = match ? await auth.authenticate(match[1]) : null;
      if (!user) {
        throw new HttpError(StatusCodes.UNAUTHORIZED, 'Недействительный токен');
      }
      response.locals.user = user;
    }
    next();
  });
}
