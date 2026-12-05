import { LevelMother } from '../../support/levels/level.mother';
import { LevelsUseCasesTestApi } from '../../support/levels/levels-use-cases.test-api';

describe('ListLevelsUseCase', () => {
  it('should_return_all_levels_ordered_with_synced_at_when_no_filter_is_supplied', async () => {
    const api = LevelsUseCasesTestApi.create()
      .givenClockAt('2026-12-03T18:00:00.000Z')
      .givenStoredLevels(
        LevelMother.hexaSortDefinition({ number: 2, seed: 2002 }),
        LevelMother.hexaFitDefinition({ number: 2 }),
        LevelMother.hexaFitDefinition({ number: 1 }),
        LevelMother.hexaSortDefinition({ number: 1, seed: 2001 }),
      );

    await api.whenListingLevels();

    api.thenListedLevelsAre(
      ['hexa-fit-001', 'hexa-fit-002', 'hexa-sort-001', 'hexa-sort-002'],
      '2026-12-03T18:00:00.000Z',
    );
  });

  it('should_return_only_matching_variant_levels_when_game_id_filter_is_provided', async () => {
    const api = LevelsUseCasesTestApi.create()
      .givenClockAt('2026-12-03T18:00:00.000Z')
      .givenStoredLevels(
        LevelMother.hexaFitDefinition({ number: 1 }),
        LevelMother.hexaSortDefinition({ number: 1, seed: 3001 }),
      );

    await api.whenListingLevels({ gameId: 'hexa-fit' });

    api.thenListedLevelsAre(['hexa-fit-001'], '2026-12-03T18:00:00.000Z');
  });

  it('should_return_levels_updated_at_or_after_cursor_when_updated_after_is_provided', async () => {
    const api = LevelsUseCasesTestApi.create()
      .givenClockAt('2026-12-03T18:00:00.000Z')
      .givenStoredLevels(
        LevelMother.hexaFitDefinition({ number: 1 }, '2026-12-01T10:00:00.000Z'),
        LevelMother.hexaFitDefinition({ number: 2 }, '2026-12-02T10:00:00.000Z'),
        LevelMother.hexaFitDefinition({ number: 3 }, '2026-12-03T10:00:00.000Z'),
      );

    await api.whenListingLevels({ updatedAfter: '2026-12-02T10:00:00.000Z' });

    api.thenListedLevelsAre(['hexa-fit-002', 'hexa-fit-003'], '2026-12-03T18:00:00.000Z');
  });

  it('should_fail_with_game_has_no_levels_when_endless_variant_is_requested', async () => {
    const api = LevelsUseCasesTestApi.create();

    await api.whenListingLevels({ gameId: 'hexa-lines' });

    api.thenFailedWithCode('GAME_HAS_NO_LEVELS', 'gameId');
  });

  it('should_fail_with_game_not_found_when_unknown_variant_is_requested', async () => {
    const api = LevelsUseCasesTestApi.create();

    await api.whenListingLevels({ gameId: 'hexa-unknown' });

    api.thenFailedWithCode('GAME_NOT_FOUND', 'gameId');
  });

  it('should_fail_with_validation_error_when_updated_after_is_malformed', async () => {
    const api = LevelsUseCasesTestApi.create();

    await api.whenListingLevels({ updatedAfter: 'not-an-iso-date' });

    api.thenFailedWithCode('VALIDATION_ERROR', 'updatedAfter');
  });
});
