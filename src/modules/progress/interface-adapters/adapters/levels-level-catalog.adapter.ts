import { IUseCase } from '../../../../shared/application/ports/use-case';
import { GameId, LevelId } from '../../../../shared/domain';
import { FindLevelIdsOfGameInput, ListLevelsInput, ListLevelsOutput } from '../../../levels';
import { LevelCatalog } from '../../application';

export class LevelsLevelCatalogAdapter implements LevelCatalog {
  constructor(
    private readonly findLevelIdsOfGameUseCase: IUseCase<
      FindLevelIdsOfGameInput,
      readonly LevelId[]
    >,
    private readonly listLevelsUseCase: IUseCase<ListLevelsInput, ListLevelsOutput>,
  ) {}

  public async findLevelIdsOfGame(gameId: GameId): Promise<ReadonlySet<LevelId>> {
    const ids = await this.findLevelIdsOfGameUseCase.execute({ gameId });
    return new Set(ids);
  }

  public async findGameIdsByLevelIds(
    levelIds: readonly LevelId[],
  ): Promise<ReadonlyMap<string, GameId>> {
    if (levelIds.length === 0) {
      return new Map();
    }

    const requested = new Set(levelIds.map((id) => id.value));
    const listed = await this.listLevelsUseCase.execute({});
    const resolved = new Map<string, GameId>();

    for (const level of listed.levels) {
      if (requested.has(level.levelId)) {
        resolved.set(level.levelId, GameId.restore(level.gameId));
      }
    }

    return resolved;
  }
}
