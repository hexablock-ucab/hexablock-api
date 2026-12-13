import { Clock } from '../../../../shared/application/ports/clock';
import { GameHasNoLevelsError, Timestamp } from '../../../../shared/domain';
import {
  GameNotFoundError,
  LevelDefinition,
  LevelDocument,
  LevelDocumentObject,
  LevelValidatorRegistry,
} from '../../domain';
import { LevelDocumentChecker } from '../ports/level-document-checker';
import { GameCatalogReader } from '../ports/game-catalog-reader';
import { LevelRepository } from '../ports/level-repository';
import { CreateLevelInput, ICreateLevelUseCase } from '../ports/input/create-level.port';

export class CreateLevelUseCase implements ICreateLevelUseCase {
  constructor(
    private readonly gameCatalogReader: GameCatalogReader,
    private readonly levelRepository: LevelRepository,
    private readonly validatorRegistry: LevelValidatorRegistry,
    private readonly documentChecker: LevelDocumentChecker,
    private readonly clock: Clock,
  ) {}

  public async execute(input: CreateLevelInput): Promise<LevelDocumentObject> {
    const document = LevelDocument.create(this.documentChecker.check(input.document));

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

    await this.levelRepository.create(level);
    return level.document.toPlainObject();
  }
}
