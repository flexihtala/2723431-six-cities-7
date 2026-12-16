import {RequestHandler} from 'express';

export enum HttpMethod {
  Get = 'get',
  Post = 'post',
  Put = 'put',
  Patch = 'patch',
  Delete = 'delete'
}

export interface Route {
  path: string;
  method: HttpMethod;
  handler: RequestHandler;
}
