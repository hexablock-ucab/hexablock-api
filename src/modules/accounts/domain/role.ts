import { AccountValidationError } from './account-errors';

export type RoleName = 'PLAYER' | 'ADMIN';

const VALID_ROLES: ReadonlySet<string> = new Set<RoleName>(['PLAYER', 'ADMIN']);

export class Role {
  private readonly _value: RoleName;

  private constructor(value: RoleName) {
    this._value = value;
  }

  public static player(): Role {
    return new Role('PLAYER');
  }

  public static admin(): Role {
    return new Role('ADMIN');
  }

  public static create(raw: string): Role {
    if (typeof raw !== 'string' || !VALID_ROLES.has(raw)) {
      throw new AccountValidationError('Invalid role', [
        { field: 'role', issue: 'Role must be PLAYER or ADMIN' },
      ]);
    }

    return new Role(raw as RoleName);
  }

  public get value(): RoleName {
    return this._value;
  }

  public canChangeLevels(): boolean {
    return this._value === 'ADMIN';
  }

  public isAdmin(): boolean {
    return this._value === 'ADMIN';
  }

  public equals(other: Role): boolean {
    return this._value === other._value;
  }

  public toString(): string {
    return this._value;
  }
}
