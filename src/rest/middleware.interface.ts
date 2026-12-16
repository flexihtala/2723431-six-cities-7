import {NextFunction, Request, Response} from 'express';

export interface Middleware {
  readonly usesDatabase?: boolean;
  execute(request: Request, response: Response, next: NextFunction): void | Promise<void>;
}
