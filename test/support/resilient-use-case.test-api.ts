import {
  ErrorTranslator,
  ResilientUseCaseDecorator,
  RetryPredicate,
  UnexpectedError,
} from '../../src/shared/application/decorators';
import { IUseCase } from '../../src/shared/application/ports/use-case';
import { DomainError } from '../../src/shared/domain/domain-error';

class SampleBusinessError extends DomainError {
  constructor(code: string, message: string) {
    super(code, message);
  }
}

class TransientInfrastructureError extends Error {
  public readonly transient = true;

  constructor(message: string) {
    super(message);
    this.name = 'TransientInfrastructureError';
  }
}

class ScriptedUseCase implements IUseCase<string, string> {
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

export class ResilientUseCaseTestApi {
  private outcomes: (string | Error)[] = ['completed'];
  private maxAttempts: number | undefined;
  private isRetryable: RetryPredicate | undefined;
  private translateError: ErrorTranslator | undefined;
  private inner: ScriptedUseCase | undefined;
  private output: string | undefined;
  private caughtError: unknown;

  public static create(): ResilientUseCaseTestApi {
    return new ResilientUseCaseTestApi();
  }

  public givenInnerSucceedsWith(result: string): this {
    this.outcomes = [result];
    return this;
  }

  public givenInnerFailsWithDomainError(code: string, message: string): this {
    this.outcomes = [new SampleBusinessError(code, message)];
    return this;
  }

  public givenInnerFailsTransientlyThenSucceeds(transientFailures: number, result: string): this {
    const errors = Array.from(
      { length: transientFailures },
      (_, i) => new TransientInfrastructureError(`Transient failure ${i + 1}`),
    );
    this.outcomes = [...errors, result];
    return this;
  }

  public givenInnerAlwaysFailsTransiently(message = 'Connection reset by peer'): this {
    this.outcomes = [new TransientInfrastructureError(message)];
    return this;
  }

  public givenInnerFailsWithUnexpectedError(message: string): this {
    this.outcomes = [new Error(message)];
    return this;
  }

  public givenMaxAttempts(attempts: number): this {
    this.maxAttempts = attempts;
    return this;
  }

  public givenRetriesOnTransientErrors(): this {
    this.isRetryable = (error: unknown) => error instanceof TransientInfrastructureError;
    return this;
  }

  public givenErrorTranslatorReturning(code: string, message: string): this {
    this.translateError = () => new SampleBusinessError(code, message);
    return this;
  }

  public givenErrorTranslatorReturningUndefined(): this {
    this.translateError = () => undefined;
    return this;
  }

  public async whenExecuted(input = 'payload'): Promise<void> {
    this.inner = new ScriptedUseCase(this.outcomes);

    try {
      const decorator = new ResilientUseCaseDecorator<string, string>(this.inner, {
        ...(this.maxAttempts !== undefined ? { maxAttempts: this.maxAttempts } : {}),
        ...(this.isRetryable ? { isRetryable: this.isRetryable } : {}),
        ...(this.translateError ? { translateError: this.translateError } : {}),
      });
      this.output = await decorator.execute(input);
    } catch (error: unknown) {
      this.caughtError = error;
    }
  }

  public thenSucceededWith(expectedOutput: string, expectedAttempts: number): void {
    expect(this.caughtError).toBeUndefined();
    expect(this.output).toBe(expectedOutput);
    expect(this.inner?.attempts).toBe(expectedAttempts);
  }

  public thenFailedWithDomainError(
    expectedCode: string,
    expectedMessage: string,
    expectedAttempts: number,
  ): void {
    expect(this.output).toBeUndefined();
    expect(this.caughtError).toBeInstanceOf(DomainError);
    expect((this.caughtError as DomainError).code()).toBe(expectedCode);
    expect((this.caughtError as DomainError).message).toBe(expectedMessage);
    expect(this.inner?.attempts).toBe(expectedAttempts);
  }

  public thenFailedWithGenericInternalError(
    secretTextThatMustNotLeak: string,
    expectedAttempts: number,
  ): void {
    expect(this.output).toBeUndefined();
    expect(this.caughtError).toBeInstanceOf(DomainError);
    expect(this.caughtError).toBeInstanceOf(UnexpectedError);
    const domainError = this.caughtError as DomainError;
    expect(domainError.code()).toBe('INTERNAL_ERROR');
    expect(domainError.message).toBe('An unexpected error occurred');
    expect(domainError.message).not.toContain(secretTextThatMustNotLeak);
    expect(this.inner?.attempts).toBe(expectedAttempts);
  }

  public thenFailedWithRangeError(): void {
    expect(this.output).toBeUndefined();
    expect(this.caughtError).toBeInstanceOf(RangeError);
  }
}
