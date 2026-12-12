import {
  LoggingUseCaseDecorator,
  MetadataExtractor,
  REDACTED_VALUE,
} from '../../src/shared/application/decorators';
import { IUseCase } from '../../src/shared/application/ports/use-case';
import { DomainError } from '../../src/shared/domain/domain-error';
import { RecordingUseCaseLogger } from './recording-use-case-logger';
import { SteppingClock } from './stepping-clock';

class SampleLoggingDomainError extends DomainError {
  constructor(code: string, message: string) {
    super(code, message);
  }
}

class OutcomeUseCase<TInput> implements IUseCase<TInput, string> {
  constructor(private readonly outcome: string | Error) {}

  public async execute(): Promise<string> {
    if (this.outcome instanceof Error) {
      return Promise.reject(this.outcome);
    }
    return Promise.resolve(this.outcome);
  }
}

export class LoggingUseCaseTestApi<TInput = unknown> {
  private useCaseName = 'SyncProgressUseCase';
  private stepMs = 42;
  private outcome: string | Error = 'synced';
  private extractMetadata: MetadataExtractor<TInput> | undefined;
  private readonly logger = new RecordingUseCaseLogger();
  private output: string | undefined;
  private caughtError: unknown;

  public static create<T = unknown>(): LoggingUseCaseTestApi<T> {
    return new LoggingUseCaseTestApi<T>();
  }

  public givenUseCaseName(name: string): this {
    this.useCaseName = name;
    return this;
  }

  public givenExecutionTakesMs(durationMs: number): this {
    this.stepMs = durationMs;
    return this;
  }

  public givenInnerSucceedsWith(result: string): this {
    this.outcome = result;
    return this;
  }

  public givenInnerThrowsDomainError(code: string, message: string): this {
    this.outcome = new SampleLoggingDomainError(code, message);
    return this;
  }

  public givenInnerThrowsUnexpectedError(message: string): this {
    this.outcome = new Error(message);
    return this;
  }

  public givenMetadataExtractor(extractor: MetadataExtractor<TInput>): this {
    this.extractMetadata = extractor;
    return this;
  }

  public async whenExecutedWith(input: TInput): Promise<void> {
    const clock = new SteppingClock('2026-12-03T12:00:00.000Z', this.stepMs);
    const decorator = new LoggingUseCaseDecorator<TInput, string>(
      new OutcomeUseCase<TInput>(this.outcome),
      {
        useCaseName: this.useCaseName,
        logger: this.logger,
        clock,
        ...(this.extractMetadata ? { extractMetadata: this.extractMetadata } : {}),
      },
    );

    try {
      this.output = await decorator.execute(input);
    } catch (error: unknown) {
      this.caughtError = error;
    }
  }

  public thenSucceededAndLogged(
    expectedOutput: string,
    expectedUseCase: string,
    expectedDurationMs: number,
    expectedMetadata?: Record<string, unknown>,
  ): void {
    expect(this.caughtError).toBeUndefined();
    expect(this.output).toBe(expectedOutput);
    expect(this.logger.failureLogs).toHaveLength(0);
    expect(this.logger.successLogs).toHaveLength(1);
    expect(this.logger.successLogs[0]).toEqual({
      useCase: expectedUseCase,
      durationMs: expectedDurationMs,
      ...(expectedMetadata !== undefined ? { metadata: expectedMetadata } : {}),
    });
  }

  public thenFailedAndLogged(
    expectedUseCase: string,
    expectedDurationMs: number,
    expectedErrorCode: string,
  ): void {
    expect(this.output).toBeUndefined();
    expect(this.caughtError).toBeInstanceOf(Error);
    expect(this.logger.successLogs).toHaveLength(0);
    expect(this.logger.failureLogs).toHaveLength(1);
    expect(this.logger.failureLogs[0]?.useCase).toBe(expectedUseCase);
    expect(this.logger.failureLogs[0]?.durationMs).toBe(expectedDurationMs);
    expect(this.logger.failureLogs[0]?.errorCode).toBe(expectedErrorCode);
  }

  public thenStartLogged(
    expectedUseCase: string,
    expectedMetadata?: Record<string, unknown>,
  ): void {
    expect(this.logger.startLogs).toHaveLength(1);
    expect(this.logger.startLogs[0]).toEqual({
      useCase: expectedUseCase,
      ...(expectedMetadata !== undefined ? { metadata: expectedMetadata } : {}),
    });
  }

  public thenLoggedOutputContainsNoSensitiveValues(forbiddenValues: readonly string[]): void {
    const serialized = JSON.stringify({
      startLogs: this.logger.startLogs,
      successLogs: this.logger.successLogs,
      failureLogs: this.logger.failureLogs,
    });
    for (const secret of forbiddenValues) {
      expect(serialized).not.toContain(secret);
    }
  }

  public thenSuccessMetadataIs(expectedMetadata: Record<string, unknown>): void {
    expect(this.logger.successLogs[0]?.metadata).toEqual(expectedMetadata);
  }

  public redactedMarker(): string {
    return REDACTED_VALUE;
  }
}
