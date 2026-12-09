import { Timestamp, ValidationError } from '../../../shared/domain';

const DEFAULT_MAX_FUTURE_SECONDS = 300;

export class ClockSkewTolerance {
  private static readonly DEFAULT = new ClockSkewTolerance(DEFAULT_MAX_FUTURE_SECONDS);

  private readonly maxFutureSeconds: number;

  private constructor(maxFutureSeconds: number) {
    this.maxFutureSeconds = maxFutureSeconds;
  }

  /** The 300 seconds of ADR-0008. */
  public static default(): ClockSkewTolerance {
    return ClockSkewTolerance.DEFAULT;
  }

  public static ofSeconds(seconds: number): ClockSkewTolerance {
    if (typeof seconds !== 'number' || !Number.isInteger(seconds) || seconds < 0) {
      throw new ValidationError('Invalid clock skew tolerance', [
        {
          field: 'seconds',
          issue: 'Must be an integer greater than or equal to 0',
        },
      ]);
    }

    return new ClockSkewTolerance(seconds);
  }

  public get seconds(): number {
    return this.maxFutureSeconds;
  }

  public accepts(achievedAt: Timestamp, now: Timestamp): boolean {
    return !achievedAt.isAfter(now.plusSeconds(this.maxFutureSeconds));
  }

  public assertAcceptable(achievedAt: Timestamp, now: Timestamp, field = 'achievedAt'): void {
    if (!this.accepts(achievedAt, now)) {
      const minutes = Math.round(this.maxFutureSeconds / 60);
      const issue =
        this.maxFutureSeconds % 60 === 0
          ? `Timestamp cannot be more than ${minutes} minutes in the future`
          : `Timestamp cannot be more than ${this.maxFutureSeconds} seconds in the future`;

      throw new ValidationError('Invalid progress payload', [{ field, issue }]);
    }
  }

  public equals(other: ClockSkewTolerance): boolean {
    return this.maxFutureSeconds === other.maxFutureSeconds;
  }
}
