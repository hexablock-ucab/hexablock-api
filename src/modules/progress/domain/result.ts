import { Timestamp, VariantStatsConfig } from '../../../shared/domain';
import { ResultStats } from './result-stats';

/**
 * A recorded result: its statistics and when they were achieved. GameResult
 * (endless) and LevelResult (one level) share the one order that decides
 * which of two results is better.
 */
export abstract class Result {
  private readonly resultStats: ResultStats;
  private readonly resultAchievedAt: Timestamp;

  protected constructor(stats: ResultStats, achievedAt: Timestamp) {
    this.resultStats = stats;
    this.resultAchievedAt = achievedAt;
  }

  public get stats(): ResultStats {
    return this.resultStats;
  }

  public get achievedAt(): Timestamp {
    return this.resultAchievedAt;
  }

  /** The variant's ranking order, then a canonical tie-break, so merges are commutative. */
  protected outranks(other: Result, statsConfig: VariantStatsConfig): boolean {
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

  protected sameRecordAs(other: Result): boolean {
    return (
      this.resultStats.equals(other.resultStats) &&
      this.resultAchievedAt.equals(other.resultAchievedAt)
    );
  }
}
