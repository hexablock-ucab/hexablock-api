import { ArgumentsHost, Logger } from '@nestjs/common';
import { DomainErrorDetail } from '../../src/shared/domain/domain-error';
import {
  ErrorEnvelope,
  GlobalExceptionFilter,
} from '../../src/shared/interface-adapters/http/global-exception.filter';
import { FixedClock } from './fixed-clock';

export class GlobalExceptionFilterTestApi {
  private readonly filter: GlobalExceptionFilter;
  private loggerErrorSpy: jest.SpyInstance | undefined;
  private capturedStatus: number | undefined;
  private capturedBody: ErrorEnvelope | undefined;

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

  public thenResponseDoesNotExpose(secretDetail: string): void {
    expect(JSON.stringify(this.capturedBody)).not.toContain(secretDetail);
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
