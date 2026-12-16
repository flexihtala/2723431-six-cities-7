import {createHmac, timingSafeEqual} from 'node:crypto';
import {inject, injectable} from 'inversify';
import {Config} from '../config/config.interface.js';
import {Component} from '../types/component.enum.js';
import {UserDocument, UserService} from '../user/user-service.interface.js';
import {AuthService} from './auth-service.interface.js';

const TOKEN_LIFETIME_SECONDS = 24 * 60 * 60;

@injectable()
export class TokenAuthService implements AuthService {
  constructor(
    @inject(Component.Config) private readonly config: Config,
    @inject(Component.UserService) private readonly users: UserService
  ) {}

  public createToken(userId: string): string {
    const expiresAt = Math.floor(Date.now() / 1000) + TOKEN_LIFETIME_SECONDS;
    const payload = `${userId}.${expiresAt}`;
    return `${payload}.${this.sign(payload).toString('base64url')}`;
  }

  public async authenticate(token: string): Promise<UserDocument | null> {
    const userId = this.verifyToken(token);
    return userId ? this.users.findById(userId) : null;
  }

  public verifyToken(token: string): string | null {
    const parts = token.split('.');
    if (parts.length !== 3) {
      return null;
    }
    const [userId, expiration, signature] = parts;
    if (!/^[\da-f]{24}$/i.test(userId) || !/^\d+$/.test(expiration) ||
      Number(expiration) <= Math.floor(Date.now() / 1000)) {
      return null;
    }
    const expected = this.sign(`${userId}.${expiration}`);
    const actual = Buffer.from(signature, 'base64url');
    if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) {
      return null;
    }
    return userId;
  }

  private sign(payload: string): Buffer {
    return createHmac('sha256', this.config.get('salt')).update(payload).digest();
  }
}
