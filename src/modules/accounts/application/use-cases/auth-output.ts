import { RoleName } from '../../domain/role';
import { UserAccount } from '../../domain/user-account';
import { IssuedAccessToken } from '../ports/token-issuer';

export interface AuthUserSummary {
  readonly userId: string;
  readonly email: string;
  readonly username: string;
  readonly role: RoleName;
}

export interface AuthOutput {
  readonly user: AuthUserSummary;
  readonly accessToken: string;
  readonly tokenType: 'Bearer';
  readonly expiresIn: number;
}

export function buildAuthOutput(account: UserAccount, token: IssuedAccessToken): AuthOutput {
  return {
    user: {
      userId: account.userId.value,
      email: account.email.value,
      username: account.username.value,
      role: account.role.value,
    },
    accessToken: token.accessToken,
    tokenType: token.tokenType,
    expiresIn: token.expiresIn,
  };
}
