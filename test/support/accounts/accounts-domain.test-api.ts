import { Email } from '../../../src/modules/accounts/domain/email';
import { PasswordHash } from '../../../src/modules/accounts/domain/password-hash';
import { PlainPassword } from '../../../src/modules/accounts/domain/plain-password';
import { Role } from '../../../src/modules/accounts/domain/role';
import { UserAccount } from '../../../src/modules/accounts/domain/user-account';
import { Username } from '../../../src/modules/accounts/domain/username';
import { DomainError } from '../../../src/shared/domain/domain-error';
import { UserId } from '../../../src/shared/domain/user-id';

export class AccountsDomainTestApi {
  private email: Email | undefined;
  private otherEmail: Email | undefined;
  private username: Username | undefined;
  private otherUsername: Username | undefined;
  private plainPassword: PlainPassword | undefined;
  private otherPlainPassword: PlainPassword | undefined;
  private passwordHash: PasswordHash | undefined;
  private otherPasswordHash: PasswordHash | undefined;
  private role: Role | undefined;
  private otherRole: Role | undefined;
  private account: UserAccount | undefined;
  private otherAccount: UserAccount | undefined;
  private thrownError: unknown;

  public static create(): AccountsDomainTestApi {
    return new AccountsDomainTestApi();
  }

  public givenOtherEmail(raw: string): this {
    this.otherEmail = Email.create(raw);
    return this;
  }

  public givenOtherUsername(raw: string): this {
    this.otherUsername = Username.create(raw);
    return this;
  }

  public givenOtherPlainPassword(raw: string): this {
    this.otherPlainPassword = PlainPassword.create(raw);
    return this;
  }

  public givenOtherPasswordHash(raw: string): this {
    this.otherPasswordHash = PasswordHash.create(raw);
    return this;
  }

  public givenOtherRole(raw: string): this {
    this.otherRole = Role.create(raw);
    return this;
  }

  public givenOtherAccount(userId: string, email: string, username: string): this {
    this.otherAccount = UserAccount.register({
      userId: UserId.create(userId),
      email: Email.create(email),
      username: Username.create(username),
      passwordHash: PasswordHash.create('$argon2id$v=19$m=65536,t=3,p=4$other$hash'),
      now: new Date('2026-12-01T12:00:00.000Z'),
    });
    return this;
  }

  public whenEmailIsCreated(raw: string): void {
    this.capture(() => {
      this.email = Email.create(raw);
    });
  }

  public whenUsernameIsCreated(raw: string): void {
    this.capture(() => {
      this.username = Username.create(raw);
    });
  }

  public whenPlainPasswordIsCreated(raw: string): void {
    this.capture(() => {
      this.plainPassword = PlainPassword.create(raw);
    });
  }

  public whenPasswordHashIsCreated(raw: string): void {
    this.capture(() => {
      this.passwordHash = PasswordHash.create(raw);
    });
  }

  public whenRoleIsCreated(raw: string): void {
    this.capture(() => {
      this.role = Role.create(raw);
    });
  }

  public whenPlayerAccountIsRegistered(
    userId: string,
    email: string,
    username: string,
    nowIso: string,
  ): void {
    this.capture(() => {
      this.account = UserAccount.register({
        userId: UserId.create(userId),
        email: Email.create(email),
        username: Username.create(username),
        passwordHash: PasswordHash.create('$argon2id$v=19$m=65536,t=3,p=4$salt$hash'),
        now: new Date(nowIso),
      });
    });
  }

  public whenAdminAccountIsCreated(
    userId: string,
    email: string,
    username: string,
    nowIso: string,
  ): void {
    this.capture(() => {
      this.account = UserAccount.createAdmin({
        userId: UserId.create(userId),
        email: Email.create(email),
        username: Username.create(username),
        passwordHash: PasswordHash.create('$argon2id$v=19$m=65536,t=3,p=4$salt$admin'),
        now: new Date(nowIso),
      });
    });
  }

  public whenAccountIsRestored(
    userId: string,
    email: string,
    username: string,
    role: string,
    createdAt: Date,
  ): void {
    this.capture(() => {
      this.account = UserAccount.restore({
        userId: UserId.create(userId),
        email: Email.create(email),
        username: Username.create(username),
        passwordHash: PasswordHash.create('$argon2id$v=19$m=65536,t=3,p=4$salt$restored'),
        role: Role.create(role),
        createdAt,
      });
    });
  }

  public thenEmailValueIs(expected: string): void {
    expect(this.thrownError).toBeUndefined();
    expect(this.email?.value).toBe(expected);
    expect(this.email?.toString()).toBe(expected);
  }

  public thenEmailEqualsOtherIs(expected: boolean): void {
    expect(this.email?.equals(this.otherEmail!)).toBe(expected);
  }

  public thenUsernameDisplaysAndNormalizesAs(display: string, normalized: string): void {
    expect(this.thrownError).toBeUndefined();
    expect(this.username?.value).toBe(display);
    expect(this.username?.toString()).toBe(display);
    expect(this.username?.normalized()).toBe(normalized);
  }

  public thenUsernameEqualsOtherIs(expected: boolean): void {
    expect(this.username?.equals(this.otherUsername!)).toBe(expected);
  }

  public thenPlainPasswordIsAcceptedAndRedactedOnSerialization(expectedRaw: string): void {
    expect(this.thrownError).toBeUndefined();
    expect(this.plainPassword?.value).toBe(expectedRaw);
    expect(this.plainPassword?.toString()).toBe('[REDACTED]');
    expect(this.plainPassword?.toJSON()).toBe('[REDACTED]');
    if (this.otherPlainPassword) {
      expect(this.plainPassword?.equals(this.otherPlainPassword)).toBe(
        expectedRaw === this.otherPlainPassword.value,
      );
    }
  }

  public thenPasswordHashIsAcceptedAndRedacted(expectedEncoded: string): void {
    expect(this.thrownError).toBeUndefined();
    expect(this.passwordHash?.value).toBe(expectedEncoded);
    expect(this.passwordHash?.toString()).toBe('[REDACTED]');
    expect(this.passwordHash?.toJSON()).toBe('[REDACTED]');
    if (this.otherPasswordHash) {
      expect(this.passwordHash?.equals(this.otherPasswordHash)).toBe(
        expectedEncoded === this.otherPasswordHash.value,
      );
    }
  }

  public thenRoleHasPermissions(expectedRole: string, canChangeLevels: boolean): void {
    expect(this.thrownError).toBeUndefined();
    expect(this.role?.value).toBe(expectedRole);
    expect(this.role?.toString()).toBe(expectedRole);
    expect(this.role?.canChangeLevels()).toBe(canChangeLevels);
    expect(this.role?.isAdmin()).toBe(canChangeLevels);
    if (this.otherRole) {
      expect(this.role?.equals(this.otherRole)).toBe(expectedRole === this.otherRole.value);
    }
  }

  public thenAccountHasState(expected: {
    userId: string;
    email: string;
    username: string;
    role: string;
    isAdmin: boolean;
    createdAtIso: string;
  }): void {
    expect(this.thrownError).toBeUndefined();
    expect(this.account?.userId.value).toBe(expected.userId);
    expect(this.account?.email.value).toBe(expected.email);
    expect(this.account?.username.value).toBe(expected.username);
    expect(this.account?.role.value).toBe(expected.role);
    expect(this.account?.isAdmin()).toBe(expected.isAdmin);
    expect(this.account?.createdAt.toISOString()).toBe(expected.createdAtIso);
    expect(this.account?.passwordHash.value).toContain('$argon2id$');

    // Verify defensive date copy prevents external mutation
    const returnedDate = this.account!.createdAt;
    returnedDate.setFullYear(1999);
    expect(this.account?.createdAt.toISOString()).toBe(expected.createdAtIso);
  }

  public thenAccountEqualsOtherIs(expected: boolean): void {
    expect(this.account?.equals(this.otherAccount!)).toBe(expected);
  }

  public thenValidationErrorWasThrownForField(field: string): void {
    expect(this.thrownError).toBeInstanceOf(DomainError);
    const domainError = this.thrownError as DomainError;
    expect(domainError.code()).toBe('VALIDATION_ERROR');
    expect(domainError.details().some((detail) => detail.field === field)).toBe(true);
  }

  private capture(action: () => void): void {
    try {
      action();
    } catch (error: unknown) {
      this.thrownError = error;
    }
  }
}
