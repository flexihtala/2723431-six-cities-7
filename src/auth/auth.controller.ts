import {Request, Response} from 'express';
import {StatusCodes} from 'http-status-codes';
import {inject, injectable} from 'inversify';
import {Logger} from '../logger/logger.interface.js';
import {Controller} from '../rest/controller.js';
import {HttpError} from '../rest/http-error.js';
import {requireUser} from '../rest/request-helpers.js';
import {HttpMethod} from '../rest/route.interface.js';
import {transformDto} from '../rest/transform-dto.js';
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
    super(logger);
    this.addRoute({path: '/login', method: HttpMethod.Post, handler: this.login});
    this.addRoute({path: '/status', method: HttpMethod.Get, handler: this.status});
  }

  public async login(request: Request<Record<string, string>, unknown, LoginDto>, response: Response): Promise<void> {
    const dto = transformDto(LoginDto, request.body);
    const user = await this.users.verifyCredentials(dto.email, dto.password);
    if (!user) {
      throw new HttpError(StatusCodes.UNAUTHORIZED, 'Неверный email или пароль');
    }
    this.ok(response, transformDto(TokenRdo, {token: this.auth.createToken(user.id)}));
  }

  public status(_request: Request, response: Response): void {
    this.ok(response, toUserRdo(requireUser(response)));
  }
}
