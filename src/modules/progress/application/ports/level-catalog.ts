import { GameId, LevelId } from '../../../../shared/domain';

export interface LevelCatalog {
  findLevelIdsOfGame(gameId: GameId): Promise<ReadonlySet<LevelId>>;
  /** The variant of the given levels; a level that does not exist is absent from the map. */
  findGameIdsByLevelIds(levelIds: readonly LevelId[]): Promise<ReadonlyMap<string, GameId>>;
  /** The variant of every level, keyed by level id. */
  findGameOfEveryLevel(): Promise<ReadonlyMap<string, GameId>>;
}
