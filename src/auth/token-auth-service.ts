import {inject, injectable} from 'inversify';
import {errors, jwtVerify, SignJWT} from 'jose';
import {Config} from '../config/config.interface.js';
import {Component} from '../types/component.enum.js';
import {UserDocument, UserService} from '../user/user-service.interface.js';
import {AuthService} from './auth-service.interface.js';

const TOKEN_LIFETIME_SECONDS = 24 * 60 * 60;
const TOKEN_ISSUER = 'six-cities';
const TOKEN_AUDIENCE = 'six-cities-api';

@injectable()
export class TokenAuthService implements AuthService {
  constructor(
    @inject(Component.Config) private readonly config: Config,
    @inject(Component.UserService) private readonly users: UserService
  ) {}

  public async createToken(userId: string): Promise<string> {
    return new SignJWT({})
      .setProtectedHeader({alg: 'HS256', typ: 'JWT'})
      .setSubject(userId)
      .setIssuer(TOKEN_ISSUER)
      .setAudience(TOKEN_AUDIENCE)
      .setIssuedAt()
      .setExpirationTime(`${TOKEN_LIFETIME_SECONDS}s`)
      .sign(this.key());
  }

  public async authenticate(token: string): Promise<UserDocument | null> {
    const userId = await this.verifyToken(token);
    return userId ? this.users.findById(userId) : null;
  }

  public async verifyToken(token: string): Promise<string | null> {
    try {
      const {payload} = await jwtVerify(token, this.key(), {
        algorithms: ['HS256'],
        typ: 'JWT',
        issuer: TOKEN_ISSUER,
        audience: TOKEN_AUDIENCE,
        requiredClaims: ['sub', 'iat', 'exp']
      });
      return typeof payload.sub === 'string' && /^[\da-f]{24}$/i.test(payload.sub) ? payload.sub.toLowerCase() : null;
    } catch (error) {
      if (error instanceof errors.JOSEError) {
        return null;
      }
      throw error;
    }
  }

  private key(): Uint8Array {
    return new TextEncoder().encode(this.config.get('salt'));
  }
}
