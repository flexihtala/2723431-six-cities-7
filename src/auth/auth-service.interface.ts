import {UserDocument} from '../user/user-service.interface.js';

export interface AuthService {
  createToken(userId: string): string;
  verifyToken(token: string): string | null;
  authenticate(token: string): Promise<UserDocument | null>;
}
