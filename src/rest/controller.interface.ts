import {Router} from 'express';
import {Route} from './route.interface.js';

export interface ControllerInterface {
  readonly router: Router;
  addRoute(route: Route): void;
}
