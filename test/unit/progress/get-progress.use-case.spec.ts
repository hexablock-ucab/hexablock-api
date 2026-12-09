import { GetProgressUseCaseTestApi } from '../../support/progress/get-progress-use-case.test-api';
import { ProgressMother } from '../../support/progress/progress.mother';

describe('GetProgressUseCase', () => {
  it('should_return_empty_progress_list_when_user_has_no_recorded_progress', async () => {
    const api = new GetProgressUseCaseTestApi().givenStandardCatalog();

    await api.whenExecuted({ actor: ProgressMother.playerActor() });

    api.thenReturnedProgressEquals({ progress: [] });
  });

  it('should_return_all_variants_with_recorded_progress_sorted_by_game_id_when_game_id_is_omitted', async () => {
    const api = new GetProgressUseCaseTestApi().givenStandardCatalog().givenStoredProgress(
      ProgressMother.endlessProgress({
        gameId: 'hexa-lines',
        score: 4250,
        achievedAt: '2026-11-27T15:30:00.000Z',
      }),
      ProgressMother.levelBasedProgress({
        gameId: 'hexa-fit',
        levels: [
          ProgressMother.fitLevelResult({
            levelId: 'hexa-fit-001',
            stars: 3,
            moves: 4,
            seconds: 22,
            achievedAt: '2026-11-28T16:10:00.000Z',
          }),
        ],
      }),
      ProgressMother.levelBasedProgress({
        gameId: 'hexa-sort',
        levels: [
          ProgressMother.sortLevelResult({
            levelId: 'hexa-sort-001',
            stars: 3,
            moves: 10,
            score: 130,
            achievedAt: '2026-11-28T16:25:00.000Z',
          }),
        ],
      }),
    );

    await api.whenExecuted({ actor: ProgressMother.playerActor() });

    api.thenReturnedProgressEquals({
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

  it('should_read_whole_aggregates_without_asking_the_level_catalog_when_game_id_is_omitted', async () => {
    const api = new GetProgressUseCaseTestApi().givenStandardCatalog().givenStoredProgress(
      ProgressMother.levelBasedProgress({
        gameId: 'hexa-fit',
        levels: [
          ProgressMother.fitLevelResult({
            levelId: 'hexa-fit-001',
            stars: 3,
            moves: 4,
            seconds: 22,
          }),
        ],
      }),
    );

    await api.whenExecuted({ actor: ProgressMother.playerActor() });

    api.thenLevelCatalogWasNotAskedForGames();
  });

  it('should_keep_every_stored_result_when_the_level_catalog_does_not_list_its_level', async () => {
    const api = new GetProgressUseCaseTestApi().givenStandardCatalog().givenStoredProgress(
      ProgressMother.levelBasedProgress({
        gameId: 'hexa-fit',
        levels: [
          ProgressMother.fitLevelResult({
            levelId: 'hexa-fit-009',
            stars: 2,
            moves: 6,
            seconds: 30,
            achievedAt: '2026-11-28T16:10:00.000Z',
          }),
        ],
      }),
    );

    await api.whenExecuted({ actor: ProgressMother.playerActor() });

    api.thenReturnedProgressEquals({
      progress: [
        {
          gameId: 'hexa-fit',
          progressMode: 'LEVELS',
          levels: [
            {
              levelId: 'hexa-fit-009',
              stats: { moves: 6, seconds: 30, stars: 2 },
              achievedAt: '2026-11-28T16:10:00.000Z',
            },
          ],
        },
      ],
    });
  });

  it('should_return_only_requested_variant_when_game_id_filter_is_provided', async () => {
    const api = new GetProgressUseCaseTestApi().givenStandardCatalog().givenStoredProgress(
      ProgressMother.endlessProgress({
        gameId: 'hexa-lines',
        score: 4250,
        achievedAt: '2026-11-27T15:30:00.000Z',
      }),
      ProgressMother.levelBasedProgress({
        gameId: 'hexa-fit',
        levels: [
          ProgressMother.fitLevelResult({
            levelId: 'hexa-fit-001',
            stars: 3,
            moves: 4,
            seconds: 22,
            achievedAt: '2026-11-28T16:10:00.000Z',
          }),
        ],
      }),
    );

    await api.whenExecuted({
      actor: ProgressMother.playerActor(),
      gameId: 'hexa-fit',
    });

    api.thenReturnedProgressEquals({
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

  it('should_return_empty_array_when_user_has_no_progress_for_filtered_game_id', async () => {
    const api = new GetProgressUseCaseTestApi().givenStandardCatalog();

    await api.whenExecuted({
      actor: ProgressMother.playerActor(),
      gameId: 'hexa-lines',
    });

    api.thenReturnedProgressEquals({ progress: [] });
  });

  it('should_fail_with_game_not_found_when_filtered_game_id_is_unknown', async () => {
    const api = new GetProgressUseCaseTestApi().givenStandardCatalog();

    await api.whenExecuted({
      actor: ProgressMother.playerActor(),
      gameId: 'hexa-unknown',
    });

    api.thenFailedWithCode('GAME_NOT_FOUND', 'gameId');
  });

  it('should_be_rejected_by_the_authorization_aspect_when_actor_is_missing', async () => {
    const api = new GetProgressUseCaseTestApi().givenStandardCatalog().givenDecoratedWithAspects();

    await api.whenExecutedWithoutActor({});

    api.thenFailedWithCode('UNAUTHORIZED');
    api.thenUseCaseWasNotReached();
  });

  it('should_allow_admin_and_log_execution_when_wrapped_with_aop_decorators', async () => {
    const api = new GetProgressUseCaseTestApi().givenStandardCatalog().givenDecoratedWithAspects();

    await api.whenExecuted({
      actor: ProgressMother.playerActor(ProgressMother.DEFAULT_USER_ID, 'ADMIN'),
    });

    api.thenReturnedProgressEquals({ progress: [] });
    api.thenSuccessWasLogged();
  });
});
