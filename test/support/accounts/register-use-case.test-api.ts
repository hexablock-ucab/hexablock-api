import { AuthOutput } from '../../../src/modules/accounts/application/use-cases/auth-output';
import {
  RegisterInput,
  IRegisterUseCase,
} from '../../../src/modules/accounts/application/ports/input/register.port';
import { RegisterUseCase } from '../../../src/modules/accounts/application/use-cases/register.use-case';
import { decorateUseCase } from '../../../src/shared/application/decorators/decorate-use-case';
import { DomainError } from '../../../src/shared/domain/domain-error';
import { FixedClock } from '../fixed-clock';
import { RecordingUseCaseLogger } from '../recording-use-case-logger';
import { FakePasswordHasher } from './fake-password-hasher';
import { FakeTokenIssuer } from './fake-token-issuer';
import { InMemoryUserRepository } from './in-memory-user.repository';
import { SequenceIdGenerator } from './sequence-id-generator';
import { AccountOverrides, UserAccountMother } from './user-account.mother';

const DEFAULT_GENERATED_USER_ID = '550e8400-e29b-41d4-a716-446655440000';
const DEFAULT_FIXED_TIME = '2026-12-01T12:00:00.000Z';

export class RegisterUseCaseTestApi {
  private readonly repository = new InMemoryUserRepository();
  private readonly passwordHasher = new FakePasswordHasher();
  private readonly tokenIssuer = new FakeTokenIssuer(604_800);
  private readonly logger = new RecordingUseCaseLogger();
  private generatedId = DEFAULT_GENERATED_USER_ID;
  private fixedTime = DEFAULT_FIXED_TIME;
  private withDecorators = false;
  private result: AuthOutput | undefined;
  private thrownError: unknown;

  public static create(): RegisterUseCaseTestApi {
    return new RegisterUseCaseTestApi();
  }

  public givenExistingAccount(overrides: AccountOverrides): this {
    void this.repository.save(UserAccountMother.player(overrides));
    return this;
  }

  public givenGeneratedUserId(userId: string): this {
    this.generatedId = userId;
    return this;
  }

  public givenFixedTime(isoTimestamp: string): this {
    this.fixedTime = isoTimestamp;
    return this;
  }

  public givenDecoratedWithLoggingAndResilience(): this {
    this.withDecorators = true;
    return this;
  }

  public async whenRegisterIsExecuted(input: RegisterInput): Promise<void> {
    const clock = new FixedClock(this.fixedTime);
    const idGenerator = new SequenceIdGenerator([this.generatedId]);
    let useCase: IRegisterUseCase = new RegisterUseCase(
      this.repository,
      this.passwordHasher,
      this.tokenIssuer,
      idGenerator,
      clock,
    );

    if (this.withDecorators) {
      useCase = decorateUseCase(useCase, {
        useCaseName: 'RegisterUseCase',
        logger: this.logger,
        clock,
        extractMetadata: (payload) => ({
          email: payload.email,
          username: payload.username,
        }),
      });
    }

    try {
      this.result = await useCase.execute(input);
    } catch (error: unknown) {
      this.thrownError = error;
    }
  }

  public thenPlayerAccountWasRegisteredAndSignedIn(expected: {
    userId: string;
    email: string;
    username: string;
    createdAtIso: string;
  }): void {
    expect(this.thrownError).toBeUndefined();
    expect(this.result).toEqual({
      user: {
        userId: expected.userId,
        email: expected.email,
        username: expected.username,
        role: 'PLAYER',
      },
      accessToken: `fake-jwt.${expected.userId}.PLAYER`,
      tokenType: 'Bearer',
      expiresIn: 604_800,
    });

    const stored = this.repository.allStoredAccounts();
    expect(stored).toHaveLength(1);
    expect(stored[0]?.userId.value).toBe(expected.userId);
    expect(stored[0]?.email.value).toBe(expected.email);
    expect(stored[0]?.username.value).toBe(expected.username);
    expect(stored[0]?.role.value).toBe('PLAYER');
    expect(stored[0]?.createdAt.toISOString()).toBe(expected.createdAtIso);
    expect(stored[0]?.passwordHash.value).toMatch(/^\$argon2id\$/);
  }

  public thenDomainErrorWasThrown(
    expectedCode: string,
    expectedFields: readonly string[] = [],
  ): void {
    expect(this.result).toBeUndefined();
    expect(this.thrownError).toBeInstanceOf(DomainError);
    const domainError = this.thrownError as DomainError;
    expect(domainError.code()).toBe(expectedCode);
    for (const field of expectedFields) {
      expect(domainError.details().some((detail) => detail.field === field)).toBe(true);
    }
  }

  public thenNoAccountWasPersisted(expectedCount = 0): void {
    expect(this.repository.allStoredAccounts()).toHaveLength(expectedCount);
  }

  public thenLogsContainNoSensitiveSecrets(rawPassword: string): void {
    expect(this.logger.successLogs).toHaveLength(1);
    const serialized = JSON.stringify(this.logger.successLogs);
    expect(serialized).not.toContain(rawPassword);
    expect(serialized).not.toContain(this.result?.accessToken ?? '');
  }
}
