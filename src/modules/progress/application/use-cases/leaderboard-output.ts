import { ProgressModeValue } from '../../../../shared/domain';
import {
  EndlessLeaderboardEntry,
  LevelBasedLeaderboardEntry,
  LevelLeaderboardEntry,
} from '../leaderboards/leaderboard-entries';

export interface LeaderboardPaginationOutput {
  readonly limit: number;
  readonly offset: number;
  readonly total: number;
}

export interface EndlessLeaderboardEntryOutput {
  readonly rank: number;
  readonly userId: string;
  readonly username: string;
  readonly stats: Readonly<Record<string, number>>;
  readonly achievedAt: string;
}

export interface LevelBasedLeaderboardEntryOutput {
  readonly rank: number;
  readonly userId: string;
  readonly username: string;
  readonly levelsCompleted: number;
  readonly stats: Readonly<Record<string, number>>;
  readonly achievedAt: string;
}

export type GlobalLeaderboardEntryOutput =
  EndlessLeaderboardEntryOutput | LevelBasedLeaderboardEntryOutput;

export interface GlobalLeaderboardDataOutput {
  readonly gameId: string;
  readonly progressMode: ProgressModeValue;
  readonly entries: readonly GlobalLeaderboardEntryOutput[];
}

export interface GetGlobalLeaderboardOutput {
  readonly data: GlobalLeaderboardDataOutput;
  readonly pagination: LeaderboardPaginationOutput;
}

export interface LevelLeaderboardEntryOutput {
  readonly rank: number;
  readonly userId: string;
  readonly username: string;
  readonly stats: Readonly<Record<string, number>>;
  readonly achievedAt: string;
}

export interface LevelLeaderboardDataOutput {
  readonly gameId: string;
  readonly levelId: string;
  readonly entries: readonly LevelLeaderboardEntryOutput[];
}

export interface GetLevelLeaderboardOutput {
  readonly data: LevelLeaderboardDataOutput;
  readonly pagination: LeaderboardPaginationOutput;
}

export function toEndlessLeaderboardEntryOutput(
  entry: EndlessLeaderboardEntry,
): EndlessLeaderboardEntryOutput {
  return {
    rank: entry.rank.value,
    userId: entry.userId.value,
    username: entry.username,
    stats: entry.stats.toPlainObject(),
    achievedAt: entry.achievedAt.toIsoString(),
  };
}

export function toLevelBasedLeaderboardEntryOutput(
  entry: LevelBasedLeaderboardEntry,
): LevelBasedLeaderboardEntryOutput {
  return {
    rank: entry.rank.value,
    userId: entry.userId.value,
    username: entry.username,
    levelsCompleted: entry.levelsCompleted,
    stats: entry.stats.toPlainObject(),
    achievedAt: entry.achievedAt.toIsoString(),
  };
}

export function toLevelLeaderboardEntryOutput(
  entry: LevelLeaderboardEntry,
): LevelLeaderboardEntryOutput {
  return {
    rank: entry.rank.value,
    userId: entry.userId.value,
    username: entry.username,
    stats: entry.stats.toPlainObject(),
    achievedAt: entry.achievedAt.toIsoString(),
  };
}
