import { DomainError } from '../../domain/domain-error';
import { Clock } from '../ports/clock';
import { IUseCase } from '../ports/use-case';
import { UseCaseLogger } from '../ports/use-case-logger';
import { redactRecordForLog } from './redact-sensitive-data';

export type MetadataExtractor<TInput> = (input: TInput) => Record<string, unknown> | undefined;

export interface LoggingUseCaseOptions<TInput> {
  readonly useCaseName: string;
  readonly logger: UseCaseLogger;
  readonly clock: Clock;
  readonly extractMetadata?: MetadataExtractor<TInput>;
}

const UNEXPECTED_ERROR_CODE = 'UNEXPECTED_ERROR';

export class LoggingUseCaseDecorator<TInput, TOutput> implements IUseCase<TInput, TOutput> {
  private readonly useCaseName: string;
  private readonly logger: UseCaseLogger;
  private readonly clock: Clock;
  private readonly extractMetadata: MetadataExtractor<TInput> | undefined;

  constructor(
    private readonly inner: IUseCase<TInput, TOutput>,
    options: LoggingUseCaseOptions<TInput>,
  ) {
    this.useCaseName = options.useCaseName;
    this.logger = options.logger;
    this.clock = options.clock;
    this.extractMetadata = options.extractMetadata;
  }

  public async execute(input: TInput): Promise<TOutput> {
    const startedAtMs = this.clock.now().getTime();
    const rawMetadata = this.extractMetadata ? this.extractMetadata(input) : input;
    const metadata = redactRecordForLog(rawMetadata);

    this.logger.logStart({
      useCase: this.useCaseName,
      ...(metadata !== undefined ? { metadata } : {}),
    });

    try {
      const result = await this.inner.execute(input);
      const durationMs = Math.max(0, this.clock.now().getTime() - startedAtMs);
      this.logger.logSuccess({
        useCase: this.useCaseName,
        durationMs,
        ...(metadata !== undefined ? { metadata } : {}),
      });
      return result;
    } catch (error: unknown) {
      const durationMs = Math.max(0, this.clock.now().getTime() - startedAtMs);
      const errorCode = error instanceof DomainError ? error.code() : UNEXPECTED_ERROR_CODE;
      this.logger.logFailure({
        useCase: this.useCaseName,
        durationMs,
        errorCode,
        ...(metadata !== undefined ? { metadata } : {}),
      });
      throw error;
    }
  }
}
