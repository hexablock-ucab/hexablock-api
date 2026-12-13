import { LevelMother } from '../../support/levels/level.mother';
import { LevelsUseCasesTestApi } from '../../support/levels/levels-use-cases.test-api';

describe('Cross-module catalog query use cases', () => {
  describe('FindGameUseCase', () => {
    it('should_return_mode_and_stats_config_when_game_exists_in_catalog', async () => {
      const api = LevelsUseCasesTestApi.create();

      await api.whenFindingGame('hexa-fit');

      api.thenFoundGameMatches('hexa-fit', 'LEVELS');
    });

    it('should_return_endless_mode_when_endless_variant_is_queried', async () => {
      const api = LevelsUseCasesTestApi.create();

      await api.whenFindingGame('hexa-lines');

      api.thenFoundGameMatches('hexa-lines', 'ENDLESS');
    });

    it('should_fail_with_game_not_found_when_variant_is_missing', async () => {
      const api = LevelsUseCasesTestApi.create();

      await api.whenFindingGame('hexa-unknown');

      api.thenFailedWithCode('GAME_NOT_FOUND', 'gameId');
    });
  });

  describe('FindLevelIdsOfGameUseCase', () => {
    it('should_return_ordered_level_ids_when_level_based_variant_has_levels', async () => {
      const api = LevelsUseCasesTestApi.create().givenStoredLevels(
        LevelMother.hexaFitDefinition({ number: 2 }),
        LevelMother.hexaFitDefinition({ number: 1 }),
        LevelMother.hexaSortDefinition({ number: 1, seed: 1001 }),
      );

      await api.whenFindingLevelIdsOfGame('hexa-fit');

      api.thenFoundLevelIdsAre(['hexa-fit-001', 'hexa-fit-002']);
    });

    it('should_fail_with_game_has_no_levels_when_endless_variant_is_queried', async () => {
      const api = LevelsUseCasesTestApi.create();

      await api.whenFindingLevelIdsOfGame('hexa-merge');

      api.thenFailedWithCode('GAME_HAS_NO_LEVELS', 'gameId');
    });

    it('should_fail_with_game_not_found_when_unknown_variant_is_queried', async () => {
      const api = LevelsUseCasesTestApi.create();

      await api.whenFindingLevelIdsOfGame('hexa-unknown');

      api.thenFailedWithCode('GAME_NOT_FOUND', 'gameId');
    });
  });

  describe('FindGamesOfLevelsUseCase', () => {
    it('should_return_the_game_of_every_stored_level_when_levels_of_several_variants_exist', async () => {
      const api = LevelsUseCasesTestApi.create().givenStoredLevels(
        LevelMother.hexaSortDefinition({ number: 1, seed: 1001 }),
        LevelMother.hexaFitDefinition({ number: 2 }),
        LevelMother.hexaFitDefinition({ number: 1 }),
      );

      await api.whenFindingGamesOfLevels();

      api.thenFoundGamesOfLevelsAre([
        ['hexa-fit-001', 'hexa-fit'],
        ['hexa-fit-002', 'hexa-fit'],
        ['hexa-sort-001', 'hexa-sort'],
      ]);
    });

    it('should_return_no_pair_when_no_level_is_stored', async () => {
      const api = LevelsUseCasesTestApi.create();

      await api.whenFindingGamesOfLevels();

      api.thenFoundGamesOfLevelsAre([]);
    });
  });
});
