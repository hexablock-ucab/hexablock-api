export interface UseCaseStartLog {
  readonly useCase: string;
  readonly metadata?: Readonly<Record<string, unknown>>;
}

export interface UseCaseSuccessLog {
  readonly useCase: string;
  readonly durationMs: number;
  readonly metadata?: Readonly<Record<string, unknown>>;
}

export interface UseCaseFailureLog {
  readonly useCase: string;
  readonly durationMs: number;
  readonly errorCode: string;
  readonly metadata?: Readonly<Record<string, unknown>>;
}

export interface UseCaseLogger {
  logStart(entry: UseCaseStartLog): void;
  logSuccess(entry: UseCaseSuccessLog): void;
  logFailure(entry: UseCaseFailureLog): void;
}
