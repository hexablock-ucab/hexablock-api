import { Email } from '../../../src/modules/accounts/domain/email';
import { PasswordHash } from '../../../src/modules/accounts/domain/password-hash';
import { UserAccount } from '../../../src/modules/accounts/domain/user-account';
import { Username } from '../../../src/modules/accounts/domain/username';
import { UserId } from '../../../src/shared/domain/user-id';

export interface AccountOverrides {
  readonly userId?: string;
  readonly email?: string;
  readonly username?: string;
  readonly password?: string;
  readonly createdAt?: string;
}

const DEFAULT_PLAYER_ID = '550e8400-e29b-41d4-a716-446655440000';
const DEFAULT_ADMIN_ID = '660e8400-e29b-41d4-a716-446655440001';
const DEFAULT_TIMESTAMP = '2026-12-01T12:00:00.000Z';
const FAKE_HASH_PREFIX = '$argon2id$v=19$m=65536,t=3,p=4$fake$';

export class UserAccountMother {
  public static player(overrides: AccountOverrides = {}): UserAccount {
    return UserAccount.register({
      userId: UserId.create(overrides.userId ?? DEFAULT_PLAYER_ID),
      email: Email.create(overrides.email ?? 'player@example.com'),
      username: Username.create(overrides.username ?? 'Hexa_Master'),
      passwordHash: PasswordHash.create(
        `${FAKE_HASH_PREFIX}${overrides.password ?? 'correct horse battery staple'}`,
      ),
      now: new Date(overrides.createdAt ?? DEFAULT_TIMESTAMP),
    });
  }

  public static admin(overrides: AccountOverrides = {}): UserAccount {
    return UserAccount.createAdmin({
      userId: UserId.create(overrides.userId ?? DEFAULT_ADMIN_ID),
      email: Email.create(overrides.email ?? 'admin@example.com'),
      username: Username.create(overrides.username ?? 'HexaAdmin'),
      passwordHash: PasswordHash.create(
        `${FAKE_HASH_PREFIX}${overrides.password ?? 'admin passphrase twelve plus'}`,
      ),
      now: new Date(overrides.createdAt ?? DEFAULT_TIMESTAMP),
    });
  }
}
