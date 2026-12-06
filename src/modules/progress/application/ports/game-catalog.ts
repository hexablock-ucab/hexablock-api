import { GameId, ProgressMode, VariantStatsConfig } from '../../../../shared/domain';

export interface GameCatalogEntry {
  readonly gameId: GameId;
  readonly mode: ProgressMode;
  readonly statsConfig: VariantStatsConfig;
}

export interface GameCatalog {
  findById(gameId: GameId): Promise<GameCatalogEntry>;
}
