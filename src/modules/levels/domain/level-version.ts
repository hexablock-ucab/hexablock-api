import { LevelValidationError } from './errors';

export class LevelVersion {
  private readonly rawValue: number;

  private constructor(value: number) {
    this.rawValue = value;
  }

  public static create(value: number, field = 'version'): LevelVersion {
    if (typeof value !== 'number' || !Number.isInteger(value) || value < 1) {
      throw new LevelValidationError('Invalid level version', [
        { field, issue: 'Must be an integer greater than or equal to 1' },
      ]);
    }

    return new LevelVersion(value);
  }

  public static restore(value: number): LevelVersion {
    return LevelVersion.create(value);
  }

  public get value(): number {
    return this.rawValue;
  }

  public isGreaterThan(other: LevelVersion): boolean {
    return this.rawValue > other.rawValue;
  }

  public equals(other: LevelVersion): boolean {
    return this.rawValue === other.rawValue;
  }

  public toString(): string {
    return String(this.rawValue);
  }
}
