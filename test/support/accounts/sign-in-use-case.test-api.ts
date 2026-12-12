import { AuthOutput } from '../../../src/modules/accounts/application/use-cases/auth-output';
import {
  SignInInput,
  ISignInUseCase,
} from '../../../src/modules/accounts/application/ports/input/sign-in.port';
import { SignInUseCase } from '../../../src/modules/accounts/application/use-cases/sign-in.use-case';
import { decorateUseCase } from '../../../src/shared/application/decorators/decorate-use-case';
import { DomainError } from '../../../src/shared/domain/domain-error';
import { FixedClock } from '../fixed-clock';
import { RecordingUseCaseLogger } from '../recording-use-case-logger';
import { FakePasswordHasher } from './fake-password-hasher';
import { FakeTokenIssuer } from './fake-token-issuer';
import { InMemoryUserRepository } from './in-memory-user.repository';
import { AccountOverrides, UserAccountMother } from './user-account.mother';

export class SignInUseCaseTestApi {
  private readonly repository = new InMemoryUserRepository();
  private readonly passwordHasher = new FakePasswordHasher();
  private readonly tokenIssuer = new FakeTokenIssuer(604_800);
  private readonly logger = new RecordingUseCaseLogger();
  private withDecorators = false;
  private result: AuthOutput | undefined;
  private thrownError: unknown;

  public static create(): SignInUseCaseTestApi {
    return new SignInUseCaseTestApi();
  }

  public givenRegisteredPlayer(overrides: AccountOverrides = {}): this {
    void this.repository.save(UserAccountMother.player(overrides));
    return this;
  }

  public givenRegisteredAdmin(overrides: AccountOverrides = {}): this {
    void this.repository.save(UserAccountMother.admin(overrides));
    return this;
  }

  public givenDecoratedWithLoggingAndResilience(): this {
    this.withDecorators = true;
    return this;
  }

  public async whenSignInIsExecuted(input: SignInInput): Promise<void> {
    let useCase: ISignInUseCase = new SignInUseCase(
      this.repository,
      this.passwordHasher,
      this.tokenIssuer,
    );

    if (this.withDecorators) {
      useCase = decorateUseCase(useCase, {
        useCaseName: 'SignInUseCase',
        logger: this.logger,
        clock: new FixedClock('2026-12-01T12:00:00.000Z'),
        extractMetadata: (payload) => ({ email: payload.email }),
      });
    }

    try {
      this.result = await useCase.execute(input);
    } catch (error: unknown) {
      this.thrownError = error;
    }
  }

  public thenSignInSucceededFor(expected: {
    userId: string;
    email: string;
    username: string;
    role: 'PLAYER' | 'ADMIN';
  }): void {
    expect(this.thrownError).toBeUndefined();
    expect(this.result).toEqual({
      user: expected,
      accessToken: `fake-jwt.${expected.userId}.${expected.role}`,
      tokenType: 'Bearer',
      expiresIn: 604_800,
    });
  }

  public thenInvalidCredentialsErrorWasThrown(): void {
    expect(this.result).toBeUndefined();
    expect(this.thrownError).toBeInstanceOf(DomainError);
    const domainError = this.thrownError as DomainError;
    expect(domainError.code()).toBe('INVALID_CREDENTIALS');
    expect(domainError.message).toBe('Invalid email or password');
    expect(domainError.details()).toEqual([]);
  }

  public thenPasswordWasVerifiedAgainstTheDecoyHash(password: string): void {
    expect(this.passwordHasher.decoyVerifications).toEqual([password]);
  }

  public thenNoDecoyVerificationWasNeeded(): void {
    expect(this.passwordHasher.decoyVerifications).toEqual([]);
  }

  public thenValidationErrorWasThrownForFields(fields: readonly string[]): void {
    expect(this.result).toBeUndefined();
    expect(this.thrownError).toBeInstanceOf(DomainError);
    const domainError = this.thrownError as DomainError;
    expect(domainError.code()).toBe('VALIDATION_ERROR');
    for (const field of fields) {
      expect(domainError.details().some((detail) => detail.field === field)).toBe(true);
    }
  }

  public thenLogsContainNoSensitiveSecrets(rawPassword: string): void {
    expect(this.logger.successLogs).toHaveLength(1);
    const serialized = JSON.stringify(this.logger.successLogs);
    expect(serialized).not.toContain(rawPassword);
    expect(serialized).not.toContain(this.result?.accessToken ?? '');
  }
}
