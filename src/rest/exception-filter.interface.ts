import {NextFunction, Request, Response} from 'express';

export interface ExceptionFilter {
  catch(error: unknown, request: Request, response: Response, next: NextFunction): void;
}
