import { AccountValidationError } from './account-errors';

export type RoleName = 'PLAYER' | 'ADMIN';

const VALID_ROLES: ReadonlySet<string> = new Set<RoleName>(['PLAYER', 'ADMIN']);

export class Role {
  private readonly rawValue: RoleName;

  private constructor(value: RoleName) {
    this.rawValue = value;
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
    return this.rawValue;
  }

  public canChangeLevels(): boolean {
    return this.rawValue === 'ADMIN';
  }

  public isAdmin(): boolean {
    return this.rawValue === 'ADMIN';
  }

  public equals(other: Role): boolean {
    return this.rawValue === other.rawValue;
  }

  public toString(): string {
    return this.rawValue;
  }
}
