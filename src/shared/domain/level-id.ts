import { ValidationError } from './validation-error';

const LEVEL_ID_MIN_LENGTH = 6;
const LEVEL_ID_MAX_LENGTH = 64;
const LEVEL_ID_PATTERN = /^[a-z][a-z0-9-]+-[0-9]{3}$/;

export class LevelId {
  private readonly rawValue: string;

  private constructor(value: string) {
    this.rawValue = value;
  }

  public static create(value: string, field = 'levelId'): LevelId {
    if (
      typeof value !== 'string' ||
      value.length < LEVEL_ID_MIN_LENGTH ||
      value.length > LEVEL_ID_MAX_LENGTH ||
      !LEVEL_ID_PATTERN.test(value)
    ) {
      throw new ValidationError('Invalid levelId', [
        {
          field,
          issue:
            'Must be 6 to 64 characters matching ^[a-z][a-z0-9-]+-[0-9]{3}$ (for example hexa-fit-001)',
        },
      ]);
    }

    return new LevelId(value);
  }

  public static restore(value: string): LevelId {
    return LevelId.create(value);
  }

  public get value(): string {
    return this.rawValue;
  }

  public equals(other: LevelId): boolean {
    return this.rawValue === other.rawValue;
  }

  public toString(): string {
    return this.rawValue;
  }
}
