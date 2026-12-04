import { AuthorizedInput } from '../../../../shared/application/decorators';
import { Clock } from '../../../../shared/application/ports/clock';
import { IUseCase } from '../../../../shared/application/ports/use-case';
import { Timestamp } from '../../../../shared/domain';
import {
  GameHasNoLevelsError,
  GameNotFoundError,
  LevelDefinition,
  LevelDocument,
  LevelDocumentObject,
  LevelValidationError,
  LevelValidatorRegistry,
} from '../../domain';
import { GameCatalogReader } from '../ports/game-catalog-reader';
import { LevelRepository } from '../ports/level-repository';

export interface CreateLevelInput extends AuthorizedInput {
  readonly document: unknown;
}

export class CreateLevelUseCase implements IUseCase<CreateLevelInput, LevelDocumentObject> {
  constructor(
    private readonly gameCatalogReader: GameCatalogReader,
    private readonly levelRepository: LevelRepository,
    private readonly validatorRegistry: LevelValidatorRegistry,
    private readonly clock: Clock,
  ) {}

  public async execute(input: CreateLevelInput): Promise<LevelDocumentObject> {
    const document = LevelDocument.create(input.document);

    const game = await this.gameCatalogReader.findById(document.gameId);
    if (!game) {
      throw new GameNotFoundError(document.gameId.value);
    }
    if (!game.hasLevels()) {
      throw new GameHasNoLevelsError(document.gameId.value);
    }

    const validator = this.validatorRegistry.validatorFor(document.gameId);
    const now = Timestamp.fromDate(this.clock.now());
    const level = LevelDefinition.create(document, validator, now);

    const uniqueKey = validator.uniquePayloadKey(document);
    if (uniqueKey !== null) {
      const existingLevels = await this.levelRepository.findByGameId(document.gameId);
      const duplicate = existingLevels.find(
        (stored) => validator.uniquePayloadKey(stored.document) === uniqueKey,
      );
      if (duplicate) {
        throw new LevelValidationError('Invalid level definition', [
          {
            field: 'payload',
            issue: `Duplicate unique payload key (${uniqueKey}) already used by level ${duplicate.levelId.value}`,
          },
        ]);
      }
    }

    await this.levelRepository.create(level);
    return level.document.toPlainObject();
  }
}
