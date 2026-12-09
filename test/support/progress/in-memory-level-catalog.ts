import { GameId, LevelId } from '../../../src/shared/domain';
import { LevelCatalog } from '../../../src/modules/progress/application';

export class InMemoryLevelCatalog implements LevelCatalog {
  private readonly levelsByGame = new Map<string, Set<string>>();
  private readonly gameByLevel = new Map<string, GameId>();

  public registerLevels(gameId: GameId, levelIds: readonly string[]): void {
    const existing = this.levelsByGame.get(gameId.value) ?? new Set<string>();
    for (const rawId of levelIds) {
      const levelId = LevelId.create(rawId);
      existing.add(levelId.value);
      this.gameByLevel.set(levelId.value, gameId);
    }
    this.levelsByGame.set(gameId.value, existing);
  }

  public findLevelIdsOfGame(gameId: GameId): Promise<ReadonlySet<LevelId>> {
    const ids = this.levelsByGame.get(gameId.value) ?? new Set<string>();
    return Promise.resolve(new Set(Array.from(ids, (value) => LevelId.restore(value))));
  }

  public findGameIdsByLevelIds(levelIds: readonly LevelId[]): Promise<ReadonlyMap<string, GameId>> {
    const result = new Map<string, GameId>();
    for (const id of levelIds) {
      const gameId = this.gameByLevel.get(id.value);
      if (gameId) {
        result.set(id.value, gameId);
      }
    }
    return Promise.resolve(result);
  }

  public findGameOfEveryLevel(): Promise<ReadonlyMap<string, GameId>> {
    return Promise.resolve(new Map(this.gameByLevel));
  }
}
