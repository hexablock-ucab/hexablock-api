import { PGliteTestDatabase } from '../support/pglite-database';
import { ProgressEndpointTestApi } from '../support/progress/progress-endpoint.test-api';

describe('Progress endpoints and PrismaProgressRepository (e2e + PGlite)', () => {
  let database: PGliteTestDatabase;
  let api: ProgressEndpointTestApi;

  beforeAll(async () => {
    database = await PGliteTestDatabase.start();
    api = await ProgressEndpointTestApi.start(database);
  }, 30_000);

  afterAll(async () => {
    if (api) {
      await api.close();
    }
    if (database) {
      await database.stop();
    }
  });

  beforeEach(async () => {
    await api.givenSeededCatalogAndPlayers();
  });

  it('should_return_401_unauthorized_when_get_progress_has_no_bearer_token', async () => {
    api.givenUnauthenticated();

    await api.whenGetProgress();

    api.thenErrorEnvelopeMatches(401, 'UNAUTHORIZED');
  });

  it('should_return_401_unauthorized_when_sync_progress_has_no_bearer_token', async () => {
    api.givenUnauthenticated();

    await api.whenPutProgressSync({ gameId: 'hexa-lines' });

    api.thenErrorEnvelopeMatches(401, 'UNAUTHORIZED');
  });

  it('should_return_empty_progress_list_when_signed_in_user_has_no_stored_progress', async () => {
    api.givenAuthenticatedAsPlayerA();

    await api.whenGetProgress();

    api.thenSuccessEnvelopeEquals(200, { progress: [] });
  });

  it('should_return_null_stats_without_inserting_row_when_endless_pull_only_sync_runs', async () => {
    api.givenAuthenticatedAsPlayerA();

    await api.whenPutProgressSync({ gameId: 'hexa-lines' });

    api.thenSuccessEnvelopeEquals(200, {
      gameId: 'hexa-lines',
      progressMode: 'ENDLESS',
      stats: null,
      achievedAt: null,
    });
    await api.thenGameProgressRowCountIs(0);
  });

  it('should_merge_endless_progress_keeping_better_score_and_earlier_tie_when_syncing_hexa_lines', async () => {
    api.givenAuthenticatedAsPlayerA();
    await api.givenSyncedProgress({
      gameId: 'hexa-lines',
      stats: { score: 5100 },
      achievedAt: '2026-11-27T11:15:00.000Z',
    });

    await api.whenPutProgressSync({
      gameId: 'hexa-lines',
      stats: { score: 4250 },
      achievedAt: '2026-11-28T17:40:00.000Z',
    });

    api.thenSuccessEnvelopeEquals(200, {
      gameId: 'hexa-lines',
      progressMode: 'ENDLESS',
      stats: { score: 5100 },
      achievedAt: '2026-11-27T11:15:00.000Z',
    });
    await api.thenGameProgressUpdatedAtMatchesClock(
      ProgressEndpointTestApi.PLAYER_A_ID,
      'hexa-lines',
    );
  });

  it('should_merge_level_progress_union_and_best_result_when_syncing_hexa_fit', async () => {
    api.givenAuthenticatedAsPlayerA();
    await api.givenSyncedProgress({
      gameId: 'hexa-fit',
      levels: [
        {
          levelId: 'hexa-fit-001',
          stats: { stars: 2, moves: 9, seconds: 48 },
          achievedAt: '2026-11-26T20:05:00.000Z',
        },
        {
          levelId: 'hexa-fit-002',
          stats: { stars: 3, moves: 5, seconds: 25 },
          achievedAt: '2026-11-26T20:10:00.000Z',
        },
      ],
    });

    await api.whenPutProgressSync({
      gameId: 'hexa-fit',
      levels: [
        {
          levelId: 'hexa-fit-001',
          stats: { stars: 3, moves: 4, seconds: 22 },
          achievedAt: '2026-11-28T16:10:00.000Z',
        },
        {
          levelId: 'hexa-fit-002',
          stats: { stars: 2, moves: 8, seconds: 40 },
          achievedAt: '2026-11-28T16:20:00.000Z',
        },
      ],
    });

    api.thenSuccessEnvelopeEquals(200, {
      gameId: 'hexa-fit',
      progressMode: 'LEVELS',
      levels: [
        {
          levelId: 'hexa-fit-001',
          stats: { moves: 4, seconds: 22, stars: 3 },
          achievedAt: '2026-11-28T16:10:00.000Z',
        },
        {
          levelId: 'hexa-fit-002',
          stats: { moves: 5, seconds: 25, stars: 3 },
          achievedAt: '2026-11-26T20:10:00.000Z',
        },
      ],
    });
  });

  it('should_apply_informative_score_merge_tie_breaker_when_syncing_hexa_sort_levels', async () => {
    api.givenAuthenticatedAsPlayerA();
    await api.givenSyncedProgress({
      gameId: 'hexa-sort',
      levels: [
        {
          levelId: 'hexa-sort-001',
          stats: { stars: 3, moves: 10, score: 110 },
          achievedAt: '2026-11-28T16:25:00.000Z',
        },
      ],
    });

    await api.whenPutProgressSync({
      gameId: 'hexa-sort',
      levels: [
        {
          levelId: 'hexa-sort-001',
          stats: { stars: 3, moves: 10, score: 150 },
          achievedAt: '2026-11-28T16:25:00.000Z',
        },
      ],
    });

    api.thenSuccessEnvelopeEquals(200, {
      gameId: 'hexa-sort',
      progressMode: 'LEVELS',
      levels: [
        {
          levelId: 'hexa-sort-001',
          stats: { moves: 10, score: 150, stars: 3 },
          achievedAt: '2026-11-28T16:25:00.000Z',
        },
      ],
    });
  });

  it('should_return_mixed_endless_and_level_progress_when_get_progress_is_called_without_filter', async () => {
    api.givenAuthenticatedAsPlayerA();
    await api.givenSyncedProgress({
      gameId: 'hexa-lines',
      stats: { score: 4250 },
      achievedAt: '2026-11-27T15:30:00.000Z',
    });
    await api.givenSyncedProgress({
      gameId: 'hexa-fit',
      levels: [
        {
          levelId: 'hexa-fit-001',
          stats: { stars: 3, moves: 4, seconds: 22 },
          achievedAt: '2026-11-28T16:10:00.000Z',
        },
      ],
    });
    await api.givenSyncedProgress({
      gameId: 'hexa-sort',
      levels: [
        {
          levelId: 'hexa-sort-001',
          stats: { stars: 3, moves: 10, score: 130 },
          achievedAt: '2026-11-28T16:25:00.000Z',
        },
      ],
    });

    await api.whenGetProgress();

    api.thenSuccessEnvelopeEquals(200, {
      progress: [
        {
          gameId: 'hexa-fit',
          progressMode: 'LEVELS',
          levels: [
            {
              levelId: 'hexa-fit-001',
              stats: { moves: 4, seconds: 22, stars: 3 },
              achievedAt: '2026-11-28T16:10:00.000Z',
            },
          ],
        },
        {
          gameId: 'hexa-lines',
          progressMode: 'ENDLESS',
          stats: { score: 4250 },
          achievedAt: '2026-11-27T15:30:00.000Z',
        },
        {
          gameId: 'hexa-sort',
          progressMode: 'LEVELS',
          levels: [
            {
              levelId: 'hexa-sort-001',
              stats: { moves: 10, score: 130, stars: 3 },
              achievedAt: '2026-11-28T16:25:00.000Z',
            },
          ],
        },
      ],
    });
  });

  it('should_return_only_requested_variant_when_get_progress_filters_by_game_id', async () => {
    api.givenAuthenticatedAsPlayerA();
    await api.givenSyncedProgress({
      gameId: 'hexa-lines',
      stats: { score: 4250 },
      achievedAt: '2026-11-27T15:30:00.000Z',
    });
    await api.givenSyncedProgress({
      gameId: 'hexa-fit',
      levels: [
        {
          levelId: 'hexa-fit-001',
          stats: { stars: 3, moves: 4, seconds: 22 },
          achievedAt: '2026-11-28T16:10:00.000Z',
        },
      ],
    });

    await api.whenGetProgress('gameId=hexa-fit');

    api.thenSuccessEnvelopeEquals(200, {
      progress: [
        {
          gameId: 'hexa-fit',
          progressMode: 'LEVELS',
          levels: [
            {
              levelId: 'hexa-fit-001',
              stats: { moves: 4, seconds: 22, stars: 3 },
              achievedAt: '2026-11-28T16:10:00.000Z',
            },
          ],
        },
      ],
    });
  });

  it('should_save_and_recover_hexa_merge_progress_for_the_same_player_when_syncing_and_reading', async () => {
    api.givenAuthenticatedAsPlayerA();
    await api.givenSyncedProgress({
      gameId: 'hexa-merge',
      stats: { score: 2048 },
      achievedAt: '2026-11-28T17:45:00.000Z',
    });

    await api.whenGetProgress('gameId=hexa-merge');

    api.thenSuccessEnvelopeEquals(200, {
      progress: [
        {
          gameId: 'hexa-merge',
          progressMode: 'ENDLESS',
          stats: { score: 2048 },
          achievedAt: '2026-11-28T17:45:00.000Z',
        },
      ],
    });
  });

  it('should_isolate_progress_between_different_users_when_another_player_queries_progress', async () => {
    api.givenAuthenticatedAsPlayerA();
    await api.givenSyncedProgress({
      gameId: 'hexa-merge',
      stats: { score: 2048 },
      achievedAt: '2026-11-28T17:45:00.000Z',
    });
    api.givenAuthenticatedAsPlayerB();

    await api.whenGetProgress();

    api.thenSuccessEnvelopeEquals(200, { progress: [] });
  });

  it('should_return_404_game_not_found_when_get_progress_uses_unknown_game_id', async () => {
    api.givenAuthenticatedAsPlayerA();

    await api.whenGetProgress('gameId=hexa-unknown');

    api.thenErrorEnvelopeMatches(404, 'GAME_NOT_FOUND', ['gameId']);
  });

  it('should_return_404_game_not_found_when_sync_progress_uses_unknown_game_id', async () => {
    api.givenAuthenticatedAsPlayerA();

    await api.whenPutProgressSync({ gameId: 'hexa-unknown' });

    api.thenErrorEnvelopeMatches(404, 'GAME_NOT_FOUND', ['gameId']);
  });

  it('should_return_404_level_not_found_when_sync_references_nonexistent_level_id', async () => {
    api.givenAuthenticatedAsPlayerA();

    await api.whenPutProgressSync({
      gameId: 'hexa-fit',
      levels: [
        {
          levelId: 'hexa-fit-999',
          stats: { stars: 3, moves: 4, seconds: 22 },
          achievedAt: '2026-11-28T16:10:00.000Z',
        },
      ],
    });

    api.thenErrorEnvelopeMatches(404, 'LEVEL_NOT_FOUND', ['levels[0].levelId']);
  });

  it('should_return_400_validation_error_when_sync_references_level_from_another_game', async () => {
    api.givenAuthenticatedAsPlayerA();

    await api.whenPutProgressSync({
      gameId: 'hexa-fit',
      levels: [
        {
          levelId: 'hexa-sort-001',
          stats: { stars: 3, moves: 4, seconds: 22 },
          achievedAt: '2026-11-28T16:10:00.000Z',
        },
      ],
    });

    api.thenErrorEnvelopeMatches(400, 'VALIDATION_ERROR', ['levels[0].levelId']);
  });

  it('should_return_400_validation_error_when_achieved_at_is_more_than_300_seconds_in_the_future', async () => {
    api.givenAuthenticatedAsPlayerA();

    await api.whenPutProgressSync({
      gameId: 'hexa-lines',
      stats: { score: 4250 },
      achievedAt: '2026-11-28T18:05:01.000Z',
    });

    api.thenErrorEnvelopeMatches(400, 'VALIDATION_ERROR', ['achievedAt']);
  });

  it('should_return_400_validation_error_when_stats_violates_variant_stats_config', async () => {
    api.givenAuthenticatedAsPlayerA();

    await api.whenPutProgressSync({
      gameId: 'hexa-fit',
      levels: [
        {
          levelId: 'hexa-fit-001',
          stats: { stars: 3, moves: 4 },
          achievedAt: '2026-11-28T16:10:00.000Z',
        },
      ],
    });

    api.thenErrorEnvelopeMatches(400, 'VALIDATION_ERROR', ['levels[0].stats.seconds']);
  });

  it('should_return_400_validation_error_when_get_progress_receives_unknown_query_parameter', async () => {
    api.givenAuthenticatedAsPlayerA();

    await api.whenGetProgress('foo=1');

    api.thenErrorEnvelopeMatches(400, 'VALIDATION_ERROR', ['foo']);
  });

  it('should_return_400_validation_error_when_get_progress_receives_repeated_game_id_query_parameter', async () => {
    api.givenAuthenticatedAsPlayerA();

    await api.whenGetProgress('gameId=hexa-fit&gameId=hexa-sort');

    api.thenErrorEnvelopeMatches(400, 'VALIDATION_ERROR', ['gameId']);
  });

  it('should_return_400_validation_error_when_sync_stat_exceeds_32bit_integer_max_in_hexa_sort', async () => {
    api.givenAuthenticatedAsPlayerA();

    await api.whenPutProgressSync({
      gameId: 'hexa-sort',
      levels: [
        {
          levelId: 'hexa-sort-001',
          stats: { stars: 3, moves: 10, score: 3_000_000_000 },
          achievedAt: '2026-11-28T16:25:00.000Z',
        },
      ],
    });

    api.thenErrorEnvelopeMatches(400, 'VALIDATION_ERROR', ['levels[0].stats.score']);
  });

  it('should_return_400_validation_error_when_sync_payload_contains_disallowed_extra_property', async () => {
    api.givenAuthenticatedAsPlayerA();

    await api.whenPutProgressSync({
      gameId: 'hexa-lines',
      stats: { score: 1000 },
      achievedAt: '2026-11-28T17:40:00.000Z',
      unexpectedField: true,
    });

    api.thenErrorEnvelopeMatches(400, 'VALIDATION_ERROR', ['unexpectedField']);
  });

  describe('ErrorDetail.field indexed paths for level sync', () => {
    it('should_report_indexed_stats_field_when_second_level_has_out_of_range_stars', async () => {
      api.givenAuthenticatedAsPlayerA();

      await api.whenPutProgressSync({
        gameId: 'hexa-fit',
        levels: [
          {
            levelId: 'hexa-fit-001',
            stats: { stars: 3, moves: 4, seconds: 22 },
            achievedAt: '2026-11-28T16:10:00.000Z',
          },
          {
            levelId: 'hexa-fit-002',
            stats: { stars: 4, moves: 5, seconds: 25 },
            achievedAt: '2026-11-28T16:15:00.000Z',
          },
        ],
      });

      api.thenErrorEnvelopeMatches(400, 'VALIDATION_ERROR', ['levels[1].stats.stars']);
    });

    it('should_report_indexed_level_id_field_when_first_level_id_is_malformed', async () => {
      api.givenAuthenticatedAsPlayerA();

      await api.whenPutProgressSync({
        gameId: 'hexa-fit',
        levels: [
          {
            levelId: 'not-a-valid-level-id',
            stats: { stars: 3, moves: 4, seconds: 22 },
            achievedAt: '2026-11-28T16:10:00.000Z',
          },
        ],
      });

      api.thenErrorEnvelopeMatches(400, 'VALIDATION_ERROR', ['levels[0].levelId']);
    });

    it('should_report_indexed_achieved_at_field_when_first_level_timestamp_exceeds_clock_skew', async () => {
      api.givenAuthenticatedAsPlayerA();

      await api.whenPutProgressSync({
        gameId: 'hexa-fit',
        levels: [
          {
            levelId: 'hexa-fit-001',
            stats: { stars: 3, moves: 4, seconds: 22 },
            achievedAt: '2026-11-28T18:05:01.000Z',
          },
        ],
      });

      api.thenErrorEnvelopeMatches(400, 'VALIDATION_ERROR', ['levels[0].achievedAt']);
    });
  });

  it('should_execute_pg_advisory_xact_lock_inside_sync_transaction_when_persisting_on_pglite', async () => {
    const syncParams = {
      userId: ProgressEndpointTestApi.PLAYER_A_ID,
      gameId: 'hexa-lines',
      score: 9999,
      achievedAtIso: '2026-11-28T17:55:00.000Z',
    };

    await api.whenRepositorySyncsWithLockObserver(syncParams);

    api.thenAdvisoryTransactionLockWasExecuted();
    await api.thenGameProgressRowCountIs(1);
    await api.thenGameProgressUpdatedAtMatchesClock(
      ProgressEndpointTestApi.PLAYER_A_ID,
      'hexa-lines',
    );
  });
});
