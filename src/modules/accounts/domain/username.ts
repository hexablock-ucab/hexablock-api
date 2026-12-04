import { AccountValidationError } from './account-errors';

const USERNAME_PATTERN = /^[A-Za-z0-9_]{3,30}$/;

export class Username {
  private readonly _value: string;

  private constructor(value: string) {
    this._value = value;
  }

  public static create(raw: string): Username {
    if (typeof raw !== 'string' || !USERNAME_PATTERN.test(raw)) {
      throw new AccountValidationError('Invalid username', [
        {
          field: 'username',
          issue:
            'Username must be 3 to 30 characters and use only letters, digits, and underscores',
        },
      ]);
    }

    return new Username(raw);
  }

  public get value(): string {
    return this._value;
  }

  public normalized(): string {
    return this._value.toLowerCase();
  }

  public equals(other: Username): boolean {
    return this.normalized() === other.normalized();
  }

  public toString(): string {
    return this._value;
  }
}
