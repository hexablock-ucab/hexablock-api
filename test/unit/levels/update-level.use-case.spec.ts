import { LevelMother } from '../../support/levels/level.mother';
import { LevelsUseCasesTestApi } from '../../support/levels/levels-use-cases.test-api';

describe('UpdateLevelUseCase', () => {
  it('should_update_level_when_version_is_strictly_greater_and_document_is_valid', async () => {
    const api = LevelsUseCasesTestApi.create()
      .givenClockAt('2026-12-03T16:00:00.000Z')
      .givenStoredLevels(LevelMother.hexaFitDefinition({ number: 1, version: 1 }));

    await api.whenUpdatingLevel({
      levelId: 'hexa-fit-001',
      document: LevelMother.validHexaFitRaw({ number: 1, version: 2, difficulty: 2 }),
    });

    api.thenReturnedLevelIs('hexa-fit-001', 2);
    api.thenRepositoryStoresLevel('hexa-fit-001', 2, '2026-12-03T16:00:00.000Z');
  });

  it('should_allow_keeping_same_seed_when_updating_the_same_hexa_sort_level', async () => {
    const api = LevelsUseCasesTestApi.create()
      .givenClockAt('2026-12-03T16:00:00.000Z')
      .givenStoredLevels(
        LevelMother.hexaSortDefinition({ number: 1, version: 1, seed: 1001 }),
        LevelMother.hexaSortDefinition({ number: 2, version: 1, seed: 1002 }),
      );

    await api.whenUpdatingLevel({
      levelId: 'hexa-sort-001',
      document: LevelMother.validHexaSortRaw({ number: 1, version: 2, seed: 1001, difficulty: 2 }),
    });

    api.thenReturnedLevelIs('hexa-sort-001', 2);
    api.thenRepositoryStoresLevel('hexa-sort-001', 2, '2026-12-03T16:00:00.000Z');
  });

  it('should_fail_with_validation_error_when_updating_hexa_sort_level_to_another_levels_seed', async () => {
    const api = LevelsUseCasesTestApi.create().givenStoredLevels(
      LevelMother.hexaSortDefinition({ number: 1, version: 1, seed: 1001 }),
      LevelMother.hexaSortDefinition({ number: 2, version: 1, seed: 1002 }),
    );

    await api.whenUpdatingLevel({
      levelId: 'hexa-sort-001',
      document: LevelMother.validHexaSortRaw({ number: 1, version: 2, seed: 1002 }),
    });

    api.thenFailedWithCode('VALIDATION_ERROR', 'payload');
    api.thenRepositoryStoresLevel('hexa-sort-001', 1, LevelMother.DEFAULT_NOW);
  });

  it('should_fail_with_validation_error_when_path_level_id_differs_from_body_level_id', async () => {
    const api = LevelsUseCasesTestApi.create().givenStoredLevels(
      LevelMother.hexaFitDefinition({ number: 1, version: 1 }),
    );

    await api.whenUpdatingLevel({
      levelId: 'hexa-fit-001',
      document: LevelMother.validHexaFitRaw({ number: 2, version: 2 }),
    });

    api.thenFailedWithCode('VALIDATION_ERROR', 'levelId');
  });

  it('should_fail_with_validation_error_and_keep_the_stored_level_when_document_breaks_the_schema', async () => {
    const api = LevelsUseCasesTestApi.create()
      .givenDocumentBreakingTheSchema()
      .givenStoredLevels(LevelMother.hexaFitDefinition({ number: 1, version: 1 }));

    await api.whenUpdatingLevel({ levelId: 'hexa-fit-001', document: { difficulty: 9 } });

    api.thenFailedWithCode('VALIDATION_ERROR', 'difficulty');
    api.thenRepositoryStoresLevel('hexa-fit-001', 1, LevelMother.DEFAULT_NOW);
  });

  it('should_fail_with_level_not_found_when_target_level_does_not_exist', async () => {
    const api = LevelsUseCasesTestApi.create();

    await api.whenUpdatingLevel({
      levelId: 'hexa-fit-099',
      document: LevelMother.validHexaFitRaw({ number: 99, version: 2 }),
    });

    api.thenFailedWithCode('LEVEL_NOT_FOUND', 'levelId');
  });

  it('should_fail_with_version_not_greater_when_submitted_version_is_equal_or_lower', async () => {
    const api = LevelsUseCasesTestApi.create().givenStoredLevels(
      LevelMother.hexaFitDefinition({ number: 1, version: 3 }),
    );

    await api.whenUpdatingLevel({
      levelId: 'hexa-fit-001',
      document: LevelMother.validHexaFitRaw({ number: 1, version: 3 }),
    });

    api.thenFailedWithCode('LEVEL_VERSION_NOT_GREATER', 'version');
  });
});
