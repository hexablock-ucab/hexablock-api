import { UserRepository } from '../../../src/modules/accounts/application/ports/user-repository';
import {
  EmailTakenError,
  UsernameTakenError,
} from '../../../src/modules/accounts/domain/account-errors';
import { Email } from '../../../src/modules/accounts/domain/email';
import { UserAccount } from '../../../src/modules/accounts/domain/user-account';
import { Username } from '../../../src/modules/accounts/domain/username';
import { UserId } from '../../../src/shared/domain/user-id';

export class InMemoryUserRepository implements UserRepository {
  private readonly accountsById = new Map<string, UserAccount>();

  constructor(initialAccounts: readonly UserAccount[] = []) {
    for (const account of initialAccounts) {
      this.accountsById.set(account.userId.value, account);
    }
  }

  public save(account: UserAccount): Promise<void> {
    for (const existing of this.accountsById.values()) {
      if (existing.email.equals(account.email)) {
        return Promise.reject(new EmailTakenError());
      }
      if (existing.username.equals(account.username)) {
        return Promise.reject(new UsernameTakenError());
      }
    }

    this.accountsById.set(account.userId.value, account);
    return Promise.resolve();
  }

  public findByEmail(email: Email): Promise<UserAccount | null> {
    for (const account of this.accountsById.values()) {
      if (account.email.equals(email)) {
        return Promise.resolve(account);
      }
    }
    return Promise.resolve(null);
  }

  public existsByEmail(email: Email): Promise<boolean> {
    for (const account of this.accountsById.values()) {
      if (account.email.equals(email)) {
        return Promise.resolve(true);
      }
    }
    return Promise.resolve(false);
  }

  public existsByUsername(username: Username): Promise<boolean> {
    for (const account of this.accountsById.values()) {
      if (account.username.equals(username)) {
        return Promise.resolve(true);
      }
    }
    return Promise.resolve(false);
  }

  public findUsernamesByIds(userIds: readonly UserId[]): Promise<ReadonlyMap<string, Username>> {
    const result = new Map<string, Username>();
    for (const userId of userIds) {
      const account = this.accountsById.get(userId.value);
      if (account) {
        result.set(userId.value, account.username);
      }
    }
    return Promise.resolve(result);
  }

  public allStoredAccounts(): readonly UserAccount[] {
    return Array.from(this.accountsById.values());
  }
}
