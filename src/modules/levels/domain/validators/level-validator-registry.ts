import { GameId } from '../../../../shared/domain';
import { GameNotFoundError } from '../errors';
import { LevelSchemaValidator } from './level-schema-validator';

export class LevelValidatorRegistry {
  private readonly validatorsByGameId: ReadonlyMap<string, LevelSchemaValidator>;

  constructor(validators: readonly LevelSchemaValidator[]) {
    const map = new Map<string, LevelSchemaValidator>();
    for (const validator of validators) {
      const key = validator.gameId().value;
      if (map.has(key)) {
        throw new Error(`Duplicate level schema validator registered for gameId "${key}"`);
      }
      map.set(key, validator);
    }
    this.validatorsByGameId = map;
  }

  public validatorFor(gameId: GameId): LevelSchemaValidator {
    const validator = this.validatorsByGameId.get(gameId.value);
    if (!validator) {
      throw new GameNotFoundError(gameId.value);
    }
    return validator;
  }

  public has(gameId: GameId): boolean {
    return this.validatorsByGameId.has(gameId.value);
  }
}
