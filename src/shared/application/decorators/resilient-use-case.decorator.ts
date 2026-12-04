import { DomainError } from '../../domain/domain-error';
import { IUseCase } from '../ports/use-case';
import { UnexpectedError } from './use-case-errors';

export type RetryPredicate = (error: unknown) => boolean;
export type ErrorTranslator = (error: unknown) => DomainError | null | undefined;

export interface ResilientUseCaseOptions {
  readonly maxAttempts?: number;
  readonly isRetryable?: RetryPredicate;
  readonly translateError?: ErrorTranslator;
}

const NEVER_RETRY: RetryPredicate = () => false;

export class ResilientUseCaseDecorator<TInput, TOutput> implements IUseCase<TInput, TOutput> {
  private readonly maxAttempts: number;
  private readonly isRetryable: RetryPredicate;
  private readonly translateError: ErrorTranslator | undefined;

  constructor(
    private readonly inner: IUseCase<TInput, TOutput>,
    options: ResilientUseCaseOptions = {},
  ) {
    const maxAttempts = options.maxAttempts ?? 1;
    if (!Number.isInteger(maxAttempts) || maxAttempts < 1) {
      throw new RangeError('maxAttempts must be an integer greater than or equal to 1');
    }

    this.maxAttempts = maxAttempts;
    this.isRetryable = options.isRetryable ?? NEVER_RETRY;
    this.translateError = options.translateError;
  }

  public async execute(input: TInput): Promise<TOutput> {
    for (let attempt = 1; ; attempt += 1) {
      try {
        return await this.inner.execute(input);
      } catch (error: unknown) {
        if (error instanceof DomainError) {
          throw error;
        }

        if (attempt >= this.maxAttempts || !this.isRetryable(error)) {
          throw this.translateToDomainError(error);
        }
      }
    }
  }

  private translateToDomainError(error: unknown): DomainError {
    const translated = this.translateError?.(error);
    if (translated instanceof DomainError) {
      return translated;
    }

    return new UnexpectedError();
  }
}
