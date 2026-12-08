import { PGliteTestDatabase } from '../support/pglite-database';
import { LeaderboardsEndpointTestApi } from '../support/progress/leaderboards-endpoint.test-api';
import { ProgressMother } from '../support/progress/progress.mother';

describe('Leaderboards endpoints (PGlite + HTTP)', () => {
  let database: PGliteTestDatabase;
  let api: LeaderboardsEndpointTestApi;

  beforeAll(async () => {
    database = await PGliteTestDatabase.start();
    api = await LeaderboardsEndpointTestApi.start(database);
  }, 60_000);

  afterAll(async () => {
    await api?.close();
    await database?.stop();
  }, 30_000);

  it('should_rank_hexa_lines_global_leaderboard_by_score_timestamp_and_user_id_when_publicly_queried', async () => {
    await api.givenSeededCatalogAndPlayers();
    await api.givenSyncedEndlessProgress({
      player: LeaderboardsEndpointTestApi.PLAYER_3,
      gameId: 'hexa-lines',
      score: 12480,
      achievedAt: '2026-11-26T14:20:00.000Z',
    });
    await api.givenSyncedEndlessProgress({
      player: LeaderboardsEndpointTestApi.PLAYER_1,
      gameId: 'hexa-lines',
      score: 12480,
      achievedAt: '2026-11-26T14:20:00.000Z',
    });
    await api.givenSyncedEndlessProgress({
      player: LeaderboardsEndpointTestApi.PLAYER_2,
      gameId: 'hexa-lines',
      score: 12480,
      achievedAt: '2026-11-27T09:10:00.000Z',
    });
    await api.givenSyncedEndlessProgress({
      player: LeaderboardsEndpointTestApi.PLAYER_4,
      gameId: 'hexa-lines',
      score: 15000,
      achievedAt: '2026-11-28T10:00:00.000Z',
    });
    await api.givenSyncedEndlessProgress({
      player: LeaderboardsEndpointTestApi.PLAYER_5,
      gameId: 'hexa-merge',
      score: 99999,
      achievedAt: '2026-11-25T08:00:00.000Z',
    });

    await api.whenGetGlobalLeaderboard('hexa-lines');

    api.thenPaginatedEnvelopeEquals(
      200,
      {
        gameId: 'hexa-lines',
        progressMode: 'ENDLESS',
        entries: [
          {
            rank: 1,
            userId: LeaderboardsEndpointTestApi.PLAYER_4.userId,
            username: 'Delta_Four',
            stats: { score: 15000 },
            achievedAt: '2026-11-28T10:00:00.000Z',
          },
          {
            rank: 2,
            userId: LeaderboardsEndpointTestApi.PLAYER_1.userId,
            username: 'Alpha_One',
            stats: { score: 12480 },
            achievedAt: '2026-11-26T14:20:00.000Z',
          },
          {
            rank: 3,
            userId: LeaderboardsEndpointTestApi.PLAYER_3.userId,
            username: 'Gamma_Three',
            stats: { score: 12480 },
            achievedAt: '2026-11-26T14:20:00.000Z',
          },
          {
            rank: 4,
            userId: LeaderboardsEndpointTestApi.PLAYER_2.userId,
            username: 'Beta_Two',
            stats: { score: 12480 },
            achievedAt: '2026-11-27T09:10:00.000Z',
          },
        ],
      },
      { limit: 50, offset: 0, total: 4 },
    );
    api.thenEndlessSqlOrderMatchesDomainOrder(ProgressMother.endlessStatsConfig());
  });

  it('should_isolate_hexa_merge_and_paginate_without_overlap_when_limit_and_offset_are_provided', async () => {
    await api.givenSeededCatalogAndPlayers();
    await api.givenSyncedEndlessProgress({
      player: LeaderboardsEndpointTestApi.PLAYER_1,
      gameId: 'hexa-lines',
      score: 50000,
      achievedAt: '2026-11-26T10:00:00.000Z',
    });
    await api.givenSyncedEndlessProgress({
      player: LeaderboardsEndpointTestApi.PLAYER_2,
      gameId: 'hexa-merge',
      score: 4096,
      achievedAt: '2026-11-26T10:00:00.000Z',
    });
    await api.givenSyncedEndlessProgress({
      player: LeaderboardsEndpointTestApi.PLAYER_3,
      gameId: 'hexa-merge',
      score: 2048,
      achievedAt: '2026-11-26T11:00:00.000Z',
    });
    await api.givenSyncedEndlessProgress({
      player: LeaderboardsEndpointTestApi.PLAYER_4,
      gameId: 'hexa-merge',
      score: 1024,
      achievedAt: '2026-11-26T12:00:00.000Z',
    });

    await api.whenGetGlobalLeaderboard('hexa-merge', 'limit=2&offset=0');

    api.thenPaginatedEnvelopeEquals(
      200,
      {
        gameId: 'hexa-merge',
        progressMode: 'ENDLESS',
        entries: [
          {
            rank: 1,
            userId: LeaderboardsEndpointTestApi.PLAYER_2.userId,
            username: 'Beta_Two',
            stats: { score: 4096 },
            achievedAt: '2026-11-26T10:00:00.000Z',
          },
          {
            rank: 2,
            userId: LeaderboardsEndpointTestApi.PLAYER_3.userId,
            username: 'Gamma_Three',
            stats: { score: 2048 },
            achievedAt: '2026-11-26T11:00:00.000Z',
          },
        ],
      },
      { limit: 2, offset: 0, total: 3 },
    );

    await api.whenGetGlobalLeaderboard('hexa-merge', 'limit=2&offset=2');

    api.thenPaginatedEnvelopeEquals(
      200,
      {
        gameId: 'hexa-merge',
        progressMode: 'ENDLESS',
        entries: [
          {
            rank: 3,
            userId: LeaderboardsEndpointTestApi.PLAYER_4.userId,
            username: 'Delta_Four',
            stats: { score: 1024 },
            achievedAt: '2026-11-26T12:00:00.000Z',
          },
        ],
      },
      { limit: 2, offset: 2, total: 3 },
    );

    await api.whenGetGlobalLeaderboard('hexa-merge', 'limit=2&offset=10');

    api.thenPaginatedEnvelopeEquals(
      200,
      {
        gameId: 'hexa-merge',
        progressMode: 'ENDLESS',
        entries: [],
      },
      { limit: 2, offset: 10, total: 3 },
    );
  });

  it('should_rank_hexa_fit_global_leaderboard_by_rank3_aggregates_when_multiple_players_complete_levels', async () => {
    await api.givenSeededCatalogAndPlayers();
    // Player 1: 2 levels, stars=4, moves=10, seconds=50, max achievedAt=12:00
    await api.givenSyncedLevelProgress({
      player: LeaderboardsEndpointTestApi.PLAYER_1,
      gameId: 'hexa-fit',
      levels: [
        {
          levelId: 'hexa-fit-001',
          stats: { stars: 2, moves: 5, seconds: 25 },
          achievedAt: '2026-11-28T11:00:00.000Z',
        },
        {
          levelId: 'hexa-fit-002',
          stats: { stars: 2, moves: 5, seconds: 25 },
          achievedAt: '2026-11-28T12:00:00.000Z',
        },
      ],
    });
    // Player 2: 2 levels, stars=4, moves=10, seconds=40 (fewer seconds -> beats Player 1)
    await api.givenSyncedLevelProgress({
      player: LeaderboardsEndpointTestApi.PLAYER_2,
      gameId: 'hexa-fit',
      levels: [
        {
          levelId: 'hexa-fit-001',
          stats: { stars: 3, moves: 4, seconds: 15 },
          achievedAt: '2026-11-28T13:00:00.000Z',
        },
        {
          levelId: 'hexa-fit-002',
          stats: { stars: 1, moves: 6, seconds: 25 },
          achievedAt: '2026-11-28T14:00:00.000Z',
        },
      ],
    });
    // Player 3: 1 level, stars=3, moves=3, seconds=10 (fewer stars than 4 -> ranks below)
    await api.givenSyncedLevelProgress({
      player: LeaderboardsEndpointTestApi.PLAYER_3,
      gameId: 'hexa-fit',
      levels: [
        {
          levelId: 'hexa-fit-001',
          stats: { stars: 3, moves: 3, seconds: 10 },
          achievedAt: '2026-11-28T09:00:00.000Z',
        },
      ],
    });
    // Player 4: 2 levels, stars=3, moves=20, seconds=90 (same stars as Player 3, more levelsCompleted -> beats Player 3)
    await api.givenSyncedLevelProgress({
      player: LeaderboardsEndpointTestApi.PLAYER_4,
      gameId: 'hexa-fit',
      levels: [
        {
          levelId: 'hexa-fit-001',
          stats: { stars: 2, moves: 10, seconds: 45 },
          achievedAt: '2026-11-28T15:00:00.000Z',
        },
        {
          levelId: 'hexa-fit-002',
          stats: { stars: 1, moves: 10, seconds: 45 },
          achievedAt: '2026-11-28T16:00:00.000Z',
        },
      ],
    });
    // Unrelated hexa-sort progress must not affect hexa-fit global totals.
    await api.givenSyncedLevelProgress({
      player: LeaderboardsEndpointTestApi.PLAYER_3,
      gameId: 'hexa-sort',
      levels: [
        {
          levelId: 'hexa-sort-001',
          stats: { stars: 3, moves: 8, score: 500 },
          achievedAt: '2026-11-28T09:00:00.000Z',
        },
      ],
    });

    await api.whenGetGlobalLeaderboard('hexa-fit');

    api.thenPaginatedEnvelopeEquals(
      200,
      {
        gameId: 'hexa-fit',
        progressMode: 'LEVELS',
        entries: [
          {
            rank: 1,
            userId: LeaderboardsEndpointTestApi.PLAYER_2.userId,
            username: 'Beta_Two',
            levelsCompleted: 2,
            stats: { moves: 10, seconds: 40, stars: 4 },
            achievedAt: '2026-11-28T14:00:00.000Z',
          },
          {
            rank: 2,
            userId: LeaderboardsEndpointTestApi.PLAYER_1.userId,
            username: 'Alpha_One',
            levelsCompleted: 2,
            stats: { moves: 10, seconds: 50, stars: 4 },
            achievedAt: '2026-11-28T12:00:00.000Z',
          },
          {
            rank: 3,
            userId: LeaderboardsEndpointTestApi.PLAYER_4.userId,
            username: 'Delta_Four',
            levelsCompleted: 2,
            stats: { moves: 20, seconds: 90, stars: 3 },
            achievedAt: '2026-11-28T16:00:00.000Z',
          },
          {
            rank: 4,
            userId: LeaderboardsEndpointTestApi.PLAYER_3.userId,
            username: 'Gamma_Three',
            levelsCompleted: 1,
            stats: { moves: 3, seconds: 10, stars: 3 },
            achievedAt: '2026-11-28T09:00:00.000Z',
          },
        ],
      },
      { limit: 50, offset: 0, total: 4 },
    );
  });

  it('should_sum_large_optional_scores_and_omit_absent_scores_when_querying_hexa_sort_global_leaderboard', async () => {
    await api.givenSeededCatalogAndPlayers();
    // Player 2: no score on either level, earlier achievedAt -> must beat Player 1 despite Player 1's massive score!
    await api.givenSyncedLevelProgress({
      player: LeaderboardsEndpointTestApi.PLAYER_2,
      gameId: 'hexa-sort',
      levels: [
        {
          levelId: 'hexa-sort-001',
          stats: { stars: 3, moves: 10 },
          achievedAt: '2026-11-28T09:00:00.000Z',
        },
        {
          levelId: 'hexa-sort-002',
          stats: { stars: 3, moves: 10 },
          achievedAt: '2026-11-28T10:00:00.000Z',
        },
      ],
    });
    // Player 1: same stars/levels/moves, later achievedAt, huge summed score > 2147483647 (bigint sum)
    await api.givenSyncedLevelProgress({
      player: LeaderboardsEndpointTestApi.PLAYER_1,
      gameId: 'hexa-sort',
      levels: [
        {
          levelId: 'hexa-sort-001',
          stats: { stars: 3, moves: 10, score: 2_000_000_000 },
          achievedAt: '2026-11-28T11:00:00.000Z',
        },
        {
          levelId: 'hexa-sort-002',
          stats: { stars: 3, moves: 10, score: 1_500_000_000 },
          achievedAt: '2026-11-28T12:00:00.000Z',
        },
      ],
    });
    // Player 3: score present on one level and omitted on the other -> SUM returns 250
    await api.givenSyncedLevelProgress({
      player: LeaderboardsEndpointTestApi.PLAYER_3,
      gameId: 'hexa-sort',
      levels: [
        {
          levelId: 'hexa-sort-001',
          stats: { stars: 2, moves: 12, score: 250 },
          achievedAt: '2026-11-28T11:00:00.000Z',
        },
        {
          levelId: 'hexa-sort-002',
          stats: { stars: 2, moves: 14 },
          achievedAt: '2026-11-28T13:00:00.000Z',
        },
      ],
    });

    await api.whenGetGlobalLeaderboard('hexa-sort');

    api.thenPaginatedEnvelopeEquals(
      200,
      {
        gameId: 'hexa-sort',
        progressMode: 'LEVELS',
        entries: [
          {
            rank: 1,
            userId: LeaderboardsEndpointTestApi.PLAYER_2.userId,
            username: 'Beta_Two',
            levelsCompleted: 2,
            stats: { moves: 20, stars: 6 },
            achievedAt: '2026-11-28T10:00:00.000Z',
          },
          {
            rank: 2,
            userId: LeaderboardsEndpointTestApi.PLAYER_1.userId,
            username: 'Alpha_One',
            levelsCompleted: 2,
            stats: { moves: 20, score: 3_500_000_000, stars: 6 },
            achievedAt: '2026-11-28T12:00:00.000Z',
          },
          {
            rank: 3,
            userId: LeaderboardsEndpointTestApi.PLAYER_3.userId,
            username: 'Gamma_Three',
            levelsCompleted: 2,
            stats: { moves: 26, score: 250, stars: 4 },
            achievedAt: '2026-11-28T13:00:00.000Z',
          },
        ],
      },
      { limit: 50, offset: 0, total: 3 },
    );
  });

  it('should_rank_hexa_fit_level_leaderboard_with_one_entry_per_user_when_players_sync_multiple_times', async () => {
    await api.givenSeededCatalogAndPlayers();
    // Player 1 syncs twice on hexa-fit-001 (RANK-2: only best record appears once)
    await api.givenSyncedLevelProgress({
      player: LeaderboardsEndpointTestApi.PLAYER_1,
      gameId: 'hexa-fit',
      levels: [
        {
          levelId: 'hexa-fit-001',
          stats: { stars: 3, moves: 4, seconds: 22 },
          achievedAt: '2026-11-28T16:10:00.000Z',
        },
      ],
    });
    await api.givenSyncedLevelProgress({
      player: LeaderboardsEndpointTestApi.PLAYER_1,
      gameId: 'hexa-fit',
      levels: [
        {
          levelId: 'hexa-fit-001',
          stats: { stars: 2, moves: 9, seconds: 40 },
          achievedAt: '2026-11-28T17:00:00.000Z',
        },
      ],
    });
    await api.givenSyncedLevelProgress({
      player: LeaderboardsEndpointTestApi.PLAYER_2,
      gameId: 'hexa-fit',
      levels: [
        {
          levelId: 'hexa-fit-001',
          stats: { stars: 3, moves: 4, seconds: 18 },
          achievedAt: '2026-11-28T10:00:00.000Z',
        },
      ],
    });
    await api.givenSyncedLevelProgress({
      player: LeaderboardsEndpointTestApi.PLAYER_3,
      gameId: 'hexa-fit',
      levels: [
        {
          levelId: 'hexa-fit-001',
          stats: { stars: 3, moves: 4, seconds: 22 },
          achievedAt: '2026-11-28T16:10:00.000Z',
        },
      ],
    });

    await api.whenGetLevelLeaderboard('hexa-fit', 'hexa-fit-001');

    api.thenPaginatedEnvelopeEquals(
      200,
      {
        gameId: 'hexa-fit',
        levelId: 'hexa-fit-001',
        entries: [
          {
            rank: 1,
            userId: LeaderboardsEndpointTestApi.PLAYER_2.userId,
            username: 'Beta_Two',
            stats: { moves: 4, seconds: 18, stars: 3 },
            achievedAt: '2026-11-28T10:00:00.000Z',
          },
          {
            rank: 2,
            userId: LeaderboardsEndpointTestApi.PLAYER_1.userId,
            username: 'Alpha_One',
            stats: { moves: 4, seconds: 22, stars: 3 },
            achievedAt: '2026-11-28T16:10:00.000Z',
          },
          {
            rank: 3,
            userId: LeaderboardsEndpointTestApi.PLAYER_3.userId,
            username: 'Gamma_Three',
            stats: { moves: 4, seconds: 22, stars: 3 },
            achievedAt: '2026-11-28T16:10:00.000Z',
          },
        ],
      },
      { limit: 50, offset: 0, total: 3 },
    );
    api.thenLevelSqlOrderMatchesDomainOrder('hexa-fit-001', ProgressMother.fitStatsConfig());
  });

  it('should_ignore_informative_score_and_paginate_entries_when_querying_hexa_sort_level_leaderboard', async () => {
    await api.givenSeededCatalogAndPlayers();
    await api.givenSyncedLevelProgress({
      player: LeaderboardsEndpointTestApi.PLAYER_2,
      gameId: 'hexa-sort',
      levels: [
        {
          levelId: 'hexa-sort-001',
          stats: { stars: 3, moves: 10 },
          achievedAt: '2026-11-28T09:00:00.000Z',
        },
      ],
    });
    await api.givenSyncedLevelProgress({
      player: LeaderboardsEndpointTestApi.PLAYER_1,
      gameId: 'hexa-sort',
      levels: [
        {
          levelId: 'hexa-sort-001',
          stats: { stars: 3, moves: 10, score: 9000 },
          achievedAt: '2026-11-28T10:00:00.000Z',
        },
      ],
    });

    await api.whenGetLevelLeaderboard('hexa-sort', 'hexa-sort-001');

    api.thenPaginatedEnvelopeEquals(
      200,
      {
        gameId: 'hexa-sort',
        levelId: 'hexa-sort-001',
        entries: [
          {
            rank: 1,
            userId: LeaderboardsEndpointTestApi.PLAYER_2.userId,
            username: 'Beta_Two',
            stats: { moves: 10, stars: 3 },
            achievedAt: '2026-11-28T09:00:00.000Z',
          },
          {
            rank: 2,
            userId: LeaderboardsEndpointTestApi.PLAYER_1.userId,
            username: 'Alpha_One',
            stats: { moves: 10, score: 9000, stars: 3 },
            achievedAt: '2026-11-28T10:00:00.000Z',
          },
        ],
      },
      { limit: 50, offset: 0, total: 2 },
    );
    api.thenLevelSqlOrderMatchesDomainOrder('hexa-sort-001', ProgressMother.sortStatsConfig());

    await api.whenGetLevelLeaderboard('hexa-sort', 'hexa-sort-001', 'limit=1&offset=1');

    api.thenPaginatedEnvelopeEquals(
      200,
      {
        gameId: 'hexa-sort',
        levelId: 'hexa-sort-001',
        entries: [
          {
            rank: 2,
            userId: LeaderboardsEndpointTestApi.PLAYER_1.userId,
            username: 'Alpha_One',
            stats: { moves: 10, score: 9000, stars: 3 },
            achievedAt: '2026-11-28T10:00:00.000Z',
          },
        ],
      },
      { limit: 1, offset: 1, total: 2 },
    );
  });

  it('should_return_400_game_has_no_levels_when_requesting_level_leaderboard_for_endless_variant', async () => {
    await api.givenSeededCatalogAndPlayers();

    await api.whenGetLevelLeaderboard('hexa-lines', 'hexa-fit-001');

    api.thenErrorEnvelopeMatches(400, 'GAME_HAS_NO_LEVELS', ['gameId']);
  });

  it('should_return_404_game_not_found_when_global_leaderboard_game_id_is_unknown', async () => {
    await api.givenSeededCatalogAndPlayers();

    await api.whenGetGlobalLeaderboard('hexa-unknown');

    api.thenErrorEnvelopeMatches(404, 'GAME_NOT_FOUND', ['gameId']);
  });

  it('should_return_404_level_not_found_when_level_id_does_not_exist', async () => {
    await api.givenSeededCatalogAndPlayers();

    await api.whenGetLevelLeaderboard('hexa-fit', 'hexa-fit-999');

    api.thenErrorEnvelopeMatches(404, 'LEVEL_NOT_FOUND', ['levelId']);
  });

  it('should_return_400_validation_error_when_level_id_belongs_to_another_variant', async () => {
    await api.givenSeededCatalogAndPlayers();

    await api.whenGetLevelLeaderboard('hexa-fit', 'hexa-sort-001');

    api.thenErrorEnvelopeMatches(400, 'VALIDATION_ERROR', ['levelId']);
  });

  it('should_return_400_validation_error_when_leaderboard_query_params_are_invalid_or_unknown', async () => {
    await api.givenSeededCatalogAndPlayers();

    await api.whenGetGlobalLeaderboard('hexa-lines', 'limit=101');
    api.thenErrorEnvelopeMatches(400, 'VALIDATION_ERROR', ['limit']);

    await api.whenGetGlobalLeaderboard('hexa-lines', 'offset=-1');
    api.thenErrorEnvelopeMatches(400, 'VALIDATION_ERROR', ['offset']);

    await api.whenGetGlobalLeaderboard('hexa-lines', 'limit=abc');
    api.thenErrorEnvelopeMatches(400, 'VALIDATION_ERROR', ['limit']);

    await api.whenGetGlobalLeaderboard('hexa-lines', 'limit=10&limit=20');
    api.thenErrorEnvelopeMatches(400, 'VALIDATION_ERROR', ['limit']);

    await api.whenGetLevelLeaderboard('hexa-fit', 'hexa-fit-001', 'extra=1');
    api.thenErrorEnvelopeMatches(400, 'VALIDATION_ERROR', ['extra']);
  });
});
