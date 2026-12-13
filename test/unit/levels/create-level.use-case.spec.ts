import { LevelMother } from '../../support/levels/level.mother';
import { LevelsUseCasesTestApi } from '../../support/levels/levels-use-cases.test-api';

describe('CreateLevelUseCase', () => {
  it('should_create_and_persist_hexa_fit_level_when_document_is_valid', async () => {
    const api = LevelsUseCasesTestApi.create().givenClockAt('2026-12-03T15:00:00.000Z');

    await api.whenCreatingLevel({ document: LevelMother.validHexaFitRaw({ number: 1 }) });

    api.thenReturnedLevelIs('hexa-fit-001', 1);
    api.thenRepositoryStoresLevel('hexa-fit-001', 1, '2026-12-03T15:00:00.000Z');
  });

  it('should_create_and_persist_hexa_sort_level_when_seed_is_unique', async () => {
    const api = LevelsUseCasesTestApi.create()
      .givenClockAt('2026-12-03T15:00:00.000Z')
      .givenStoredLevels(LevelMother.hexaSortDefinition({ number: 1, seed: 1001 }));

    await api.whenCreatingLevel({
      document: LevelMother.validHexaSortRaw({ number: 2, seed: 1002 }),
    });

    api.thenReturnedLevelIs('hexa-sort-002', 1);
    api.thenRepositoryStoresLevel('hexa-sort-002', 1, '2026-12-03T15:00:00.000Z');
  });

  it('should_fail_with_validation_error_when_hexa_sort_seed_already_exists_in_another_level', async () => {
    const api = LevelsUseCasesTestApi.create().givenStoredLevels(
      LevelMother.hexaSortDefinition({ number: 1, seed: 1001 }),
    );

    await api.whenCreatingLevel({
      document: LevelMother.validHexaSortRaw({ number: 2, seed: 1001 }),
    });

    api.thenFailedWithCode('VALIDATION_ERROR', 'payload');
    api.thenRepositoryHasCount(1);
  });

  it('should_fail_with_validation_error_and_store_nothing_when_document_breaks_the_schema', async () => {
    const api = LevelsUseCasesTestApi.create().givenDocumentBreakingTheSchema();

    await api.whenCreatingLevel({ document: { difficulty: 9 } });

    api.thenFailedWithCode('VALIDATION_ERROR', 'difficulty');
    api.thenRepositoryHasCount(0);
  });

  it('should_fail_with_level_already_exists_when_level_id_is_duplicate', async () => {
    const api = LevelsUseCasesTestApi.create().givenStoredLevels(
      LevelMother.hexaFitDefinition({ number: 1 }),
    );

    await api.whenCreatingLevel({ document: LevelMother.validHexaFitRaw({ number: 1 }) });

    api.thenFailedWithCode('LEVEL_ALREADY_EXISTS', 'levelId');
  });

  it('should_fail_with_game_not_found_when_variant_does_not_exist_in_catalog', async () => {
    const api = LevelsUseCasesTestApi.create();

    await api.whenCreatingLevel({
      document: {
        ...LevelMother.validHexaFitRaw(),
        gameId: 'hexa-unknown',
        levelId: 'hexa-unknown-001',
      },
    });

    api.thenFailedWithCode('GAME_NOT_FOUND', 'gameId');
  });

  it('should_fail_with_game_has_no_levels_when_variant_is_endless', async () => {
    const api = LevelsUseCasesTestApi.create();

    await api.whenCreatingLevel({
      document: {
        ...LevelMother.validHexaFitRaw(),
        gameId: 'hexa-lines',
        levelId: 'hexa-lines-001',
      },
    });

    api.thenFailedWithCode('GAME_HAS_NO_LEVELS', 'gameId');
  });

  it('should_fail_with_validation_error_when_geometric_rules_are_violated', async () => {
    const raw = LevelMother.validHexaFitRaw();
    const api = LevelsUseCasesTestApi.create();

    await api.whenCreatingLevel({
      document: {
        ...raw,
        payload: { ...raw.payload, par: { moves: 1, seconds: 30 } },
      },
    });

    api.thenFailedWithCode('VALIDATION_ERROR', 'payload.par.moves');
    api.thenRepositoryHasCount(0);
  });
});
