import {UserDocument} from '../user/user-service.interface.js';

export interface AuthService {
  createToken(userId: string): string;
  authenticate(token: string): Promise<UserDocument | null>;
}
