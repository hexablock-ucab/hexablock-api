import { Clock } from '../../../../shared/application/ports/clock';
import { IUseCase } from '../../../../shared/application/ports/use-case';
import { GameId, Timestamp } from '../../../../shared/domain';
import { GameHasNoLevelsError, GameNotFoundError, LevelDocumentObject } from '../../domain';
import { GameCatalogReader } from '../ports/game-catalog-reader';
import { LevelRepository } from '../ports/level-repository';

export interface ListLevelsInput {
  readonly gameId?: string;
  readonly updatedAfter?: string;
}

export interface ListLevelsOutput {
  readonly syncedAt: string;
  readonly levels: readonly LevelDocumentObject[];
}

export class ListLevelsUseCase implements IUseCase<ListLevelsInput, ListLevelsOutput> {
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
