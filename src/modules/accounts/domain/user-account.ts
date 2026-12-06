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
  private readonly _userId: UserId;
  private readonly _email: Email;
  private readonly _username: Username;
  private readonly _passwordHash: PasswordHash;
  private readonly _role: Role;
  private readonly _createdAt: Date;

  private constructor(params: RestoreUserAccountParams) {
    this._userId = params.userId;
    this._email = params.email;
    this._username = params.username;
    this._passwordHash = params.passwordHash;
    this._role = params.role;
    this._createdAt = copyValidDate(params.createdAt);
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
    return this._userId;
  }

  public get email(): Email {
    return this._email;
  }

  public get username(): Username {
    return this._username;
  }

  public get passwordHash(): PasswordHash {
    return this._passwordHash;
  }

  public get role(): Role {
    return this._role;
  }

  public get createdAt(): Date {
    return new Date(this._createdAt.getTime());
  }

  public isAdmin(): boolean {
    return this._role.isAdmin();
  }

  public equals(other: UserAccount): boolean {
    return this._userId.equals(other._userId);
  }
}
