import { Clock } from '../../../../shared/application/ports/clock';
import { GameHasNoLevelsError, GameId, Timestamp } from '../../../../shared/domain';
import { GameNotFoundError } from '../../domain';
import { GameCatalogReader } from '../ports/game-catalog-reader';
import { LevelRepository } from '../ports/level-repository';
import {
  IListLevelsUseCase,
  ListLevelsInput,
  ListLevelsOutput,
} from '../ports/input/list-levels.port';

export class ListLevelsUseCase implements IListLevelsUseCase {
  constructor(
    private readonly gameCatalogReader: GameCatalogReader,
    private readonly levelRepository: LevelRepository,
    private readonly clock: Clock,
  ) {}

  public async execute(input: ListLevelsInput): Promise<ListLevelsOutput> {
    const gameId = input.gameId !== undefined ? GameId.create(input.gameId, 'gameId') : undefined;
    const updatedAfter =
      input.updatedAfter !== undefined
        ? Timestamp.fromIsoString(input.updatedAfter, 'updatedAfter')
        : undefined;

    if (gameId !== undefined) {
      const game = await this.gameCatalogReader.findById(gameId);
      if (!game) {
        throw new GameNotFoundError(gameId.value);
      }
      if (!game.hasLevels()) {
        throw new GameHasNoLevelsError(gameId.value);
      }
    }

    const syncedAt = Timestamp.fromDate(this.clock.now());
    const levels = await this.levelRepository.findAll({ gameId, updatedAfter });

    return {
      syncedAt: syncedAt.toIsoString(),
      levels: levels.map((level) => level.document.toPlainObject()),
    };
  }
}
