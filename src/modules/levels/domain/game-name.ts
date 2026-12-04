import { LevelValidationError } from './errors';

const MIN_LENGTH = 1;
const MAX_LENGTH = 64;

export class GameName {
  private readonly rawValue: string;

  private constructor(value: string) {
    this.rawValue = value;
  }

  public static create(value: string, field = 'name'): GameName {
    if (typeof value !== 'string') {
      throw new LevelValidationError('Invalid game name', [
        { field, issue: 'Must be a string between 1 and 64 characters' },
      ]);
    }

    const trimmed = value.trim();
    if (trimmed.length < MIN_LENGTH || trimmed.length > MAX_LENGTH) {
      throw new LevelValidationError('Invalid game name', [
        { field, issue: 'Must be between 1 and 64 characters after trimming' },
      ]);
    }

    return new GameName(trimmed);
  }

  public static restore(value: string): GameName {
    return GameName.create(value);
  }

  public get value(): string {
    return this.rawValue;
  }

  public equals(other: GameName): boolean {
    return this.rawValue === other.rawValue;
  }

  public toString(): string {
    return this.rawValue;
  }
}
