import { AccountValidationError } from './account-errors';

const ARGON2ID_PREFIX = '$argon2id$';

export class PasswordHash {
  private readonly rawValue: string;

  private constructor(value: string) {
    this.rawValue = value;
  }

  public static create(encoded: string): PasswordHash {
    if (typeof encoded !== 'string' || !encoded.startsWith(ARGON2ID_PREFIX)) {
      throw new AccountValidationError('Invalid password hash', [
        { field: 'passwordHash', issue: 'Must be a non-empty Argon2id hash' },
      ]);
    }

    const trimmed = encoded.trim();
    if (trimmed.length <= ARGON2ID_PREFIX.length) {
      throw new AccountValidationError('Invalid password hash', [
        { field: 'passwordHash', issue: 'Must be a non-empty Argon2id hash' },
      ]);
    }

    return new PasswordHash(trimmed);
  }

  public get value(): string {
    return this.rawValue;
  }

  public equals(other: PasswordHash): boolean {
    return this.rawValue === other.rawValue;
  }

  public toString(): string {
    return '[REDACTED]';
  }

  public toJSON(): string {
    return '[REDACTED]';
  }
}
