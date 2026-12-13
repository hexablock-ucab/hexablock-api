import { GameId, LevelId } from '../../../../shared/domain';
import { IFindGamesOfLevelsUseCase, IFindLevelIdsOfGameUseCase } from '../../../levels';
import { LevelCatalog } from '../../application';

export class LevelsLevelCatalogAdapter implements LevelCatalog {
  constructor(
    private readonly findLevelIdsOfGameUseCase: IFindLevelIdsOfGameUseCase,
    private readonly findGamesOfLevelsUseCase: IFindGamesOfLevelsUseCase,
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

    const everyLevel = await this.findGameOfEveryLevel();
    const resolved = new Map<string, GameId>();
    for (const levelId of levelIds) {
      const gameId = everyLevel.get(levelId.value);
      if (gameId) {
        resolved.set(levelId.value, gameId);
      }
    }
    return resolved;
  }

  public async findGameOfEveryLevel(): Promise<ReadonlyMap<string, GameId>> {
    const pairs = await this.findGamesOfLevelsUseCase.execute({});
    return new Map(pairs.map((pair) => [pair.levelId.value, pair.gameId]));
  }
}
