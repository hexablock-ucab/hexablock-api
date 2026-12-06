import { RoleName } from '../../domain/role';
import { UserAccount } from '../../domain/user-account';

export interface IssuedAccessToken {
  readonly accessToken: string;
  readonly tokenType: 'Bearer';
  readonly expiresIn: number;
}

export interface VerifiedTokenPayload {
  readonly userId: string;
  readonly role: RoleName;
}

export interface TokenIssuer {
  issue(account: UserAccount): Promise<IssuedAccessToken>;
}

export interface TokenVerifier {
  verify(token: string): Promise<VerifiedTokenPayload>;
}
