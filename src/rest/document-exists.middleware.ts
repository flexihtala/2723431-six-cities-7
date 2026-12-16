import {NextFunction, Request, Response} from 'express';
import {StatusCodes} from 'http-status-codes';
import {DocumentService} from '../database/document-service.interface.js';
import {HttpError} from './http-error.js';
import {Middleware} from './middleware.interface.js';

type IdentifierResolver = (request: Request, response: Response) => string | undefined;

export class DocumentExistsMiddleware<T> implements Middleware {
  public readonly usesDatabase = true;

  constructor(
    private readonly service: DocumentService<T>,
    private readonly key: string,
    private readonly message: string,
    private readonly resolveId: IdentifierResolver = (request) => request.params[key],
    private readonly statusCode: number = StatusCodes.NOT_FOUND
  ) {}

  public async execute(request: Request, response: Response, next: NextFunction): Promise<void> {
    const id = this.resolveId(request, response);
    // Необязательные ссылки (например, author при наличии токена) можно пропускать.
    if (id !== undefined) {
      const document = await this.service.findById(id);
      if (!document) {
        throw new HttpError(this.statusCode, this.message);
      }
      response.locals[this.key] = document;
    }
    next();
  }
}

export function getDocument<T>(response: Response, key: string): T {
  return response.locals[key] as T;
}
