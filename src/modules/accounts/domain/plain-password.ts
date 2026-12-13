import { AccountValidationError } from './account-errors';

const MIN_PASSWORD_LENGTH = 12;
const MAX_PASSWORD_LENGTH = 128;

export class PlainPassword {
  private readonly rawValue: string;

  private constructor(value: string) {
    this.rawValue = value;
  }

  public static create(raw: string): PlainPassword {
    if (
      typeof raw !== 'string' ||
      raw.length < MIN_PASSWORD_LENGTH ||
      raw.length > MAX_PASSWORD_LENGTH
    ) {
      throw new AccountValidationError('Invalid password', [
        {
          field: 'password',
          issue: 'Password must be between 12 and 128 characters',
        },
      ]);
    }

    return new PlainPassword(raw);
  }

  public get value(): string {
    return this.rawValue;
  }

  public equals(other: PlainPassword): boolean {
    return this.rawValue === other.rawValue;
  }

  public toString(): string {
    return '[REDACTED]';
  }

  public toJSON(): string {
    return '[REDACTED]';
  }
}
