import { ValidationError } from './validation-error';

const ISO_DATE_TIME_PATTERN =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,9})?(?:Z|[+-]\d{2}:\d{2})$/;

export class Timestamp {
  private readonly epochMs: number;

  private constructor(epochMs: number) {
    this.epochMs = Math.trunc(epochMs);
  }

  public static fromDate(date: Date, field = 'timestamp'): Timestamp {
    if (!(date instanceof Date) || Number.isNaN(date.getTime())) {
      throw new ValidationError('Invalid timestamp', [
        {
          field,
          issue: 'Must be a valid UTC Date instance',
        },
      ]);
    }

    return new Timestamp(date.getTime());
  }

  public static fromIsoString(value: string, field = 'timestamp'): Timestamp {
    if (typeof value !== 'string' || !ISO_DATE_TIME_PATTERN.test(value)) {
      throw new ValidationError('Invalid timestamp', [
        {
          field,
          issue: 'Must be a valid ISO-8601 date-time string',
        },
      ]);
    }

    const parsedMs = Date.parse(value);
    if (Number.isNaN(parsedMs)) {
      throw new ValidationError('Invalid timestamp', [
        {
          field,
          issue: 'Must be a valid ISO-8601 date-time string',
        },
      ]);
    }

    // Reject impossible calendar dates like 2026-02-30 that Date.parse rolls over.
    const datePart = value.slice(0, 10);
    const [yearText, monthText, dayText] = datePart.split('-');
    const year = Number(yearText);
    const month = Number(monthText);
    const day = Number(dayText);
    const calendarCheck = new Date(Date.UTC(year, month - 1, day));
    if (
      calendarCheck.getUTCFullYear() !== year ||
      calendarCheck.getUTCMonth() + 1 !== month ||
      calendarCheck.getUTCDate() !== day
    ) {
      throw new ValidationError('Invalid timestamp', [
        {
          field,
          issue: 'Must be a valid ISO-8601 date-time string',
        },
      ]);
    }

    return new Timestamp(parsedMs);
  }

  public static fromEpochMs(epochMs: number, field = 'timestamp'): Timestamp {
    if (!Number.isFinite(epochMs)) {
      throw new ValidationError('Invalid timestamp', [
        {
          field,
          issue: 'Must be a finite epoch millisecond value',
        },
      ]);
    }

    return new Timestamp(epochMs);
  }

  public static restore(value: Date | string): Timestamp {
    return value instanceof Date ? Timestamp.fromDate(value) : Timestamp.fromIsoString(value);
  }

  public get milliseconds(): number {
    return this.epochMs;
  }

  public isAfter(other: Timestamp): boolean {
    return this.epochMs > other.epochMs;
  }

  public isBefore(other: Timestamp): boolean {
    return this.epochMs < other.epochMs;
  }

  public plusSeconds(seconds: number): Timestamp {
    if (!Number.isFinite(seconds)) {
      throw new ValidationError('Invalid seconds offset', [
        {
          field: 'seconds',
          issue: 'Must be a finite number',
        },
      ]);
    }

    return new Timestamp(this.epochMs + Math.trunc(seconds * 1000));
  }

  public toDate(): Date {
    return new Date(this.epochMs);
  }

  public toIsoString(): string {
    return new Date(this.epochMs).toISOString();
  }

  public equals(other: Timestamp): boolean {
    return this.epochMs === other.epochMs;
  }

  public toString(): string {
    return this.toIsoString();
  }
}
