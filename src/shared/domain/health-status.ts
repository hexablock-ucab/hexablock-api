import { DomainError } from './domain-error';

export type HealthState = 'ok';

const VALID_HEALTH_STATES: ReadonlySet<string> = new Set<HealthState>(['ok']);

export class InvalidHealthStatusError extends DomainError {
  constructor(rawStatus: string) {
    super('VALIDATION_ERROR', `Invalid health status: ${rawStatus}`, [
      { field: 'status', issue: 'Must be "ok"' },
    ]);
  }
}

export class HealthStatus {
  private readonly _value: HealthState;

  private constructor(value: HealthState) {
    this._value = value;
  }

  public static ok(): HealthStatus {
    return new HealthStatus('ok');
  }

  public static from(rawStatus: string): HealthStatus {
    if (!VALID_HEALTH_STATES.has(rawStatus)) {
      throw new InvalidHealthStatusError(rawStatus);
    }
    return new HealthStatus(rawStatus as HealthState);
  }

  public get value(): HealthState {
    return this._value;
  }

  public equals(other: HealthStatus): boolean {
    return this._value === other._value;
  }
}
