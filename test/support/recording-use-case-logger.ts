import {
  UseCaseFailureLog,
  UseCaseLogger,
  UseCaseSuccessLog,
} from '../../src/shared/application/ports/use-case-logger';

export class RecordingUseCaseLogger implements UseCaseLogger {
  public readonly successLogs: UseCaseSuccessLog[] = [];
  public readonly failureLogs: UseCaseFailureLog[] = [];

  public logSuccess(entry: UseCaseSuccessLog): void {
    this.successLogs.push(entry);
  }

  public logFailure(entry: UseCaseFailureLog): void {
    this.failureLogs.push(entry);
  }
}
