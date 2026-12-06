import { AccountValidationError } from './account-errors';

const MAX_EMAIL_LENGTH = 254;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/;

export class Email {
  private readonly _value: string;

  private constructor(value: string) {
    this._value = value;
  }

  public static create(raw: string): Email {
    if (typeof raw !== 'string') {
      throw new AccountValidationError('Invalid email address', [
        { field: 'email', issue: 'Must be a valid email address' },
      ]);
    }

    const normalized = raw.trim().toLowerCase();
    if (
      normalized.length === 0 ||
      normalized.length > MAX_EMAIL_LENGTH ||
      !EMAIL_PATTERN.test(normalized)
    ) {
      throw new AccountValidationError('Invalid email address', [
        { field: 'email', issue: 'Must be a valid email address' },
      ]);
    }

    return new Email(normalized);
  }

  public get value(): string {
    return this._value;
  }

  public equals(other: Email): boolean {
    return this._value === other._value;
  }

  public toString(): string {
    return this._value;
  }
}
