import {
  ComparableStatResult,
  DomainError,
  GameId,
  LevelId,
  ProgressMode,
  StatEntriesInput,
  Timestamp,
  VariantStatsConfig,
} from '../../src/shared/domain';

export class SharedValueObjectsTestApi {
  private result: unknown;
  private thrownError: unknown;
  private config: VariantStatsConfig | undefined;

  public static create(): SharedValueObjectsTestApi {
    return new SharedValueObjectsTestApi();
  }

  public givenStatsConfig(raw: unknown): this {
    this.config = VariantStatsConfig.create(raw);
    return this;
  }

  public whenCreatingGameId(value: string): void {
    this.capture(() => GameId.create(value));
  }

  public whenRestoringGameId(value: string): void {
    this.capture(() => GameId.restore(value));
  }

  public whenCreatingLevelId(value: string): void {
    this.capture(() => LevelId.create(value));
  }

  public whenRestoringLevelId(value: string): void {
    this.capture(() => LevelId.restore(value));
  }

  public whenCreatingProgressMode(value: string): void {
    this.capture(() => ProgressMode.create(value));
  }

  public whenRestoringProgressMode(value: string): void {
    this.capture(() => ProgressMode.restore(value));
  }

  public whenCreatingTimestampFromIso(value: string): void {
    this.capture(() => Timestamp.fromIsoString(value));
  }

  public whenCreatingTimestampFromDate(date: Date): void {
    this.capture(() => Timestamp.fromDate(date));
  }

  public whenCreatingTimestampFromEpoch(epochMs: number): void {
    this.capture(() => Timestamp.fromEpochMs(epochMs));
  }

  public whenRestoringTimestamp(value: Date | string): void {
    this.capture(() => Timestamp.restore(value));
  }

  public whenAdvancingTimestamp(iso: string, seconds: number): void {
    this.capture(() => Timestamp.fromIsoString(iso).plusSeconds(seconds));
  }

  public whenCreatingStatsConfig(raw: unknown): void {
    this.capture(() => VariantStatsConfig.create(raw));
  }

  public whenValidatingStats(entries: StatEntriesInput): void {
    this.capture(() => {
      if (!this.config) {
        throw new Error('Stats config must be configured first');
      }
      this.config.validateStats(entries);
      return 'valid';
    });
  }

  public whenComparingResults(
    a: ComparableStatResult,
    b: ComparableStatResult,
    includeMergeTieBreakers = false,
  ): void {
    this.capture(() => {
      if (!this.config) {
        throw new Error('Stats config must be configured first');
      }
      return this.config.compare(a, b, includeMergeTieBreakers);
    });
  }

  public thenSucceeded(): void {
    expect(this.thrownError).toBeUndefined();
    expect(this.result).toBeDefined();
  }

  public thenGameIdEquals(expected: string): void {
    expect(this.thrownError).toBeUndefined();
    const id = this.result as GameId;
    expect(id.value).toBe(expected);
    expect(id.toString()).toBe(expected);
    expect(id.equals(GameId.create(expected))).toBe(true);
    expect(id.equals(GameId.create('other-variant'))).toBe(false);
  }

  public thenLevelIdEquals(expected: string): void {
    expect(this.thrownError).toBeUndefined();
    const id = this.result as LevelId;
    expect(id.value).toBe(expected);
    expect(id.toString()).toBe(expected);
    expect(id.equals(LevelId.create(expected))).toBe(true);
    expect(id.equals(LevelId.create('other-game-999'))).toBe(false);
  }

  public thenProgressModeIs(expected: 'ENDLESS' | 'LEVELS', expectedLevelBased: boolean): void {
    expect(this.thrownError).toBeUndefined();
    const mode = this.result as ProgressMode;
    expect(mode.value).toBe(expected);
    expect(mode.toString()).toBe(expected);
    expect(mode.isLevelBased()).toBe(expectedLevelBased);
    expect(mode.isEndless()).toBe(!expectedLevelBased);
    expect(mode.equals(ProgressMode.create(expected))).toBe(true);
  }

  public thenTimestampIsoIs(expectedIso: string): void {
    expect(this.thrownError).toBeUndefined();
    const ts = this.result as Timestamp;
    expect(ts.toIsoString()).toBe(expectedIso);
    expect(ts.toString()).toBe(expectedIso);
    expect(ts.toDate().toISOString()).toBe(expectedIso);
    expect(ts.equals(Timestamp.fromIsoString(expectedIso))).toBe(true);
  }

  public thenTimestampOrdersCorrectly(earlierIso: string, laterIso: string): void {
    const earlier = Timestamp.fromIsoString(earlierIso);
    const later = Timestamp.fromIsoString(laterIso);
    expect(earlier.isBefore(later)).toBe(true);
    expect(later.isAfter(earlier)).toBe(true);
    expect(earlier.isAfter(later)).toBe(false);
    expect(later.isBefore(earlier)).toBe(false);
    expect(earlier.milliseconds).toBeLessThan(later.milliseconds);
  }

  public thenStatsConfigMatches(raw: unknown): void {
    expect(this.thrownError).toBeUndefined();
    const config = this.result as VariantStatsConfig;
    const restored = VariantStatsConfig.restore(raw);
    expect(config.equals(restored)).toBe(true);
    expect(config.allowedStats.size).toBeGreaterThan(0);
    expect(config.rankingOrder.length).toBeGreaterThan(0);
  }

  public thenFirstResultRankedAhead(): void {
    expect(this.thrownError).toBeUndefined();
    expect(this.result as number).toBeLessThan(0);
  }

  public thenSecondResultRankedAhead(): void {
    expect(this.thrownError).toBeUndefined();
    expect(this.result as number).toBeGreaterThan(0);
  }

  public thenResultsTied(): void {
    expect(this.thrownError).toBeUndefined();
    expect(this.result).toBe(0);
  }

  public thenFailedWithValidationError(expectedField?: string): void {
    expect(this.thrownError).toBeInstanceOf(DomainError);
    const error = this.thrownError as DomainError;
    expect(error.code()).toBe('VALIDATION_ERROR');
    if (expectedField !== undefined) {
      expect(error.details().some((detail) => detail.field === expectedField)).toBe(true);
    }
  }

  private capture(action: () => unknown): void {
    this.result = undefined;
    this.thrownError = undefined;
    try {
      this.result = action();
    } catch (error: unknown) {
      this.thrownError = error;
    }
  }
}
