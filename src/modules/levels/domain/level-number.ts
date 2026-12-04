import { LevelValidationError } from './errors';

export class LevelNumber {
  private readonly rawValue: number;

  private constructor(value: number) {
    this.rawValue = value;
  }

  public static create(value: number, field = 'number'): LevelNumber {
    if (typeof value !== 'number' || !Number.isInteger(value) || value < 1) {
      throw new LevelValidationError('Invalid level number', [
        { field, issue: 'Must be an integer greater than or equal to 1' },
      ]);
    }

    return new LevelNumber(value);
  }

  public static restore(value: number): LevelNumber {
    return LevelNumber.create(value);
  }

  public get value(): number {
    return this.rawValue;
  }

  public toPaddedString(): string {
    return String(this.rawValue).padStart(3, '0');
  }

  public equals(other: LevelNumber): boolean {
    return this.rawValue === other.rawValue;
  }

  public toString(): string {
    return String(this.rawValue);
  }
}
