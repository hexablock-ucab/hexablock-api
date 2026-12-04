import { JwtPayload, sign, verify } from 'jsonwebtoken';
import { UnauthorizedError } from '../../../../shared/application/decorators/use-case-errors';
import { Clock } from '../../../../shared/application/ports/clock';
import { UserId } from '../../../../shared/domain/user-id';
import {
  IssuedAccessToken,
  TokenIssuer,
  TokenVerifier,
  VerifiedTokenPayload,
} from '../../application/ports/token-issuer';
import { Role } from '../../domain/role';
import { UserAccount } from '../../domain/user-account';
import { JwtConfig } from '../config/jwt.config';

const JWT_ALGORITHM = 'HS256';

export class JwtTokenIssuer implements TokenIssuer, TokenVerifier {
  constructor(
    private readonly config: JwtConfig,
    private readonly clock: Clock,
  ) {}

  public issue(account: UserAccount): Promise<IssuedAccessToken> {
    const secret = this.requireSecret();
    const issuedAtSeconds = Math.floor(this.clock.now().getTime() / 1000);
    const expiresAtSeconds = issuedAtSeconds + this.config.expiresInSeconds;

    const accessToken = sign(
      {
        sub: account.userId.value,
        role: account.role.value,
        iat: issuedAtSeconds,
        exp: expiresAtSeconds,
      },
      secret,
      {
        algorithm: JWT_ALGORITHM,
        noTimestamp: true,
      },
    );

    return Promise.resolve({
      accessToken,
      tokenType: 'Bearer',
      expiresIn: this.config.expiresInSeconds,
    });
  }

  public verify(token: string): Promise<VerifiedTokenPayload> {
    const secret = this.requireSecret();
    const nowSeconds = Math.floor(this.clock.now().getTime() / 1000);

    let decoded: string | JwtPayload;
    try {
      decoded = verify(token, secret, {
        algorithms: [JWT_ALGORITHM],
        clockTimestamp: nowSeconds,
      });
    } catch {
      return Promise.reject(new UnauthorizedError('Authentication required'));
    }

    if (typeof decoded !== 'object' || decoded === null) {
      return Promise.reject(new UnauthorizedError('Authentication required'));
    }

    const rawSub = decoded.sub;
    const rawRole = (decoded as Record<string, unknown>).role;

    if (typeof rawSub !== 'string' || typeof rawRole !== 'string') {
      return Promise.reject(new UnauthorizedError('Authentication required'));
    }

    try {
      const userId = UserId.create(rawSub);
      const role = Role.create(rawRole);
      return Promise.resolve({
        userId: userId.value,
        role: role.value,
      });
    } catch {
      return Promise.reject(new UnauthorizedError('Authentication required'));
    }
  }

  private requireSecret(): string {
    const secret = this.config.secret?.trim();
    if (!secret) {
      throw new Error('JWT_SECRET environment variable is required');
    }
    return secret;
  }
}
