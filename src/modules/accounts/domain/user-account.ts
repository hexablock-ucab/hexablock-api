import { UserId } from '../../../shared/domain/user-id';
import { AccountValidationError } from './account-errors';
import { Email } from './email';
import { PasswordHash } from './password-hash';
import { Role } from './role';
import { Username } from './username';

export interface RegisterUserAccountParams {
  readonly userId: UserId;
  readonly email: Email;
  readonly username: Username;
  readonly passwordHash: PasswordHash;
  readonly now: Date;
}

export interface RestoreUserAccountParams {
  readonly userId: UserId;
  readonly email: Email;
  readonly username: Username;
  readonly passwordHash: PasswordHash;
  readonly role: Role;
  readonly createdAt: Date;
}

function copyValidDate(date: Date): Date {
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) {
    throw new AccountValidationError('Invalid account timestamp', [
      { field: 'createdAt', issue: 'Must be a valid UTC timestamp' },
    ]);
  }

  return new Date(date.getTime());
}

export class UserAccount {
  private readonly accountId: UserId;
  private readonly accountEmail: Email;
  private readonly accountUsername: Username;
  private readonly accountPasswordHash: PasswordHash;
  private readonly accountRole: Role;
  private readonly accountCreatedAt: Date;

  private constructor(params: RestoreUserAccountParams) {
    this.accountId = params.userId;
    this.accountEmail = params.email;
    this.accountUsername = params.username;
    this.accountPasswordHash = params.passwordHash;
    this.accountRole = params.role;
    this.accountCreatedAt = copyValidDate(params.createdAt);
  }

  public static register(params: RegisterUserAccountParams): UserAccount {
    return new UserAccount({
      userId: params.userId,
      email: params.email,
      username: params.username,
      passwordHash: params.passwordHash,
      role: Role.player(),
      createdAt: params.now,
    });
  }

  public static createAdmin(params: RegisterUserAccountParams): UserAccount {
    return new UserAccount({
      userId: params.userId,
      email: params.email,
      username: params.username,
      passwordHash: params.passwordHash,
      role: Role.admin(),
      createdAt: params.now,
    });
  }

  public static restore(params: RestoreUserAccountParams): UserAccount {
    return new UserAccount(params);
  }

  public get userId(): UserId {
    return this.accountId;
  }

  public get email(): Email {
    return this.accountEmail;
  }

  public get username(): Username {
    return this.accountUsername;
  }

  public get passwordHash(): PasswordHash {
    return this.accountPasswordHash;
  }

  public get role(): Role {
    return this.accountRole;
  }

  public get createdAt(): Date {
    return new Date(this.accountCreatedAt.getTime());
  }

  public isAdmin(): boolean {
    return this.accountRole.isAdmin();
  }

  public equals(other: UserAccount): boolean {
    return this.accountId.equals(other.accountId);
  }
}
