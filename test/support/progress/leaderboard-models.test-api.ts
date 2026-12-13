import { PageRequest } from '../../../src/shared/application/page-request';
import { DomainError, Timestamp, UserId } from '../../../src/shared/domain';
import {
  EndlessLeaderboardEntry,
  LevelBasedLeaderboardEntry,
  LevelLeaderboardEntry,
  Rank,
} from '../../../src/modules/progress/application';
import { ResultStats } from '../../../src/modules/progress/domain';

export class LeaderboardModelsTestApi {
  private rankResult: Rank | undefined;
  private endlessEntry: EndlessLeaderboardEntry | undefined;
  private levelEntry: LevelLeaderboardEntry | undefined;
  private levelBasedEntry: LevelBasedLeaderboardEntry | undefined;
  private error: unknown;

  public whenCreatingRank(value: number): this {
    this.reset();
    try {
      this.rankResult = Rank.create(value);
    } catch (err) {
      this.error = err;
    }
    return this;
  }

  public whenComputingRankAt(page: PageRequest, index: number): this {
    this.reset();
    try {
      this.rankResult = Rank.at(page, index);
    } catch (err) {
      this.error = err;
    }
    return this;
  }

  public whenCreatingEndlessEntry(params: {
    rank: number;
    userId: string;
    username: string;
    stats: Readonly<Record<string, number>>;
    achievedAt: string;
  }): this {
    this.reset();
    try {
      this.endlessEntry = EndlessLeaderboardEntry.create({
        rank: Rank.create(params.rank),
        userId: UserId.create(params.userId),
        username: params.username,
        stats: ResultStats.restore(params.stats),
        achievedAt: Timestamp.fromIsoString(params.achievedAt),
      });
    } catch (err) {
      this.error = err;
    }
    return this;
  }

  public whenCreatingLevelEntry(params: {
    rank: number;
    userId: string;
    username: string;
    stats: Readonly<Record<string, number>>;
    achievedAt: string;
  }): this {
    this.reset();
    try {
      this.levelEntry = LevelLeaderboardEntry.create({
        rank: Rank.create(params.rank),
        userId: UserId.create(params.userId),
        username: params.username,
        stats: ResultStats.restore(params.stats),
        achievedAt: Timestamp.fromIsoString(params.achievedAt),
      });
    } catch (err) {
      this.error = err;
    }
    return this;
  }

  public whenCreatingLevelBasedEntry(params: {
    rank: number;
    userId: string;
    username: string;
    levelsCompleted: number;
    stats: Readonly<Record<string, number>>;
    achievedAt: string;
  }): this {
    this.reset();
    try {
      this.levelBasedEntry = LevelBasedLeaderboardEntry.create({
        rank: Rank.create(params.rank),
        userId: UserId.create(params.userId),
        username: params.username,
        levelsCompleted: params.levelsCompleted,
        stats: ResultStats.restore(params.stats),
        achievedAt: Timestamp.fromIsoString(params.achievedAt),
      });
    } catch (err) {
      this.error = err;
    }
    return this;
  }

  public thenRankIs(expected: number): void {
    expect(this.error).toBeUndefined();
    expect(this.rankResult?.value).toBe(expected);
    expect(this.rankResult?.equals(Rank.create(expected))).toBe(true);
    expect(this.rankResult?.equals(Rank.create(expected + 1))).toBe(false);
  }

  public thenEndlessEntryMatches(other: EndlessLeaderboardEntry): void {
    expect(this.error).toBeUndefined();
    expect(this.endlessEntry?.equals(other)).toBe(true);
    expect(this.endlessEntry?.rank.value).toBe(other.rank.value);
    expect(this.endlessEntry?.userId.value).toBe(other.userId.value);
    expect(this.endlessEntry?.username).toBe(other.username);
    expect(this.endlessEntry?.stats.toPlainObject()).toEqual(other.stats.toPlainObject());
    expect(this.endlessEntry?.achievedAt.toIsoString()).toBe(other.achievedAt.toIsoString());
  }

  public thenLevelEntryMatches(other: LevelLeaderboardEntry): void {
    expect(this.error).toBeUndefined();
    expect(this.levelEntry?.equals(other)).toBe(true);
    expect(this.levelEntry?.rank.value).toBe(other.rank.value);
    expect(this.levelEntry?.userId.value).toBe(other.userId.value);
    expect(this.levelEntry?.username).toBe(other.username);
    expect(this.levelEntry?.stats.toPlainObject()).toEqual(other.stats.toPlainObject());
    expect(this.levelEntry?.achievedAt.toIsoString()).toBe(other.achievedAt.toIsoString());
  }

  public thenLevelBasedEntryMatches(other: LevelBasedLeaderboardEntry): void {
    expect(this.error).toBeUndefined();
    expect(this.levelBasedEntry?.equals(other)).toBe(true);
    expect(this.levelBasedEntry?.levelsCompleted).toBe(other.levelsCompleted);
    expect(this.levelBasedEntry?.stats.toPlainObject()).toEqual(other.stats.toPlainObject());
  }

  public thenFailedWithValidationError(expectedField: string): void {
    expect(this.error).toBeInstanceOf(DomainError);
    const domainError = this.error as DomainError;
    expect(domainError.code()).toBe('VALIDATION_ERROR');
    expect(domainError.details().some((detail) => detail.field === expectedField)).toBe(true);
  }

  private reset(): void {
    this.rankResult = undefined;
    this.endlessEntry = undefined;
    this.levelEntry = undefined;
    this.levelBasedEntry = undefined;
    this.error = undefined;
  }
}
