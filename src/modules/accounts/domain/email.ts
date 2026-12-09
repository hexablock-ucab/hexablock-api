import { AccountValidationError } from './account-errors';

const MAX_EMAIL_LENGTH = 254;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/;

export class Email {
  private readonly rawValue: string;

  private constructor(value: string) {
    this.rawValue = value;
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
    return this.rawValue;
  }

  public equals(other: Email): boolean {
    return this.rawValue === other.rawValue;
  }

  public toString(): string {
    return this.rawValue;
  }
}
