import { Timestamp, UserId, ValidationError } from '../../../../shared/domain';
import { ResultStats } from '../../domain';
import { Rank } from './rank';

export interface LeaderboardEntryProps {
  readonly rank: Rank;
  readonly userId: UserId;
  readonly username: string;
  readonly stats: ResultStats;
  readonly achievedAt: Timestamp;
}

export interface LevelBasedLeaderboardEntryProps extends LeaderboardEntryProps {
  readonly levelsCompleted: number;
}

function assertNonEmptyUsername(username: string): string {
  if (typeof username !== 'string' || username.trim().length === 0) {
    throw new ValidationError('Invalid leaderboard entry', [
      { field: 'username', issue: 'Must be a non-empty string' },
    ]);
  }
  return username;
}

export class EndlessLeaderboardEntry {
  private readonly rankValue: Rank;
  private readonly userIdValue: UserId;
  private readonly usernameValue: string;
  private readonly statsValue: ResultStats;
  private readonly achievedAtValue: Timestamp;

  private constructor(props: LeaderboardEntryProps) {
    this.rankValue = props.rank;
    this.userIdValue = props.userId;
    this.usernameValue = props.username;
    this.statsValue = props.stats;
    this.achievedAtValue = props.achievedAt;
  }

  public static create(props: LeaderboardEntryProps): EndlessLeaderboardEntry {
    return new EndlessLeaderboardEntry({
      ...props,
      username: assertNonEmptyUsername(props.username),
    });
  }

  public get rank(): Rank {
    return this.rankValue;
  }

  public get userId(): UserId {
    return this.userIdValue;
  }

  public get username(): string {
    return this.usernameValue;
  }

  public get stats(): ResultStats {
    return this.statsValue;
  }

  public get achievedAt(): Timestamp {
    return this.achievedAtValue;
  }

  public equals(other: EndlessLeaderboardEntry): boolean {
    return (
      this.rankValue.equals(other.rankValue) &&
      this.userIdValue.equals(other.userIdValue) &&
      this.usernameValue === other.usernameValue &&
      this.statsValue.equals(other.statsValue) &&
      this.achievedAtValue.equals(other.achievedAtValue)
    );
  }
}

export class LevelLeaderboardEntry {
  private readonly rankValue: Rank;
  private readonly userIdValue: UserId;
  private readonly usernameValue: string;
  private readonly statsValue: ResultStats;
  private readonly achievedAtValue: Timestamp;

  private constructor(props: LeaderboardEntryProps) {
    this.rankValue = props.rank;
    this.userIdValue = props.userId;
    this.usernameValue = props.username;
    this.statsValue = props.stats;
    this.achievedAtValue = props.achievedAt;
  }

  public static create(props: LeaderboardEntryProps): LevelLeaderboardEntry {
    return new LevelLeaderboardEntry({
      ...props,
      username: assertNonEmptyUsername(props.username),
    });
  }

  public get rank(): Rank {
    return this.rankValue;
  }

  public get userId(): UserId {
    return this.userIdValue;
  }

  public get username(): string {
    return this.usernameValue;
  }

  public get stats(): ResultStats {
    return this.statsValue;
  }

  public get achievedAt(): Timestamp {
    return this.achievedAtValue;
  }

  public equals(other: LevelLeaderboardEntry): boolean {
    return (
      this.rankValue.equals(other.rankValue) &&
      this.userIdValue.equals(other.userIdValue) &&
      this.usernameValue === other.usernameValue &&
      this.statsValue.equals(other.statsValue) &&
      this.achievedAtValue.equals(other.achievedAtValue)
    );
  }
}

export class LevelBasedLeaderboardEntry {
  private readonly rankValue: Rank;
  private readonly userIdValue: UserId;
  private readonly usernameValue: string;
  private readonly levelsCompletedValue: number;
  private readonly statsValue: ResultStats;
  private readonly achievedAtValue: Timestamp;

  private constructor(props: LevelBasedLeaderboardEntryProps) {
    this.rankValue = props.rank;
    this.userIdValue = props.userId;
    this.usernameValue = props.username;
    this.levelsCompletedValue = props.levelsCompleted;
    this.statsValue = props.stats;
    this.achievedAtValue = props.achievedAt;
  }

  public static create(props: LevelBasedLeaderboardEntryProps): LevelBasedLeaderboardEntry {
    if (
      typeof props.levelsCompleted !== 'number' ||
      !Number.isSafeInteger(props.levelsCompleted) ||
      props.levelsCompleted < 1
    ) {
      throw new ValidationError('Invalid leaderboard entry', [
        { field: 'levelsCompleted', issue: 'Must be an integer greater than or equal to 1' },
      ]);
    }

    return new LevelBasedLeaderboardEntry({
      ...props,
      username: assertNonEmptyUsername(props.username),
    });
  }

  public get rank(): Rank {
    return this.rankValue;
  }

  public get userId(): UserId {
    return this.userIdValue;
  }

  public get username(): string {
    return this.usernameValue;
  }

  public get levelsCompleted(): number {
    return this.levelsCompletedValue;
  }

  public get stats(): ResultStats {
    return this.statsValue;
  }

  public get achievedAt(): Timestamp {
    return this.achievedAtValue;
  }

  public equals(other: LevelBasedLeaderboardEntry): boolean {
    return (
      this.rankValue.equals(other.rankValue) &&
      this.userIdValue.equals(other.userIdValue) &&
      this.usernameValue === other.usernameValue &&
      this.levelsCompletedValue === other.levelsCompletedValue &&
      this.statsValue.equals(other.statsValue) &&
      this.achievedAtValue.equals(other.achievedAtValue)
    );
  }
}
