import { Logger } from '@nestjs/common';
import {
  UseCaseFailureLog,
  UseCaseLogger,
  UseCaseStartLog,
  UseCaseSuccessLog,
} from '../../application/ports/use-case-logger';

const SERVER_ERROR_CODES = new Set(['INTERNAL_ERROR', 'UNEXPECTED_ERROR']);

export class NestUseCaseLogger implements UseCaseLogger {
  private readonly logger = new Logger('UseCase');

  public logStart(entry: UseCaseStartLog): void {
    this.logger.log(
      JSON.stringify({
        event: 'use_case.started',
        useCase: entry.useCase,
        ...(entry.metadata !== undefined ? { metadata: entry.metadata } : {}),
      }),
    );
  }

  public logSuccess(entry: UseCaseSuccessLog): void {
    this.logger.log(
      JSON.stringify({
        event: 'use_case.succeeded',
        useCase: entry.useCase,
        durationMs: entry.durationMs,
        ...(entry.metadata !== undefined ? { metadata: entry.metadata } : {}),
      }),
    );
  }

  public logFailure(entry: UseCaseFailureLog): void {
    const payload = JSON.stringify({
      event: 'use_case.failed',
      useCase: entry.useCase,
      durationMs: entry.durationMs,
      errorCode: entry.errorCode,
      ...(entry.metadata !== undefined ? { metadata: entry.metadata } : {}),
    });

    if (SERVER_ERROR_CODES.has(entry.errorCode)) {
      this.logger.error(payload);
      return;
    }

    this.logger.warn(payload);
  }
}
