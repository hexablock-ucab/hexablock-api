import { GetGlobalLeaderboardUseCaseTestApi } from '../../support/progress/get-global-leaderboard-use-case.test-api';
import { ProgressMother } from '../../support/progress/progress.mother';

describe('GetGlobalLeaderboardUseCase', () => {
  it('should_return_ranked_endless_leaderboard_page_when_variant_is_endless', async () => {
    const api = new GetGlobalLeaderboardUseCaseTestApi()
      .givenStandardCatalog()
      .givenUsernames({
        [ProgressMother.DEFAULT_USER_ID]: 'Hexa_Master',
        [ProgressMother.OTHER_USER_ID]: 'Puzzle_Pro',
      })
      .givenEndlessRows('hexa-lines', [
        {
          userId: ProgressMother.DEFAULT_USER_ID,
          stats: { score: 12480 },
          achievedAt: '2026-11-26T14:20:00.000Z',
        },
        {
          userId: ProgressMother.OTHER_USER_ID,
          stats: { score: 12480 },
          achievedAt: '2026-11-27T09:10:00.000Z',
        },
      ]);

    await api.whenExecuted({ gameId: 'hexa-lines' });

    api.thenReturnedLeaderboardEquals({
      data: {
        gameId: 'hexa-lines',
        progressMode: 'ENDLESS',
        entries: [
          {
            rank: 1,
            userId: ProgressMother.DEFAULT_USER_ID,
            username: 'Hexa_Master',
            stats: { score: 12480 },
            achievedAt: '2026-11-26T14:20:00.000Z',
          },
          {
            rank: 2,
            userId: ProgressMother.OTHER_USER_ID,
            username: 'Puzzle_Pro',
            stats: { score: 12480 },
            achievedAt: '2026-11-27T09:10:00.000Z',
          },
        ],
      },
      pagination: {
        limit: 50,
        offset: 0,
        total: 2,
      },
    });
  });

  it('should_compute_offset_based_ranks_and_preserve_total_when_paginating_endless_leaderboard', async () => {
    const api = new GetGlobalLeaderboardUseCaseTestApi()
      .givenStandardCatalog()
      .givenUsernames({
        [ProgressMother.DEFAULT_USER_ID]: 'Hexa_Master',
        [ProgressMother.OTHER_USER_ID]: 'Puzzle_Pro',
      })
      .givenEndlessRows('hexa-lines', [
        {
          userId: ProgressMother.DEFAULT_USER_ID,
          stats: { score: 12480 },
          achievedAt: '2026-11-26T14:20:00.000Z',
        },
        {
          userId: ProgressMother.OTHER_USER_ID,
          stats: { score: 9800 },
          achievedAt: '2026-11-27T09:10:00.000Z',
        },
      ]);

    await api.whenExecuted({ gameId: 'hexa-lines', limit: 1, offset: 1 });

    api.thenReturnedLeaderboardEquals({
      data: {
        gameId: 'hexa-lines',
        progressMode: 'ENDLESS',
        entries: [
          {
            rank: 2,
            userId: ProgressMother.OTHER_USER_ID,
            username: 'Puzzle_Pro',
            stats: { score: 9800 },
            achievedAt: '2026-11-27T09:10:00.000Z',
          },
        ],
      },
      pagination: {
        limit: 1,
        offset: 1,
        total: 2,
      },
    });
  });

  it('should_return_empty_entries_and_zero_total_when_endless_leaderboard_has_no_records', async () => {
    const api = new GetGlobalLeaderboardUseCaseTestApi().givenStandardCatalog();

    await api.whenExecuted({ gameId: 'hexa-merge' });

    api.thenReturnedLeaderboardEquals({
      data: {
        gameId: 'hexa-merge',
        progressMode: 'ENDLESS',
        entries: [],
      },
      pagination: {
        limit: 50,
        offset: 0,
        total: 0,
      },
    });
  });

  it('should_return_ranked_level_based_global_leaderboard_with_large_aggregated_stats_when_variant_uses_levels', async () => {
    const api = new GetGlobalLeaderboardUseCaseTestApi()
      .givenStandardCatalog()
      .givenUsernames({
        [ProgressMother.DEFAULT_USER_ID]: 'Hexa_Master',
        [ProgressMother.OTHER_USER_ID]: 'Puzzle_Pro',
      })
      .givenLevelBasedGlobalRows(
        ['hexa-sort-001', 'hexa-sort-002'],
        [
          {
            userId: ProgressMother.DEFAULT_USER_ID,
            levelsCompleted: 2,
            stats: { stars: 6, moves: 18, score: 3_500_000_000 },
            achievedAt: '2026-11-28T16:25:00.000Z',
          },
          {
            userId: ProgressMother.OTHER_USER_ID,
            levelsCompleted: 1,
            stats: { stars: 3, moves: 10 },
            achievedAt: '2026-11-28T15:00:00.000Z',
          },
        ],
      );

    await api.whenExecuted({ gameId: 'hexa-sort', limit: 10, offset: 0 });

    api.thenReturnedLeaderboardEquals({
      data: {
        gameId: 'hexa-sort',
        progressMode: 'LEVELS',
        entries: [
          {
            rank: 1,
            userId: ProgressMother.DEFAULT_USER_ID,
            username: 'Hexa_Master',
            levelsCompleted: 2,
            stats: { moves: 18, score: 3_500_000_000, stars: 6 },
            achievedAt: '2026-11-28T16:25:00.000Z',
          },
          {
            rank: 2,
            userId: ProgressMother.OTHER_USER_ID,
            username: 'Puzzle_Pro',
            levelsCompleted: 1,
            stats: { moves: 10, stars: 3 },
            achievedAt: '2026-11-28T15:00:00.000Z',
          },
        ],
      },
      pagination: {
        limit: 10,
        offset: 0,
        total: 2,
      },
    });
  });

  it('should_return_empty_leaderboard_when_level_based_variant_has_no_registered_levels', async () => {
    const api = new GetGlobalLeaderboardUseCaseTestApi().givenEmptyLevelBasedGame('hexa-new');

    await api.whenExecuted({ gameId: 'hexa-new' });

    api.thenReturnedLeaderboardEquals({
      data: {
        gameId: 'hexa-new',
        progressMode: 'LEVELS',
        entries: [],
      },
      pagination: {
        limit: 50,
        offset: 0,
        total: 0,
      },
    });
  });

  it('should_fail_with_game_not_found_when_global_leaderboard_game_id_is_unknown', async () => {
    const api = new GetGlobalLeaderboardUseCaseTestApi().givenStandardCatalog();

    await api.whenExecuted({ gameId: 'hexa-unknown' });

    api.thenFailedWithCode('GAME_NOT_FOUND', 'gameId');
  });

  it('should_fail_with_validation_error_when_global_leaderboard_pagination_is_invalid', async () => {
    const api = new GetGlobalLeaderboardUseCaseTestApi().givenStandardCatalog();

    await api.whenExecuted({ gameId: 'hexa-lines', limit: 101, offset: 0 });

    api.thenFailedWithCode('VALIDATION_ERROR', 'limit');
  });

  it('should_fail_with_a_domain_error_naming_the_user_when_username_is_missing_for_ranked_user', async () => {
    const api = new GetGlobalLeaderboardUseCaseTestApi()
      .givenStandardCatalog()
      .givenEndlessRows('hexa-lines', [
        {
          userId: ProgressMother.DEFAULT_USER_ID,
          stats: { score: 500 },
          achievedAt: '2026-11-26T14:20:00.000Z',
        },
      ]);

    await api.whenExecuted({ gameId: 'hexa-lines' });

    api.thenFailedWithCode('INTERNAL_ERROR', 'userId');
  });

  it('should_retry_transient_failure_and_log_execution_when_wrapped_with_aop_decorators', async () => {
    const api = new GetGlobalLeaderboardUseCaseTestApi()
      .givenStandardCatalog()
      .givenTransientQueryFailureOnce()
      .givenDecoratedWithAspects();

    await api.whenExecuted({ gameId: 'hexa-lines', limit: 20, offset: 0 });

    api.thenReturnedLeaderboardEquals({
      data: {
        gameId: 'hexa-lines',
        progressMode: 'ENDLESS',
        entries: [],
      },
      pagination: {
        limit: 20,
        offset: 0,
        total: 0,
      },
    });
    api.thenSuccessWasLogged();
  });
});
