import {Response, Router} from 'express';
import asyncHandler from 'express-async-handler';
import {StatusCodes} from 'http-status-codes';
import {injectable} from 'inversify';
import {Logger} from '../logger/logger.interface.js';
import {UserService} from '../user/user-service.interface.js';
import {ControllerInterface} from './controller.interface.js';
import {DocumentExistsMiddleware} from './document-exists.middleware.js';
import {Route} from './route.interface.js';

@injectable()
export abstract class Controller implements ControllerInterface {
  public readonly router = Router();

  constructor(private readonly logger: Logger, private readonly authUsers: UserService) {}

  public addRoute(route: Route): void {
    const middlewares = route.middlewares ?? [];
    const loadAuthenticatedUser = new DocumentExistsMiddleware(this.authUsers, 'user', 'Недействительный токен',
      (_request, response) => response.locals.authenticatedUserId as string | undefined, StatusCodes.UNAUTHORIZED);
    const chain = [
      ...middlewares.filter((middleware) => !middleware.usesDatabase),
      loadAuthenticatedUser,
      ...middlewares.filter((middleware) => middleware.usesDatabase)
    ];
    this.router[route.method](route.path, ...chain.map((middleware) => asyncHandler(middleware.execute.bind(middleware))), asyncHandler(route.handler.bind(this)));
    this.logger.info(`Маршрут зарегистрирован: ${route.method.toUpperCase()} ${route.path}`);
  }

  public send<T>(response: Response, statusCode: number, data: T): void {
    response.status(statusCode).json(data);
  }

  public ok<T>(response: Response, data: T): void {
    this.send(response, StatusCodes.OK, data);
  }

  public created<T>(response: Response, data: T, location?: string): void {
    if (location) {
      response.location(location);
    }
    this.send(response, StatusCodes.CREATED, data);
  }

  public noContent(response: Response): void {
    response.status(StatusCodes.NO_CONTENT).end();
  }
}
