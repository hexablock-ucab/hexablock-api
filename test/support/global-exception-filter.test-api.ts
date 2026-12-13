import {
  ArgumentsHost,
  BadRequestException,
  ConflictException,
  ForbiddenException,
  HttpException,
  Logger,
  NotFoundException,
  PayloadTooLargeException,
  UnauthorizedException,
} from '@nestjs/common';
import { ThrottlerException } from '@nestjs/throttler';
import { loadOpenApiDocument } from '../../src/shared/frameworks/openapi/load-openapi-document';
import { DomainError, DomainErrorDetail } from '../../src/shared/domain/domain-error';
import {
  ErrorEnvelope,
  GlobalExceptionFilter,
} from '../../src/shared/interface-adapters/http/global-exception.filter';
import { FixedClock } from './fixed-clock';

class TestDomainError extends DomainError {
  constructor(code: string, message: string, details: readonly DomainErrorDetail[] = []) {
    super(code, message, details);
  }
}

export class GlobalExceptionFilterTestApi {
  private readonly filter: GlobalExceptionFilter;
  private loggerErrorSpy: jest.SpyInstance | undefined;
  private capturedStatus: number | undefined;
  private capturedBody: ErrorEnvelope | undefined;
  private readonly returnedCodes: string[] = [];

  private constructor(fixedTimestamp: string) {
    this.filter = new GlobalExceptionFilter(new FixedClock(fixedTimestamp));
  }

  public static create(fixedTimestamp = '2026-12-03T12:00:00.000Z'): GlobalExceptionFilterTestApi {
    return new GlobalExceptionFilterTestApi(fixedTimestamp);
  }

  public givenSpyOnLoggerError(): this {
    this.loggerErrorSpy = jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    return this;
  }

  public domainError(
    code: string,
    message: string,
    details: readonly DomainErrorDetail[] = [],
  ): DomainError {
    return new TestDomainError(code, message, details);
  }

  public whenExceptionIsCaught(exception: unknown): void {
    const response = {
      status: (code: number) => {
        this.capturedStatus = code;
        return response;
      },
      json: (body: ErrorEnvelope) => {
        this.capturedBody = body;
        return response;
      },
    };

    const host = {
      switchToHttp: () => ({
        getResponse: () => response,
      }),
    } as unknown as ArgumentsHost;

    this.filter.catch(exception, host);
  }

  public whenEveryMappedFailureIsCaught(): void {
    const failures: unknown[] = [
      this.domainError('SOMETHING_NEW', 'A rule nobody mapped'),
      new Error('boom'),
      new BadRequestException('bad'),
      new UnauthorizedException(),
      new ForbiddenException(),
      new NotFoundException(),
      new ConflictException(),
      new PayloadTooLargeException(),
      new ThrottlerException(),
      new HttpException('teapot', 418),
    ];
    for (const failure of failures) {
      this.whenExceptionIsCaught(failure);
      this.returnedCodes.push(this.capturedBody?.error.code ?? 'NO_BODY');
    }
  }

  public thenEveryReturnedCodeBelongsToTheContract(): void {
    const schemas = loadOpenApiDocument().components?.schemas ?? {};
    const errorCode = schemas['ErrorCode'] as { enum: string[] };
    expect(this.returnedCodes).toHaveLength(10);
    for (const code of this.returnedCodes) {
      expect(errorCode.enum).toContain(code);
    }
  }

  public thenResponseIs(
    expectedStatus: number,
    expectedCode: string,
    expectedMessage: string,
    expectedDetails: readonly DomainErrorDetail[] = [],
  ): void {
    expect(this.capturedStatus).toBe(expectedStatus);
    expect(this.capturedBody).toEqual({
      success: false,
      error: {
        code: expectedCode,
        message: expectedMessage,
        details: expectedDetails,
      },
      meta: {
        timestamp: expect.any(String) as unknown,
      },
    });
  }

  public thenLoggerErrorWasCalledWith(expectedMessage: string): void {
    expect(this.loggerErrorSpy).toHaveBeenCalledTimes(1);
    expect(this.loggerErrorSpy).toHaveBeenCalledWith(expectedMessage, expect.any(String));
    this.loggerErrorSpy?.mockRestore();
  }

  public cleanup(): void {
    this.loggerErrorSpy?.mockRestore();
  }
}
