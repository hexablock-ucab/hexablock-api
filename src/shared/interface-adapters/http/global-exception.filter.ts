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

// The message of these statuses is fixed: the one of the library may carry internal details.
const FIXED_HTTP_MESSAGE: Readonly<Record<number, string>> = {
  [HttpStatus.PAYLOAD_TOO_LARGE]: 'Request body is too large',
  [HttpStatus.TOO_MANY_REQUESTS]: 'Too many requests, try again later',
};

const MALFORMED_JSON_MESSAGE = 'Malformed JSON body';
const MALFORMED_REQUEST_MESSAGE = 'Malformed request';

// Nest turns the SyntaxError and the URIError of Express into a BadRequestException that keeps
// the library message, which names positions and tokens of the client input. Only the kind is kept.
function safeBadRequest(libraryMessage: string): string {
  return libraryMessage.includes('JSON') ? MALFORMED_JSON_MESSAGE : MALFORMED_REQUEST_MESSAGE;
}

interface BodyParserError {
  readonly type: string;
  readonly status: number;
}

function isBodyParserError(exception: unknown): exception is BodyParserError {
  return (
    typeof exception === 'object' &&
    exception !== null &&
    'type' in exception &&
    typeof exception.type === 'string' &&
    exception.type.startsWith('entity.') &&
    'status' in exception &&
    typeof exception.status === 'number'
  );
}

const HTTP_STATUS_CODE: Readonly<Record<number, string>> = {
  [HttpStatus.BAD_REQUEST]: 'VALIDATION_ERROR',
  [HttpStatus.UNAUTHORIZED]: 'UNAUTHORIZED',
  [HttpStatus.FORBIDDEN]: 'FORBIDDEN',
  [HttpStatus.NOT_FOUND]: 'NOT_FOUND',
  [HttpStatus.CONFLICT]: 'CONFLICT',
  [HttpStatus.PAYLOAD_TOO_LARGE]: 'PAYLOAD_TOO_LARGE',
  [HttpStatus.TOO_MANY_REQUESTS]: 'TOO_MANY_REQUESTS',
  [HttpStatus.SERVICE_UNAVAILABLE]: 'SERVICE_UNAVAILABLE',
  [HttpStatus.INTERNAL_SERVER_ERROR]: 'INTERNAL_ERROR',
};

interface ClassifiedError {
  readonly status: number;
  readonly code: string;
  readonly message: string;
  readonly details: readonly DomainErrorDetail[];
}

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

  private classify(exception: unknown): ClassifiedError {
    if (exception instanceof DomainError) {
      const status = DOMAIN_ERROR_STATUS[exception.code()];
      if (status === undefined) {
        this.logger.error(
          `Domain error with a code that has no HTTP status: ${exception.code()}`,
          exception.stack,
        );
        return this.unexpected();
      }
      return {
        status,
        code: exception.code(),
        message: exception.message,
        details: exception.details(),
      };
    }

    if (isBodyParserError(exception)) {
      return this.fromStatus(exception.status, 'Request body was rejected');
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

      return this.fromStatus(
        status,
        status === (HttpStatus.BAD_REQUEST as number) ? safeBadRequest(message) : message,
      );
    }

    this.logger.error(
      'Unhandled exception',
      exception instanceof Error ? exception.stack : String(exception),
    );

    return this.unexpected();
  }

  private fromStatus(status: number, message: string): ClassifiedError {
    const code = HTTP_STATUS_CODE[status];
    if (code === undefined) {
      this.logger.error(`HTTP exception with a status outside the contract: ${status}`);
      return this.unexpected();
    }
    return { status, code, message: FIXED_HTTP_MESSAGE[status] ?? message, details: [] };
  }

  private unexpected(): ClassifiedError {
    return {
      status: HttpStatus.INTERNAL_SERVER_ERROR,
      code: 'INTERNAL_ERROR',
      message: 'An unexpected error occurred',
      details: [],
    };
  }
}
