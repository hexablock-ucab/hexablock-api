import { ProgressMother } from '../../support/progress/progress.mother';
import { SyncProgressUseCaseTestApi } from '../../support/progress/sync-progress-use-case.test-api';

describe('SyncProgressUseCase', () => {
  it('should_return_null_stats_on_pull_only_sync_when_endless_variant_has_no_stored_progress', async () => {
    const api = new SyncProgressUseCaseTestApi().givenStandardCatalog();

    await api.whenSynced({
      actor: ProgressMother.playerActor(),
      gameId: 'hexa-lines',
      hasStatsField: false,
      hasAchievedAtField: false,
    });

    api.thenReturnedEquals({
      gameId: 'hexa-lines',
      progressMode: 'ENDLESS',
      stats: null,
      achievedAt: null,
    });
  });

  it('should_merge_and_persist_higher_score_when_syncing_endless_variant', async () => {
    const api = new SyncProgressUseCaseTestApi().givenStandardCatalog().givenStoredProgress(
      ProgressMother.endlessProgress({
        gameId: 'hexa-lines',
        score: 3000,
        achievedAt: '2026-11-27T10:00:00.000Z',
      }),
    );

    await api.whenSynced({
      actor: ProgressMother.playerActor(),
      gameId: 'hexa-lines',
      hasStatsField: true,
      hasAchievedAtField: true,
      stats: { score: 5100 },
      achievedAt: '2026-11-28T17:40:00.000Z',
    });

    api.thenReturnedEquals({
      gameId: 'hexa-lines',
      progressMode: 'ENDLESS',
      stats: { score: 5100 },
      achievedAt: '2026-11-28T17:40:00.000Z',
    });
    await api.thenStoredEndlessScoreIs(ProgressMother.DEFAULT_USER_ID, 'hexa-lines', 5100);
  });

  it('should_keep_existing_best_score_when_syncing_lower_endless_score', async () => {
    const api = new SyncProgressUseCaseTestApi().givenStandardCatalog().givenStoredProgress(
      ProgressMother.endlessProgress({
        gameId: 'hexa-lines',
        score: 5100,
        achievedAt: '2026-11-27T11:15:00.000Z',
      }),
    );

    await api.whenSynced({
      actor: ProgressMother.playerActor(),
      gameId: 'hexa-lines',
      hasStatsField: true,
      hasAchievedAtField: true,
      stats: { score: 4250 },
      achievedAt: '2026-11-28T17:40:00.000Z',
    });

    api.thenReturnedEquals({
      gameId: 'hexa-lines',
      progressMode: 'ENDLESS',
      stats: { score: 5100 },
      achievedAt: '2026-11-27T11:15:00.000Z',
    });
  });

  it('should_merge_completed_levels_and_preserve_better_records_when_syncing_level_based_variant', async () => {
    const api = new SyncProgressUseCaseTestApi().givenStandardCatalog().givenStoredProgress(
      ProgressMother.levelBasedProgress({
        gameId: 'hexa-fit',
        levels: [
          ProgressMother.fitLevelResult({
            levelId: 'hexa-fit-001',
            stars: 2,
            moves: 8,
            seconds: 40,
            achievedAt: '2026-11-26T10:00:00.000Z',
          }),
          ProgressMother.fitLevelResult({
            levelId: 'hexa-fit-002',
            stars: 3,
            moves: 5,
            seconds: 25,
            achievedAt: '2026-11-26T11:00:00.000Z',
          }),
        ],
      }),
    );

    await api.whenSynced({
      actor: ProgressMother.playerActor(),
      gameId: 'hexa-fit',
      hasStatsField: false,
      hasAchievedAtField: false,
      levels: [
        {
          levelId: 'hexa-fit-001',
          stats: { stars: 3, moves: 4, seconds: 22 },
          achievedAt: '2026-11-28T16:10:00.000Z',
        },
      ],
    });

    api.thenReturnedEquals({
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
          achievedAt: '2026-11-26T11:00:00.000Z',
        },
      ],
    });
    await api.thenStoredLevelStatsAre(ProgressMother.DEFAULT_USER_ID, 'hexa-fit', 'hexa-fit-001', {
      moves: 4,
      seconds: 22,
      stars: 3,
    });
  });

  it('should_return_empty_levels_on_pull_only_sync_when_level_based_variant_has_no_stored_progress', async () => {
    const api = new SyncProgressUseCaseTestApi().givenStandardCatalog();

    await api.whenSynced({
      actor: ProgressMother.playerActor(),
      gameId: 'hexa-sort',
      hasStatsField: false,
      hasAchievedAtField: false,
    });

    api.thenReturnedEquals({
      gameId: 'hexa-sort',
      progressMode: 'LEVELS',
      levels: [],
    });
  });

  it('should_fail_with_game_not_found_when_game_id_is_unknown', async () => {
    const api = new SyncProgressUseCaseTestApi().givenStandardCatalog();

    await api.whenSynced({
      actor: ProgressMother.playerActor(),
      gameId: 'hexa-unknown',
      hasStatsField: false,
      hasAchievedAtField: false,
    });

    api.thenFailedWithCode('GAME_NOT_FOUND', 'gameId');
  });

  it('should_fail_with_level_not_found_when_submitted_level_does_not_exist_in_any_game', async () => {
    const api = new SyncProgressUseCaseTestApi().givenStandardCatalog();

    await api.whenSynced({
      actor: ProgressMother.playerActor(),
      gameId: 'hexa-fit',
      hasStatsField: false,
      hasAchievedAtField: false,
      levels: [
        {
          levelId: 'hexa-fit-999',
          stats: { stars: 3, moves: 4, seconds: 22 },
          achievedAt: '2026-11-28T16:10:00.000Z',
        },
      ],
    });

    api.thenFailedWithCode('LEVEL_NOT_FOUND', 'levels[0].levelId');
  });

  it('should_fail_with_validation_error_when_submitted_level_belongs_to_another_game', async () => {
    const api = new SyncProgressUseCaseTestApi().givenStandardCatalog();

    await api.whenSynced({
      actor: ProgressMother.playerActor(),
      gameId: 'hexa-fit',
      hasStatsField: false,
      hasAchievedAtField: false,
      levels: [
        {
          levelId: 'hexa-sort-001',
          stats: { stars: 3, moves: 4, seconds: 22 },
          achievedAt: '2026-11-28T16:10:00.000Z',
        },
      ],
    });

    api.thenFailedWithCode('VALIDATION_ERROR', 'levels[0].levelId');
  });

  it('should_fail_with_validation_error_when_endless_submission_includes_levels', async () => {
    const api = new SyncProgressUseCaseTestApi().givenStandardCatalog();

    await api.whenSynced({
      actor: ProgressMother.playerActor(),
      gameId: 'hexa-lines',
      hasStatsField: false,
      hasAchievedAtField: false,
      levels: [
        {
          levelId: 'hexa-fit-001',
          stats: { stars: 3, moves: 4, seconds: 22 },
          achievedAt: '2026-11-28T16:10:00.000Z',
        },
      ],
    });

    api.thenFailedWithCode('VALIDATION_ERROR', 'levels');
  });

  it('should_fail_with_validation_error_when_achieved_at_exceeds_clock_skew_tolerance', async () => {
    const api = new SyncProgressUseCaseTestApi().givenStandardCatalog();

    await api.whenSynced({
      actor: ProgressMother.playerActor(),
      gameId: 'hexa-lines',
      hasStatsField: true,
      hasAchievedAtField: true,
      stats: { score: 4250 },
      achievedAt: '2026-11-28T18:05:01.000Z',
    });

    api.thenFailedWithCode('VALIDATION_ERROR', 'achievedAt');
  });

  it('should_be_rejected_by_the_authorization_aspect_when_actor_is_missing', async () => {
    const api = new SyncProgressUseCaseTestApi().givenStandardCatalog().givenDecoratedWithAspects();

    await api.whenSyncedWithoutActor({
      gameId: 'hexa-lines',
      hasStatsField: false,
      hasAchievedAtField: false,
    });

    api.thenFailedWithCode('UNAUTHORIZED');
    api.thenUseCaseWasNotReached();
  });

  it('should_retry_transient_repository_error_and_log_success_when_wrapped_with_aop_decorators', async () => {
    const api = new SyncProgressUseCaseTestApi()
      .givenStandardCatalog()
      .givenDecoratedWithAspects()
      .givenRepositoryWillFailOnceWithTransientError();

    await api.whenSynced({
      actor: ProgressMother.playerActor(),
      gameId: 'hexa-merge',
      hasStatsField: true,
      hasAchievedAtField: true,
      stats: { score: 2048 },
      achievedAt: '2026-11-28T17:45:00.000Z',
    });

    api.thenReturnedEquals({
      gameId: 'hexa-merge',
      progressMode: 'ENDLESS',
      stats: { score: 2048 },
      achievedAt: '2026-11-28T17:45:00.000Z',
    });
    api.thenSuccessWasLogged();
  });
});
