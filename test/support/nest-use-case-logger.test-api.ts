import { Logger } from '@nestjs/common';
import {
  UseCaseFailureLog,
  UseCaseStartLog,
  UseCaseSuccessLog,
} from '../../src/shared/application/ports/use-case-logger';
import { NestUseCaseLogger } from '../../src/shared/interface-adapters/logging/nest-use-case-logger';

export class NestUseCaseLoggerTestApi {
  private readonly adapter = new NestUseCaseLogger();
  private readonly logSpy: jest.SpyInstance;
  private readonly warnSpy: jest.SpyInstance;
  private readonly errorSpy: jest.SpyInstance;
  private readonly infoMessages: string[] = [];
  private readonly warnMessages: string[] = [];
  private readonly errorMessages: string[] = [];

  private constructor() {
    this.logSpy = jest.spyOn(Logger.prototype, 'log').mockImplementation((message: unknown) => {
      this.infoMessages.push(String(message));
    });
    this.warnSpy = jest.spyOn(Logger.prototype, 'warn').mockImplementation((message: unknown) => {
      this.warnMessages.push(String(message));
    });
    this.errorSpy = jest.spyOn(Logger.prototype, 'error').mockImplementation((message: unknown) => {
      this.errorMessages.push(String(message));
    });
  }

  public static create(): NestUseCaseLoggerTestApi {
    return new NestUseCaseLoggerTestApi();
  }

  public whenStartIsLogged(entry: UseCaseStartLog): void {
    this.adapter.logStart(entry);
  }

  public whenSuccessIsLogged(entry: UseCaseSuccessLog): void {
    this.adapter.logSuccess(entry);
  }

  public whenFailureIsLogged(entry: UseCaseFailureLog): void {
    this.adapter.logFailure(entry);
  }

  public thenLoggedInfoPayload(expected: Record<string, unknown>): void {
    expect(this.infoMessages).toHaveLength(1);
    expect(this.warnMessages).toHaveLength(0);
    expect(this.errorMessages).toHaveLength(0);
    expect(JSON.parse(this.infoMessages[0] ?? '')).toEqual(expected);
  }

  public thenLoggedWarningPayload(expected: Record<string, unknown>): void {
    expect(this.warnMessages).toHaveLength(1);
    expect(this.errorMessages).toHaveLength(0);
    expect(JSON.parse(this.warnMessages[0] ?? '')).toEqual(expected);
  }

  public thenLoggedErrorPayload(expected: Record<string, unknown>): void {
    expect(this.errorMessages).toHaveLength(1);
    expect(this.warnMessages).toHaveLength(0);
    expect(JSON.parse(this.errorMessages[0] ?? '')).toEqual(expected);
  }

  public cleanup(): void {
    this.logSpy.mockRestore();
    this.warnSpy.mockRestore();
    this.errorSpy.mockRestore();
  }
}
