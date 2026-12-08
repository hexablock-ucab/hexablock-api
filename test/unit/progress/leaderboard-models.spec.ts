import { PageRequest } from '../../../src/shared/application/page-request';
import { Timestamp, UserId } from '../../../src/shared/domain';
import {
  EndlessLeaderboardEntry,
  LevelBasedLeaderboardEntry,
  LevelLeaderboardEntry,
  Rank,
} from '../../../src/modules/progress/application';
import { ResultStats } from '../../../src/modules/progress/domain';
import { LeaderboardModelsTestApi } from '../../support/progress/leaderboard-models.test-api';
import { ProgressMother } from '../../support/progress/progress.mother';

describe('Leaderboard application models', () => {
  it('should_compute_one_based_rank_from_page_offset_and_index_when_valid', () => {
    const api = new LeaderboardModelsTestApi();
    const page = PageRequest.create({ limit: 10, offset: 20 });

    api.whenComputingRankAt(page, 3);

    api.thenRankIs(24);
  });

  it('should_reject_rank_below_one_when_creating_rank', () => {
    const api = new LeaderboardModelsTestApi();

    api.whenCreatingRank(0);

    api.thenFailedWithValidationError('rank');
  });

  it('should_reject_negative_index_when_computing_rank_at_page', () => {
    const api = new LeaderboardModelsTestApi();
    const page = PageRequest.default();

    api.whenComputingRankAt(page, -1);

    api.thenFailedWithValidationError('index');
  });

  it('should_create_and_compare_endless_leaderboard_entry_when_fields_are_valid', () => {
    const api = new LeaderboardModelsTestApi();
    const expected = EndlessLeaderboardEntry.create({
      rank: Rank.create(1),
      userId: UserId.create(ProgressMother.DEFAULT_USER_ID),
      username: 'Hexa_Master',
      stats: ResultStats.restore({ score: 12480 }),
      achievedAt: Timestamp.fromIsoString('2026-11-26T14:20:00.000Z'),
    });

    api.whenCreatingEndlessEntry({
      rank: 1,
      userId: ProgressMother.DEFAULT_USER_ID,
      username: 'Hexa_Master',
      stats: { score: 12480 },
      achievedAt: '2026-11-26T14:20:00.000Z',
    });

    api.thenEndlessEntryMatches(expected);
  });

  it('should_create_and_compare_level_leaderboard_entry_when_fields_are_valid', () => {
    const api = new LeaderboardModelsTestApi();
    const expected = LevelLeaderboardEntry.create({
      rank: Rank.create(2),
      userId: UserId.create(ProgressMother.OTHER_USER_ID),
      username: 'Puzzle_Pro',
      stats: ResultStats.restore({ stars: 3, moves: 4, seconds: 18 }),
      achievedAt: Timestamp.fromIsoString('2026-11-28T10:00:00.000Z'),
    });

    api.whenCreatingLevelEntry({
      rank: 2,
      userId: ProgressMother.OTHER_USER_ID,
      username: 'Puzzle_Pro',
      stats: { stars: 3, moves: 4, seconds: 18 },
      achievedAt: '2026-11-28T10:00:00.000Z',
    });

    api.thenLevelEntryMatches(expected);
  });

  it('should_accept_aggregated_stats_above_int32_max_when_creating_level_based_entry', () => {
    const api = new LeaderboardModelsTestApi();
    const expected = LevelBasedLeaderboardEntry.create({
      rank: Rank.create(1),
      userId: UserId.create(ProgressMother.DEFAULT_USER_ID),
      username: 'Hexa_Master',
      levelsCompleted: 10,
      stats: ResultStats.restore({ stars: 30, moves: 120, score: 4_294_967_294 }),
      achievedAt: Timestamp.fromIsoString('2026-11-28T16:25:00.000Z'),
    });

    api.whenCreatingLevelBasedEntry({
      rank: 1,
      userId: ProgressMother.DEFAULT_USER_ID,
      username: 'Hexa_Master',
      levelsCompleted: 10,
      stats: { stars: 30, moves: 120, score: 4_294_967_294 },
      achievedAt: '2026-11-28T16:25:00.000Z',
    });

    api.thenLevelBasedEntryMatches(expected);
  });

  it('should_reject_zero_levels_completed_when_creating_level_based_entry', () => {
    const api = new LeaderboardModelsTestApi();

    api.whenCreatingLevelBasedEntry({
      rank: 1,
      userId: ProgressMother.DEFAULT_USER_ID,
      username: 'Hexa_Master',
      levelsCompleted: 0,
      stats: { stars: 3, moves: 4, seconds: 22 },
      achievedAt: '2026-11-28T16:10:00.000Z',
    });

    api.thenFailedWithValidationError('levelsCompleted');
  });

  it('should_reject_blank_username_when_creating_leaderboard_entry', () => {
    const api = new LeaderboardModelsTestApi();

    api.whenCreatingEndlessEntry({
      rank: 1,
      userId: ProgressMother.DEFAULT_USER_ID,
      username: '   ',
      stats: { score: 500 },
      achievedAt: '2026-11-28T16:10:00.000Z',
    });

    api.thenFailedWithValidationError('username');
  });
});
