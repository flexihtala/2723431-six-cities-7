import {Request, Response} from 'express';
import {StatusCodes} from 'http-status-codes';
import {inject, injectable} from 'inversify';
import {Config} from '../config/config.interface.js';
import {Logger} from '../logger/logger.interface.js';
import {Controller} from '../rest/controller.js';
import {DocumentExistsMiddleware} from '../rest/document-exists.middleware.js';
import {HttpError} from '../rest/http-error.js';
import {HttpMethod} from '../rest/route.interface.js';
import {ValidateDtoMiddleware} from '../rest/validate-dto.middleware.js';
import {UploadFileMiddleware} from '../rest/upload-file.middleware.js';
import {ValidateObjectIdMiddleware} from '../rest/validate-object-id.middleware.js';
import {ValidateUserAccessMiddleware} from '../rest/validate-user-access.middleware.js';
import {Component} from '../types/component.enum.js';
import {RegisterUserDto} from './dto/register-user.dto.js';
import {toUserRdo} from './rdo/user.rdo.js';
import {UserService} from './user-service.interface.js';

@injectable()
export class UserController extends Controller {
  constructor(
    @inject(Component.Logger) logger: Logger,
    @inject(Component.UserService) private readonly users: UserService,
    @inject(Component.Config) config: Config
  ) {
    super(logger, users);
    this.addRoute({path: '/', method: HttpMethod.Post, handler: this.create, middlewares: [new ValidateDtoMiddleware(RegisterUserDto)]});
    this.addRoute({path: '/:userId/avatar', method: HttpMethod.Post, handler: this.uploadAvatar, middlewares: [
      new ValidateObjectIdMiddleware('userId'),
      new ValidateUserAccessMiddleware('userId'),
      new UploadFileMiddleware(config.get('uploadDirectory'), 'avatar', ['image/jpeg', 'image/png'], logger),
      new DocumentExistsMiddleware(users, 'userId', 'Пользователь не найден')
    ]});
  }

  public async uploadAvatar(request: Request, response: Response): Promise<void> {
    const file = request.file as Express.Multer.File;
    const user = await this.users.updateAvatar(request.params.userId, `/uploads/${file.filename}`);
    // Документ может быть удалён параллельно, уже после middleware.
    if (!user) {
      throw new HttpError(StatusCodes.NOT_FOUND, 'Пользователь не найден');
    }
    this.ok(response, toUserRdo(user));
  }

  public async create(request: Request<Record<string, string>, unknown, RegisterUserDto>, response: Response): Promise<void> {
    const dto = request.body;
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
