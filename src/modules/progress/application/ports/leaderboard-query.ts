import { PageRequest } from '../../../../shared/application/page-request';
import { GameId, LevelId, Timestamp, UserId, VariantStatsConfig } from '../../../../shared/domain';
import { ResultStats } from '../../domain';

export interface EndlessLeaderboardRow {
  readonly userId: UserId;
  readonly stats: ResultStats;
  readonly achievedAt: Timestamp;
}

export interface LevelLeaderboardRow {
  readonly userId: UserId;
  readonly stats: ResultStats;
  readonly achievedAt: Timestamp;
}

export interface LevelBasedGlobalLeaderboardRow {
  readonly userId: UserId;
  readonly levelsCompleted: number;
  readonly stats: ResultStats;
  readonly achievedAt: Timestamp;
}

export interface LeaderboardPage<TRow> {
  readonly rows: readonly TRow[];
  readonly total: number;
}

export interface LeaderboardQuery {
  findEndlessGlobal(
    gameId: GameId,
    statsConfig: VariantStatsConfig,
    page: PageRequest,
  ): Promise<LeaderboardPage<EndlessLeaderboardRow>>;

  findLevelBasedGlobal(
    levelIds: readonly LevelId[],
    statsConfig: VariantStatsConfig,
    page: PageRequest,
  ): Promise<LeaderboardPage<LevelBasedGlobalLeaderboardRow>>;

  findByLevel(
    levelId: LevelId,
    statsConfig: VariantStatsConfig,
    page: PageRequest,
  ): Promise<LeaderboardPage<LevelLeaderboardRow>>;
}
