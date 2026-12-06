import { StatEntriesInput, Timestamp, VariantStatsConfig } from '../../../shared/domain';
import { ResultStats } from './result-stats';

export class GameResult {
  private readonly resultStats: ResultStats;
  private readonly resultAchievedAt: Timestamp;

  private constructor(stats: ResultStats, achievedAt: Timestamp) {
    this.resultStats = stats;
    this.resultAchievedAt = achievedAt;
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

  public get stats(): ResultStats {
    return this.resultStats;
  }

  public get achievedAt(): Timestamp {
    return this.resultAchievedAt;
  }

  public isBetterThan(other: GameResult, statsConfig: VariantStatsConfig): boolean {
    const delta = statsConfig.compare(
      { stats: this.resultStats.entries(), achievedAt: this.resultAchievedAt },
      { stats: other.resultStats.entries(), achievedAt: other.resultAchievedAt },
      true,
    );

    if (delta !== 0) {
      return delta < 0;
    }

    // Deterministic canonical tie-break guarantees strict commutativity even if a variant
    // declares an optional stat omitted from both rankingOrder and mergeTieBreakers.
    return (
      JSON.stringify(this.resultStats.toPlainObject()) >
      JSON.stringify(other.resultStats.toPlainObject())
    );
  }

  public equals(other: GameResult): boolean {
    return (
      this.resultStats.equals(other.resultStats) &&
      this.resultAchievedAt.equals(other.resultAchievedAt)
    );
  }
}
