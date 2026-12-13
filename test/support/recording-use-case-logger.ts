import {
  UseCaseFailureLog,
  UseCaseLogger,
  UseCaseStartLog,
  UseCaseSuccessLog,
} from '../../src/shared/application/ports/use-case-logger';

export class RecordingUseCaseLogger implements UseCaseLogger {
  public readonly startLogs: UseCaseStartLog[] = [];
  public readonly successLogs: UseCaseSuccessLog[] = [];
  public readonly failureLogs: UseCaseFailureLog[] = [];

  public logStart(entry: UseCaseStartLog): void {
    this.startLogs.push(entry);
  }

  public logSuccess(entry: UseCaseSuccessLog): void {
    this.successLogs.push(entry);
  }

  public logFailure(entry: UseCaseFailureLog): void {
    this.failureLogs.push(entry);
  }
}
