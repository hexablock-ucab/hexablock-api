import { GetLevelLeaderboardUseCaseTestApi } from '../../support/progress/get-level-leaderboard-use-case.test-api';
import { ProgressMother } from '../../support/progress/progress.mother';

describe('GetLevelLeaderboardUseCase', () => {
  it('should_return_ranked_level_leaderboard_entries_when_level_belongs_to_variant', async () => {
    const api = new GetLevelLeaderboardUseCaseTestApi()
      .givenStandardCatalog()
      .givenUsernames({
        [ProgressMother.OTHER_USER_ID]: 'Puzzle_Pro',
        [ProgressMother.DEFAULT_USER_ID]: 'Hexa_Master',
      })
      .givenLevelRows('hexa-fit-001', [
        {
          userId: ProgressMother.OTHER_USER_ID,
          stats: { stars: 3, moves: 4, seconds: 18 },
          achievedAt: '2026-11-28T10:00:00.000Z',
        },
        {
          userId: ProgressMother.DEFAULT_USER_ID,
          stats: { stars: 3, moves: 4, seconds: 22 },
          achievedAt: '2026-11-28T16:10:00.000Z',
        },
      ]);

    await api.whenExecuted({ gameId: 'hexa-fit', levelId: 'hexa-fit-001' });

    api.thenReturnedLeaderboardEquals({
      data: {
        gameId: 'hexa-fit',
        levelId: 'hexa-fit-001',
        entries: [
          {
            rank: 1,
            userId: ProgressMother.OTHER_USER_ID,
            username: 'Puzzle_Pro',
            stats: { moves: 4, seconds: 18, stars: 3 },
            achievedAt: '2026-11-28T10:00:00.000Z',
          },
          {
            rank: 2,
            userId: ProgressMother.DEFAULT_USER_ID,
            username: 'Hexa_Master',
            stats: { moves: 4, seconds: 22, stars: 3 },
            achievedAt: '2026-11-28T16:10:00.000Z',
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

  it('should_compute_offset_based_ranks_when_paginating_level_leaderboard', async () => {
    const api = new GetLevelLeaderboardUseCaseTestApi()
      .givenStandardCatalog()
      .givenUsernames({
        [ProgressMother.OTHER_USER_ID]: 'Puzzle_Pro',
        [ProgressMother.DEFAULT_USER_ID]: 'Hexa_Master',
      })
      .givenLevelRows('hexa-sort-001', [
        {
          userId: ProgressMother.OTHER_USER_ID,
          stats: { stars: 3, moves: 8, score: 200 },
          achievedAt: '2026-11-28T10:00:00.000Z',
        },
        {
          userId: ProgressMother.DEFAULT_USER_ID,
          stats: { stars: 2, moves: 14 },
          achievedAt: '2026-11-28T16:10:00.000Z',
        },
      ]);

    await api.whenExecuted({
      gameId: 'hexa-sort',
      levelId: 'hexa-sort-001',
      limit: 1,
      offset: 1,
    });

    api.thenReturnedLeaderboardEquals({
      data: {
        gameId: 'hexa-sort',
        levelId: 'hexa-sort-001',
        entries: [
          {
            rank: 2,
            userId: ProgressMother.DEFAULT_USER_ID,
            username: 'Hexa_Master',
            stats: { moves: 14, stars: 2 },
            achievedAt: '2026-11-28T16:10:00.000Z',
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

  it('should_return_empty_entries_when_no_players_completed_the_level', async () => {
    const api = new GetLevelLeaderboardUseCaseTestApi().givenStandardCatalog();

    await api.whenExecuted({ gameId: 'hexa-fit', levelId: 'hexa-fit-002' });

    api.thenReturnedLeaderboardEquals({
      data: {
        gameId: 'hexa-fit',
        levelId: 'hexa-fit-002',
        entries: [],
      },
      pagination: {
        limit: 50,
        offset: 0,
        total: 0,
      },
    });
  });

  it('should_fail_with_game_has_no_levels_when_requesting_level_leaderboard_for_endless_variant', async () => {
    const api = new GetLevelLeaderboardUseCaseTestApi().givenStandardCatalog();

    await api.whenExecuted({ gameId: 'hexa-lines', levelId: 'hexa-fit-001' });

    api.thenFailedWithCode('GAME_HAS_NO_LEVELS', 'gameId');
  });

  it('should_fail_with_game_not_found_when_level_leaderboard_game_id_is_unknown', async () => {
    const api = new GetLevelLeaderboardUseCaseTestApi().givenStandardCatalog();

    await api.whenExecuted({ gameId: 'hexa-unknown', levelId: 'hexa-fit-001' });

    api.thenFailedWithCode('GAME_NOT_FOUND', 'gameId');
  });

  it('should_fail_with_level_not_found_when_level_does_not_exist_in_any_variant', async () => {
    const api = new GetLevelLeaderboardUseCaseTestApi().givenStandardCatalog();

    await api.whenExecuted({ gameId: 'hexa-fit', levelId: 'hexa-fit-999' });

    api.thenFailedWithCode('LEVEL_NOT_FOUND', 'levelId');
  });

  it('should_fail_with_validation_error_when_level_belongs_to_another_variant', async () => {
    const api = new GetLevelLeaderboardUseCaseTestApi().givenStandardCatalog();

    await api.whenExecuted({ gameId: 'hexa-fit', levelId: 'hexa-sort-001' });

    api.thenFailedWithCode('VALIDATION_ERROR', 'levelId');
  });

  it('should_fail_with_validation_error_when_level_leaderboard_pagination_is_invalid', async () => {
    const api = new GetLevelLeaderboardUseCaseTestApi().givenStandardCatalog();

    await api.whenExecuted({
      gameId: 'hexa-fit',
      levelId: 'hexa-fit-001',
      limit: 10,
      offset: -1,
    });

    api.thenFailedWithCode('VALIDATION_ERROR', 'offset');
  });

  it('should_fail_with_a_domain_error_naming_the_user_when_username_is_missing_for_ranked_level_player', async () => {
    const api = new GetLevelLeaderboardUseCaseTestApi()
      .givenStandardCatalog()
      .givenLevelRows('hexa-fit-001', [
        {
          userId: ProgressMother.DEFAULT_USER_ID,
          stats: { stars: 3, moves: 4, seconds: 18 },
          achievedAt: '2026-11-28T10:00:00.000Z',
        },
      ]);

    await api.whenExecuted({ gameId: 'hexa-fit', levelId: 'hexa-fit-001' });

    api.thenFailedWithCode('INTERNAL_ERROR', 'userId');
  });

  it('should_log_execution_without_requiring_authentication_when_wrapped_with_aop_decorators', async () => {
    const api = new GetLevelLeaderboardUseCaseTestApi()
      .givenStandardCatalog()
      .givenDecoratedWithAspects();

    await api.whenExecuted({ gameId: 'hexa-fit', levelId: 'hexa-fit-001' });

    api.thenReturnedLeaderboardEquals({
      data: {
        gameId: 'hexa-fit',
        levelId: 'hexa-fit-001',
        entries: [],
      },
      pagination: {
        limit: 50,
        offset: 0,
        total: 0,
      },
    });
    api.thenSuccessWasLogged();
  });
});
