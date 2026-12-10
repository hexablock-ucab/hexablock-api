import {
  DomainError,
  GameId,
  LevelId,
  ProgressMode,
  StatEntriesInput,
  Timestamp,
  VariantStatsConfig,
} from '../../../src/shared/domain';
import {
  ClockSkewTolerance,
  GameResult,
  LevelResult,
  PlayerProgress,
  ProgressSubmissionInput,
  ResultStats,
} from '../../../src/modules/progress/domain';
import { ProgressMother } from './progress.mother';

export class ProgressDomainTestApi {
  private result: unknown;
  private secondaryResult: unknown;
  private thrownError: unknown;

  private capture<T>(action: () => T): T | undefined {
    this.result = undefined;
    this.secondaryResult = undefined;
    this.thrownError = undefined;
    try {
      const value = action();
      this.result = value;
      return value;
    } catch (error: unknown) {
      this.thrownError = error;
      return undefined;
    }
  }

  public whenCreatingResultStats(entries: StatEntriesInput, statsConfig: VariantStatsConfig): void {
    this.capture(() => ResultStats.create(entries, statsConfig));
  }

  public whenRestoringResultStats(entries: StatEntriesInput): void {
    this.capture(() => ResultStats.restore(entries));
  }

  public whenCheckingClockSkew(
    achievedAtIso: string,
    nowIso: string,
    tolerance: ClockSkewTolerance = ClockSkewTolerance.default(),
  ): void {
    this.capture(() =>
      tolerance.accepts(Timestamp.fromIsoString(achievedAtIso), Timestamp.fromIsoString(nowIso)),
    );
  }

  public whenCreatingClockSkewTolerance(seconds: number): void {
    this.capture(() => ClockSkewTolerance.ofSeconds(seconds));
  }

  public whenComparingGameResults(
    candidate: GameResult,
    other: GameResult,
    statsConfig: VariantStatsConfig,
  ): void {
    this.capture(() => candidate.isBetterThan(other, statsConfig));
  }

  public whenComparingLevelResults(
    candidate: LevelResult,
    other: LevelResult,
    statsConfig: VariantStatsConfig,
  ): void {
    this.capture(() => candidate.isBetterThan(other, statsConfig));
  }

  public whenBuildingSubmission(
    overrides: Partial<Omit<ProgressSubmissionInput, 'gameId'>> & {
      gameId: string;
      mode: ProgressMode;
      statsConfig: VariantStatsConfig;
    },
  ): void {
    this.capture(() =>
      PlayerProgress.fromSubmission({
        userId: ProgressMother.userId(),
        gameId: GameId.create(overrides.gameId),
        mode: overrides.mode,
        statsConfig: overrides.statsConfig,
        hasStatsField: overrides.hasStatsField ?? overrides.endlessSubmission !== undefined,
        hasAchievedAtField:
          overrides.hasAchievedAtField ?? overrides.endlessSubmission !== undefined,
        endlessSubmission: overrides.endlessSubmission,
        levelSubmissions: overrides.levelSubmissions,
        levelsOfGame: overrides.levelsOfGame ?? new Set<LevelId>(),
        now: overrides.now ?? Timestamp.fromIsoString(ProgressMother.NOW),
        clockSkewTolerance: overrides.clockSkewTolerance,
      }),
    );
  }

  public whenRestoringProgress(params: {
    gameId: string;
    mode: ProgressMode;
    endlessResult: GameResult | null;
    levelResults: readonly LevelResult[];
  }): void {
    this.capture(() =>
      PlayerProgress.restore({
        userId: ProgressMother.userId(),
        gameId: GameId.create(params.gameId),
        mode: params.mode,
        endlessResult: params.endlessResult,
        levelResults: params.levelResults,
      }),
    );
  }

  public whenMerging(
    left: PlayerProgress,
    right: PlayerProgress,
    statsConfig: VariantStatsConfig,
  ): void {
    this.capture(() => left.mergeWith(right, statsConfig));
  }

  public whenMergingBothOrders(
    left: PlayerProgress,
    right: PlayerProgress,
    statsConfig: VariantStatsConfig,
  ): void {
    this.result = undefined;
    this.secondaryResult = undefined;
    this.thrownError = undefined;
    try {
      this.result = left.mergeWith(right, statsConfig);
      this.secondaryResult = right.mergeWith(left, statsConfig);
    } catch (error: unknown) {
      this.thrownError = error;
    }
  }

  public thenResultStatsEquals(expected: Readonly<Record<string, number>>): void {
    expect(this.thrownError).toBeUndefined();
    const stats = this.result as ResultStats;
    expect(stats.toPlainObject()).toEqual(expected);
    expect(stats.equals(ResultStats.restore(expected))).toBe(true);
  }

  public thenBooleanResultIs(expected: boolean): void {
    expect(this.thrownError).toBeUndefined();
    expect(this.result).toBe(expected);
  }

  public thenProgressIsEmpty(): void {
    expect(this.thrownError).toBeUndefined();
    const progress = this.result as PlayerProgress;
    expect(progress.isEmpty()).toBe(true);
    expect(progress.completedLevelCount()).toBe(0);
  }

  public thenEndlessResultIs(
    expectedStats: Readonly<Record<string, number>>,
    expectedAchievedAtIso: string,
  ): void {
    expect(this.thrownError).toBeUndefined();
    const progress = this.result as PlayerProgress;
    expect(progress.endlessResult?.stats.toPlainObject()).toEqual(expectedStats);
    expect(progress.endlessResult?.achievedAt.toIsoString()).toBe(expectedAchievedAtIso);
  }

  public thenLevelResultIs(
    levelId: string,
    expectedStats: Readonly<Record<string, number>>,
    expectedAchievedAtIso: string,
  ): void {
    expect(this.thrownError).toBeUndefined();
    const progress = this.result as PlayerProgress;
    const id = LevelId.create(levelId);
    expect(progress.hasCompleted(id)).toBe(true);
    const levelResult = progress.bestResultFor(id);
    expect(levelResult?.stats.toPlainObject()).toEqual(expectedStats);
    expect(levelResult?.achievedAt.toIsoString()).toBe(expectedAchievedAtIso);
  }

  public thenCompletedLevelCountIs(expectedCount: number): void {
    expect(this.thrownError).toBeUndefined();
    const progress = this.result as PlayerProgress;
    expect(progress.completedLevelCount()).toBe(expectedCount);
  }

  public thenBothMergeOrdersAreEqual(): void {
    expect(this.thrownError).toBeUndefined();
    const first = this.result as PlayerProgress;
    const second = this.secondaryResult as PlayerProgress;
    expect(first.equals(second)).toBe(true);
  }

  public thenMergedProgressEquals(expected: PlayerProgress): void {
    expect(this.thrownError).toBeUndefined();
    const actual = this.result as PlayerProgress;
    expect(actual.equals(expected)).toBe(true);
  }

  public thenFailedWithDomainError(expectedCode: string, expectedField?: string): void {
    expect(this.thrownError).toBeInstanceOf(DomainError);
    const error = this.thrownError as DomainError;
    expect(error.code()).toBe(expectedCode);
    if (expectedField !== undefined) {
      expect(error.details().some((detail) => detail.field === expectedField)).toBe(true);
    }
  }
}
