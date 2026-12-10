import { DomainError } from './domain-error';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export class InvalidUserIdError extends DomainError {
  constructor() {
    super('VALIDATION_ERROR', 'Invalid user identifier', [
      { field: 'userId', issue: 'Must be a valid UUID' },
    ]);
  }
}

export class UserId {
  private readonly rawValue: string;

  private constructor(value: string) {
    this.rawValue = value;
  }

  public static create(value: string): UserId {
    if (typeof value !== 'string' || !UUID_PATTERN.test(value)) {
      throw new InvalidUserIdError();
    }

    return new UserId(value.toLowerCase());
  }

  public get value(): string {
    return this.rawValue;
  }

  public equals(other: UserId): boolean {
    return this.rawValue === other.rawValue;
  }

  public compareTo(other: UserId): number {
    if (this.rawValue < other.rawValue) {
      return -1;
    }
    if (this.rawValue > other.rawValue) {
      return 1;
    }
    return 0;
  }

  public toString(): string {
    return this.rawValue;
  }
}
