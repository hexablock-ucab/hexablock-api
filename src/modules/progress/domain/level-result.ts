import {
  LevelId,
  StatEntriesInput,
  Timestamp,
  ValidationError,
  VariantStatsConfig,
} from '../../../shared/domain';
import { ResultStats } from './result-stats';

export class LevelResult {
  private readonly id: LevelId;
  private readonly resultStats: ResultStats;
  private readonly resultAchievedAt: Timestamp;

  private constructor(levelId: LevelId, stats: ResultStats, achievedAt: Timestamp) {
    this.id = levelId;
    this.resultStats = stats;
    this.resultAchievedAt = achievedAt;
  }

  public static create(
    levelId: LevelId,
    stats: StatEntriesInput | ResultStats,
    achievedAt: Timestamp,
    statsConfig: VariantStatsConfig,
    fieldPrefix = 'stats',
  ): LevelResult {
    const rawEntries = stats instanceof ResultStats ? stats.entries() : stats;
    const validatedStats = ResultStats.create(rawEntries, statsConfig, fieldPrefix);
    return new LevelResult(levelId, validatedStats, achievedAt);
  }

  public static restore(levelId: LevelId, stats: ResultStats, achievedAt: Timestamp): LevelResult {
    return new LevelResult(levelId, stats, achievedAt);
  }

  public get levelId(): LevelId {
    return this.id;
  }

  public get stats(): ResultStats {
    return this.resultStats;
  }

  public get achievedAt(): Timestamp {
    return this.resultAchievedAt;
  }

  public isBetterThan(other: LevelResult, statsConfig: VariantStatsConfig): boolean {
    if (!this.id.equals(other.id)) {
      throw new ValidationError('Cannot compare results of different levels', [
        {
          field: 'levelId',
          issue: `Expected levelId ${this.id.value} but received ${other.id.value}`,
        },
      ]);
    }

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

  public equals(other: LevelResult): boolean {
    return (
      this.id.equals(other.id) &&
      this.resultStats.equals(other.resultStats) &&
      this.resultAchievedAt.equals(other.resultAchievedAt)
    );
  }
}
