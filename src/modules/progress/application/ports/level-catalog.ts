import { GameId, LevelId } from '../../../../shared/domain';

export interface LevelCatalog {
  findLevelIdsOfGame(gameId: GameId): Promise<ReadonlySet<LevelId>>;
  findGameIdsByLevelIds(levelIds: readonly LevelId[]): Promise<ReadonlyMap<string, GameId>>;
}
