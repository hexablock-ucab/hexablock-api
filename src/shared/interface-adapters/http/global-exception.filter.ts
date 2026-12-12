import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Inject,
  Logger,
} from '@nestjs/common';
import { Response } from 'express';
import { Clock } from '../../application/ports/clock';
import { DomainError, DomainErrorDetail } from '../../domain/domain-error';
import { CLOCK } from '../tokens';

export interface ErrorEnvelope {
  readonly success: false;
  readonly error: {
    readonly code: string;
    readonly message: string;
    readonly details: readonly DomainErrorDetail[];
  };
  readonly meta: {
    readonly timestamp: string;
  };
}

const DOMAIN_ERROR_STATUS: Readonly<Record<string, number>> = {
  VALIDATION_ERROR: HttpStatus.BAD_REQUEST,
  GAME_HAS_NO_LEVELS: HttpStatus.BAD_REQUEST,
  UNAUTHORIZED: HttpStatus.UNAUTHORIZED,
  INVALID_CREDENTIALS: HttpStatus.UNAUTHORIZED,
  FORBIDDEN: HttpStatus.FORBIDDEN,
  GAME_NOT_FOUND: HttpStatus.NOT_FOUND,
  LEVEL_NOT_FOUND: HttpStatus.NOT_FOUND,
  EMAIL_TAKEN: HttpStatus.CONFLICT,
  USERNAME_TAKEN: HttpStatus.CONFLICT,
  LEVEL_ALREADY_EXISTS: HttpStatus.CONFLICT,
  LEVEL_VERSION_NOT_GREATER: HttpStatus.CONFLICT,
  SERVICE_UNAVAILABLE: HttpStatus.SERVICE_UNAVAILABLE,
  INTERNAL_ERROR: HttpStatus.INTERNAL_SERVER_ERROR,
};

const HTTP_STATUS_CODE: Readonly<Record<number, string>> = {
  [HttpStatus.BAD_REQUEST]: 'VALIDATION_ERROR',
  [HttpStatus.UNAUTHORIZED]: 'UNAUTHORIZED',
  [HttpStatus.FORBIDDEN]: 'FORBIDDEN',
  [HttpStatus.NOT_FOUND]: 'NOT_FOUND',
  [HttpStatus.CONFLICT]: 'CONFLICT',
  [HttpStatus.TOO_MANY_REQUESTS]: 'TOO_MANY_REQUESTS',
};

@Catch()
export class GlobalExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(GlobalExceptionFilter.name);

  constructor(@Inject(CLOCK) private readonly clock: Clock) {}

  public catch(exception: unknown, host: ArgumentsHost): void {
    const response = host.switchToHttp().getResponse<Response>();
    const { status, code, message, details } = this.classify(exception);

    const body: ErrorEnvelope = {
      success: false,
      error: { code, message, details },
      meta: {
        timestamp: this.clock.now().toISOString(),
      },
    };

    response.status(status).json(body);
  }

  private classify(exception: unknown): {
    status: number;
    code: string;
    message: string;
    details: readonly DomainErrorDetail[];
  } {
    if (exception instanceof DomainError) {
      return {
        status: DOMAIN_ERROR_STATUS[exception.code()] ?? HttpStatus.BAD_REQUEST,
        code: exception.code(),
        message: exception.message,
        details: exception.details(),
      };
    }

    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const payload = exception.getResponse();
      const message =
        typeof payload === 'string'
          ? payload
          : typeof payload === 'object' && payload !== null && 'message' in payload
            ? Array.isArray(payload.message)
              ? payload.message.join('; ')
              : String(payload.message)
            : exception.message;

      return {
        status,
        code: HTTP_STATUS_CODE[status] ?? 'INTERNAL_ERROR',
        message,
        details: [],
      };
    }

    this.logger.error(
      'Unhandled exception',
      exception instanceof Error ? exception.stack : String(exception),
    );

    return {
      status: HttpStatus.INTERNAL_SERVER_ERROR,
      code: 'INTERNAL_ERROR',
      message: 'An unexpected error occurred',
      details: [],
    };
  }
}
