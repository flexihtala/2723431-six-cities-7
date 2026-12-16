import {Request, Response} from 'express';
import {StatusCodes} from 'http-status-codes';
import {inject, injectable} from 'inversify';
import {Logger} from '../logger/logger.interface.js';
import {Controller} from '../rest/controller.js';
import {HttpError} from '../rest/http-error.js';
import {currentUser} from '../rest/request-helpers.js';
import {HttpMethod} from '../rest/route.interface.js';
import {transformDto} from '../rest/transform-dto.js';
import {Component} from '../types/component.enum.js';
import {RegisterUserDto} from './dto/register-user.dto.js';
import {toUserRdo} from './rdo/user.rdo.js';
import {UserService} from './user-service.interface.js';

@injectable()
export class UserController extends Controller {
  constructor(
    @inject(Component.Logger) logger: Logger,
    @inject(Component.UserService) private readonly users: UserService
  ) {
    super(logger);
    this.addRoute({path: '/', method: HttpMethod.Post, handler: this.create});
  }

  public async create(request: Request<Record<string, string>, unknown, RegisterUserDto>, response: Response): Promise<void> {
    if (currentUser(response)) {
      throw new HttpError(StatusCodes.FORBIDDEN, 'Регистрация доступна только анонимному клиенту');
    }
    const dto = transformDto(RegisterUserDto, request.body);
    if (await this.users.findByEmail(dto.email)) {
      throw new HttpError(StatusCodes.CONFLICT, 'Пользователь с таким email уже существует');
    }
    try {
      const user = await this.users.create(dto);
      this.created(response, toUserRdo(user));
    } catch (error) {
      if (error instanceof Error && 'code' in error && error.code === 11000) {
        throw new HttpError(StatusCodes.CONFLICT, 'Пользователь с таким email уже существует');
      }
      throw error;
    }
  }
}
