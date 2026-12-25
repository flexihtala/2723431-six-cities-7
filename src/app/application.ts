import {Server} from 'node:http';
import {fileURLToPath} from 'node:url';
import {resolve as resolvePath} from 'node:path';
import express, {Express} from 'express';
import {StatusCodes} from 'http-status-codes';
import {inject, injectable} from 'inversify';
import {authenticate} from '../auth/auth.middleware.js';
import {AuthService} from '../auth/auth-service.interface.js';
import {Config} from '../config/config.interface.js';
import {getDatabaseUri} from '../config/convict.config.js';
import {DatabaseClient} from '../database/database-client.interface.js';
import {Logger} from '../logger/logger.interface.js';
import {ControllerInterface} from '../rest/controller.interface.js';
import {ExceptionFilter} from '../rest/exception-filter.interface.js';
import {HttpError} from '../rest/http-error.js';
import {Component} from '../types/component.enum.js';

@injectable()
export class Application {
  public readonly app: Express = express();
  private server?: Server;

  constructor(
    @inject(Component.Logger) private readonly logger: Logger,
    @inject(Component.Config) private readonly config: Config,
    @inject(Component.DatabaseClient) private readonly database: DatabaseClient,
    @inject(Component.AuthService) private readonly auth: AuthService,
    @inject(Component.OfferController) private readonly offers: ControllerInterface,
    @inject(Component.UserController) private readonly users: ControllerInterface,
    @inject(Component.AuthController) private readonly authController: ControllerInterface,
    @inject(Component.FavoriteController) private readonly favorites: ControllerInterface,
    @inject(Component.CommentController) private readonly comments: ControllerInterface,
    @inject(Component.ExceptionFilter) private readonly exceptionFilter: ExceptionFilter
  ) {}

  public initMiddleware(): void {
    this.app.use(express.json());
    this.app.use('/images', express.static(fileURLToPath(new URL('../../markup/img', import.meta.url))));
    this.app.use('/uploads', express.static(resolvePath(this.config.get('uploadDirectory'))));
    this.app.use(authenticate(this.auth));
  }

  public initControllers(): void {
    this.app.use('/api/v1/offers', this.comments.router);
    this.app.use('/api/v1/offers', this.offers.router);
    this.app.use('/api/v1/users', this.users.router);
    this.app.use('/api/v1/auth', this.authController.router);
    this.app.use('/api/v1/favorites', this.favorites.router);
  }

  public initExceptionFilters(): void {
    this.app.use((_request, _response, next) => {
      next(new HttpError(StatusCodes.NOT_FOUND, 'Маршрут не найден'));
    });
    this.app.use(this.exceptionFilter.catch.bind(this.exceptionFilter));
  }

  public async init(): Promise<Server> {
    await this.database.connect(getDatabaseUri({
      dbHost: this.config.get('dbHost'), dbPort: this.config.get('dbPort'), dbName: this.config.get('dbName')
    }));
    try {
      this.initMiddleware();
      this.initControllers();
      this.initExceptionFilters();
      const port = this.config.get('port');
      const server = await new Promise<Server>((resolve, reject) => {
        const httpServer = this.app.listen(port);
        httpServer.once('error', reject);
        httpServer.once('listening', () => {
          httpServer.off('error', reject);
          resolve(httpServer);
        });
      });
      this.server = server;
      this.logger.info(`Сервер запущен на http://localhost:${port}/api/v1`);
      return server;
    } catch (error) {
      await this.database.disconnect();
      throw error;
    }
  }

  public async close(): Promise<void> {
    if (this.server?.listening) {
      await new Promise<void>((resolve, reject) => {
        this.server?.close((error) => error ? reject(error) : resolve());
      });
    }
    await this.database.disconnect();
  }
}
