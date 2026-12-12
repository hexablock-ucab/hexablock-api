import { StatEntriesInput, Timestamp, VariantStatsConfig } from '../../../shared/domain';
import { Result } from './result';
import { ResultStats } from './result-stats';

export class GameResult extends Result {
  private constructor(stats: ResultStats, achievedAt: Timestamp) {
    super(stats, achievedAt);
  }

  public static create(
    stats: StatEntriesInput | ResultStats,
    achievedAt: Timestamp,
    statsConfig: VariantStatsConfig,
    fieldPrefix = 'stats',
  ): GameResult {
    const rawEntries = stats instanceof ResultStats ? stats.entries() : stats;
    const validatedStats = ResultStats.create(rawEntries, statsConfig, fieldPrefix);
    return new GameResult(validatedStats, achievedAt);
  }

  public static restore(stats: ResultStats, achievedAt: Timestamp): GameResult {
    return new GameResult(stats, achievedAt);
  }

  public isBetterThan(other: GameResult, statsConfig: VariantStatsConfig): boolean {
    return this.outranks(other, statsConfig);
  }

  public equals(other: GameResult): boolean {
    return this.sameRecordAs(other);
  }
}
