import {UserDocument} from '../user/user-service.interface.js';

export interface AuthService {
  createToken(userId: string): Promise<string>;
  verifyToken(token: string): Promise<string | null>;
  authenticate(token: string): Promise<UserDocument | null>;
}
