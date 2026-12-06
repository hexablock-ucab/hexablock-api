import {
  IssuedAccessToken,
  TokenIssuer,
  TokenVerifier,
  VerifiedTokenPayload,
} from '../../../src/modules/accounts/application/ports/token-issuer';
import { RoleName } from '../../../src/modules/accounts/domain/role';
import { UserAccount } from '../../../src/modules/accounts/domain/user-account';
import { UnauthorizedError } from '../../../src/shared/application/decorators/use-case-errors';

export class FakeTokenIssuer implements TokenIssuer, TokenVerifier {
  private readonly tokens = new Map<string, VerifiedTokenPayload>();

  constructor(private readonly expiresInSeconds = 604_800) {}

  public issue(account: UserAccount): Promise<IssuedAccessToken> {
    const accessToken = `fake-jwt.${account.userId.value}.${account.role.value}`;
    this.tokens.set(accessToken, {
      userId: account.userId.value,
      role: account.role.value,
    });

    return Promise.resolve({
      accessToken,
      tokenType: 'Bearer',
      expiresIn: this.expiresInSeconds,
    });
  }

  public registerValidToken(token: string, userId: string, role: RoleName): void {
    this.tokens.set(token, { userId, role });
  }

  public verify(token: string): Promise<VerifiedTokenPayload> {
    const payload = this.tokens.get(token);
    if (!payload) {
      return Promise.reject(new UnauthorizedError('Authentication required'));
    }
    return Promise.resolve(payload);
  }
}
