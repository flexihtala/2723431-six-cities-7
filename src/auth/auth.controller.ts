import {Request, Response} from 'express';
import {StatusCodes} from 'http-status-codes';
import {inject, injectable} from 'inversify';
import {Logger} from '../logger/logger.interface.js';
import {Controller} from '../rest/controller.js';
import {HttpError} from '../rest/http-error.js';
import {PrivateRouteMiddleware} from '../rest/private-route.middleware.js';
import {requireUser} from '../rest/request-helpers.js';
import {HttpMethod} from '../rest/route.interface.js';
import {transformDto} from '../rest/transform-dto.js';
import {ValidateDtoMiddleware} from '../rest/validate-dto.middleware.js';
import {Component} from '../types/component.enum.js';
import {toUserRdo} from '../user/rdo/user.rdo.js';
import {UserService} from '../user/user-service.interface.js';
import {AuthService} from './auth-service.interface.js';
import {LoginDto} from './dto/login.dto.js';
import {TokenRdo} from './rdo/token.rdo.js';

@injectable()
export class AuthController extends Controller {
  constructor(
    @inject(Component.Logger) logger: Logger,
    @inject(Component.UserService) private readonly users: UserService,
    @inject(Component.AuthService) private readonly auth: AuthService
  ) {
    super(logger, users);
    this.addRoute({path: '/login', method: HttpMethod.Post, handler: this.create, middlewares: [new ValidateDtoMiddleware(LoginDto)]});
    this.addRoute({path: '/status', method: HttpMethod.Get, handler: this.show, middlewares: [new PrivateRouteMiddleware()]});
  }

  public async create(request: Request<Record<string, string>, unknown, LoginDto>, response: Response): Promise<void> {
    const dto = request.body;
    const user = await this.users.verifyCredentials(dto.email, dto.password);
    if (!user) {
      throw new HttpError(StatusCodes.UNAUTHORIZED, 'Неверный email или пароль');
    }
    this.ok(response, transformDto(TokenRdo, {token: await this.auth.createToken(user.id)}));
  }

  public show(_request: Request, response: Response): void {
    this.ok(response, toUserRdo(requireUser(response)));
  }
}
