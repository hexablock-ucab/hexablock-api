import {
  ActorRole,
  AuthenticatedActor,
  decorateUseCase,
  DecorateUseCaseOptions,
  REDACTED_VALUE,
} from '../../src/shared/application/decorators';
import { IUseCase } from '../../src/shared/application/ports/use-case';
import { DomainError } from '../../src/shared/domain/domain-error';
import { RecordingUseCaseLogger } from './recording-use-case-logger';
import { SteppingClock } from './stepping-clock';

export interface ComposedCommand {
  readonly actor?: AuthenticatedActor | null;
  readonly gameId: string;
  readonly accessToken?: string;
}

class TransientDbError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'TransientDbError';
  }
}

class ServiceUnavailableError extends DomainError {
  constructor() {
    super('SERVICE_UNAVAILABLE', 'Database temporarily unavailable');
  }
}

class ComposedStubUseCase implements IUseCase<ComposedCommand, string> {
  public attempts = 0;

  constructor(private readonly outcomes: readonly (string | Error)[]) {}

  public async execute(): Promise<string> {
    const index = Math.min(this.attempts, this.outcomes.length - 1);
    this.attempts += 1;
    const outcome = this.outcomes[index];
    if (outcome instanceof Error) {
      return Promise.reject(outcome);
    }
    return Promise.resolve(outcome);
  }
}

export class DecoratedUseCaseTestApi {
  private useCaseName = 'CreateLevelUseCase';
  private allowedRoles: readonly ActorRole[] | undefined = ['ADMIN'];
  private maxAttempts = 2;
  private stepMs = 15;
  private outcomes: (string | Error)[] = ['level-created'];
  private readonly logger = new RecordingUseCaseLogger();
  private stub: ComposedStubUseCase | undefined;
  private output: string | undefined;
  private caughtError: unknown;

  public static create(): DecoratedUseCaseTestApi {
    return new DecoratedUseCaseTestApi();
  }

  public givenUseCaseName(name: string): this {
    this.useCaseName = name;
    return this;
  }

  public givenAllowedRoles(roles: readonly ActorRole[]): this {
    this.allowedRoles = roles;
    return this;
  }

  public givenPublicUseCase(): this {
    this.allowedRoles = undefined;
    return this;
  }

  public givenMaxAttempts(attempts: number): this {
    this.maxAttempts = attempts;
    return this;
  }

  public givenTransientFailureThenSuccess(result: string): this {
    this.outcomes = [new TransientDbError('Temporary socket drop'), result];
    return this;
  }

  public givenPersistentTransientFailure(): this {
    this.outcomes = [new TransientDbError('Database unreachable')];
    return this;
  }

  public givenImmediateSuccess(result: string): this {
    this.outcomes = [result];
    return this;
  }

  public async whenExecutedWith(input: ComposedCommand): Promise<void> {
    this.stub = new ComposedStubUseCase(this.outcomes);
    const clock = new SteppingClock('2026-12-03T12:00:00.000Z', this.stepMs);

    const options: DecorateUseCaseOptions<ComposedCommand> = {
      useCaseName: this.useCaseName,
      logger: this.logger,
      clock,
      ...(this.allowedRoles ? { authorization: { allowedRoles: this.allowedRoles } } : {}),
      resilience: {
        maxAttempts: this.maxAttempts,
        isRetryable: (error: unknown) => error instanceof TransientDbError,
        translateError: (error: unknown) =>
          error instanceof TransientDbError ? new ServiceUnavailableError() : undefined,
      },
    };

    const decorated = decorateUseCase(this.stub, options);

    try {
      this.output = await decorated.execute(input);
    } catch (error: unknown) {
      this.caughtError = error;
    }
  }

  public thenSucceededWith(
    expectedOutput: string,
    expectedAttempts: number,
    expectedDurationMs: number,
  ): void {
    expect(this.caughtError).toBeUndefined();
    expect(this.output).toBe(expectedOutput);
    expect(this.stub?.attempts).toBe(expectedAttempts);
    expect(this.logger.failureLogs).toHaveLength(0);
    expect(this.logger.successLogs).toHaveLength(1);
    expect(this.logger.successLogs[0]?.useCase).toBe(this.useCaseName);
    expect(this.logger.successLogs[0]?.durationMs).toBe(expectedDurationMs);
  }

  public thenFailedWithCodeAndLogged(
    expectedCode: string,
    expectedAttempts: number,
    expectedDurationMs: number,
  ): void {
    expect(this.output).toBeUndefined();
    expect(this.caughtError).toBeInstanceOf(DomainError);
    expect((this.caughtError as DomainError).code()).toBe(expectedCode);
    expect(this.stub?.attempts).toBe(expectedAttempts);
    expect(this.logger.successLogs).toHaveLength(0);
    expect(this.logger.failureLogs).toHaveLength(1);
    expect(this.logger.failureLogs[0]?.useCase).toBe(this.useCaseName);
    expect(this.logger.failureLogs[0]?.errorCode).toBe(expectedCode);
    expect(this.logger.failureLogs[0]?.durationMs).toBe(expectedDurationMs);
  }

  public thenAccessTokenWasRedacted(rawToken: string): void {
    const serialized = JSON.stringify({
      successLogs: this.logger.successLogs,
      failureLogs: this.logger.failureLogs,
    });
    expect(serialized).not.toContain(rawToken);
    expect(serialized).toContain(REDACTED_VALUE);
  }
}
