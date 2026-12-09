import {
  LevelId,
  StatEntriesInput,
  Timestamp,
  ValidationError,
  VariantStatsConfig,
} from '../../../shared/domain';
import { Result } from './result';
import { ResultStats } from './result-stats';

export class LevelResult extends Result {
  private readonly id: LevelId;

  private constructor(levelId: LevelId, stats: ResultStats, achievedAt: Timestamp) {
    super(stats, achievedAt);
    this.id = levelId;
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

  public isBetterThan(other: LevelResult, statsConfig: VariantStatsConfig): boolean {
    if (!this.id.equals(other.id)) {
      throw new ValidationError('Cannot compare results of different levels', [
        {
          field: 'levelId',
          issue: `Expected levelId ${this.id.value} but received ${other.id.value}`,
        },
      ]);
    }
    return this.outranks(other, statsConfig);
  }

  public equals(other: LevelResult): boolean {
    return this.id.equals(other.id) && this.sameRecordAs(other);
  }
}
