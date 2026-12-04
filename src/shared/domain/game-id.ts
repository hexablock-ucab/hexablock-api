import { ValidationError } from './validation-error';

const GAME_ID_PATTERN = /^[a-z][a-z0-9-]{1,31}$/;

export class GameId {
  private readonly rawValue: string;

  private constructor(value: string) {
    this.rawValue = value;
  }

  public static create(value: string, field = 'gameId'): GameId {
    if (typeof value !== 'string' || !GAME_ID_PATTERN.test(value)) {
      throw new ValidationError('Invalid gameId', [
        {
          field,
          issue: 'Must be a lowercase slug of 2 to 32 characters matching ^[a-z][a-z0-9-]{1,31}$',
        },
      ]);
    }

    return new GameId(value);
  }

  public static restore(value: string): GameId {
    return GameId.create(value);
  }

  public get value(): string {
    return this.rawValue;
  }

  public equals(other: GameId): boolean {
    return this.rawValue === other.rawValue;
  }

  public toString(): string {
    return this.rawValue;
  }
}
