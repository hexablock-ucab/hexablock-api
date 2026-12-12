import { LevelMother } from '../support/levels/level.mother';
import { LevelsEndpointTestApi } from '../support/levels/levels-endpoint.test-api';
import { PGliteTestDatabase } from '../support/pglite-database';

describe('Levels module integration and HTTP endpoints (e2e on PGlite)', () => {
  let database: PGliteTestDatabase;
  let api: LevelsEndpointTestApi;

  beforeAll(async () => {
    database = await PGliteTestDatabase.start();
    api = await LevelsEndpointTestApi.start(database, '2026-12-03T18:00:00.000Z');
  }, 30_000);

  afterAll(async () => {
    if (api) {
      await api.close();
    }
    if (database) {
      await database.stop();
    }
  });

  describe('GET /api/v1/levels', () => {
    it('should_return_only_requested_variant_levels_when_multiple_variants_exist', async () => {
      await api.givenCleanCatalog();
      await api.givenPersistedLevels(
        LevelMother.hexaFitDefinition({ number: 2 }),
        LevelMother.hexaFitDefinition({ number: 1 }),
        LevelMother.hexaSortDefinition({ number: 1, seed: 1001 }),
      );

      await api.whenGetLevels('gameId=hexa-fit');

      api.thenListResponseReturnsLevels(['hexa-fit-001', 'hexa-fit-002']);
    });

    it('should_return_all_levels_ordered_by_game_id_and_number_when_no_filter_is_given', async () => {
      await api.givenCleanCatalog();
      await api.givenPersistedLevels(
        LevelMother.hexaSortDefinition({ number: 1, seed: 1001 }),
        LevelMother.hexaFitDefinition({ number: 1 }),
      );

      await api.whenGetLevels();

      api.thenListResponseReturnsLevels(['hexa-fit-001', 'hexa-sort-001']);
    });

    it('should_return_levels_updated_at_or_after_cursor_when_updated_after_is_supplied', async () => {
      await api.givenCleanCatalog();
      await api.givenPersistedLevels(
        LevelMother.hexaFitDefinition({ number: 1 }, '2026-12-01T10:00:00.000Z'),
        LevelMother.hexaFitDefinition({ number: 2 }, '2026-12-02T10:00:00.000Z'),
        LevelMother.hexaSortDefinition({ number: 1, seed: 1001 }, '2026-12-03T10:00:00.000Z'),
      );

      await api.whenGetLevels('updatedAfter=2026-12-02T10:00:00.000Z');

      api.thenListResponseReturnsLevels(['hexa-fit-002', 'hexa-sort-001']);
    });

    it('should_return_400_game_has_no_levels_when_endless_game_id_is_requested', async () => {
      await api.givenCleanCatalog();

      await api.whenGetLevels('gameId=hexa-lines');

      api.thenErrorResponseMatches(400, 'GAME_HAS_NO_LEVELS');
    });

    it('should_return_404_game_not_found_when_unknown_game_id_is_requested', async () => {
      await api.givenCleanCatalog();

      await api.whenGetLevels('gameId=hexa-unknown');

      api.thenErrorResponseMatches(404, 'GAME_NOT_FOUND');
    });

    it('should_return_400_validation_error_when_updated_after_is_malformed', async () => {
      await api.givenCleanCatalog();

      await api.whenGetLevels('updatedAfter=not-a-date');

      api.thenErrorResponseMatches(400, 'VALIDATION_ERROR');
    });
  });

  describe('POST /api/v1/levels', () => {
    it('should_return_401_unauthorized_when_creating_level_without_authentication', async () => {
      await api.givenCleanCatalog();
      api.givenUnauthenticated();

      await api.whenPostLevel(LevelMother.validHexaFitRaw() as unknown as Record<string, unknown>);

      api.thenErrorResponseMatches(401, 'UNAUTHORIZED');
    });

    it('should_return_401_unauthorized_when_creating_level_with_malformed_bearer_token', async () => {
      await api.givenCleanCatalog();
      api.givenMalformedBearerToken();

      await api.whenPostLevel(LevelMother.validHexaFitRaw() as unknown as Record<string, unknown>);

      api.thenErrorResponseMatches(401, 'UNAUTHORIZED');
    });

    it('should_return_403_forbidden_when_player_attempts_to_create_level', async () => {
      await api.givenCleanCatalog();
      api.givenAuthenticatedAsPlayer();

      await api.whenPostLevel(LevelMother.validHexaFitRaw() as unknown as Record<string, unknown>);

      api.thenErrorResponseMatches(403, 'FORBIDDEN');
    });

    it('should_return_403_without_validation_details_when_player_posts_a_broken_document', async () => {
      await api.givenCleanCatalog();
      api.givenAuthenticatedAsPlayer();

      await api.whenPostLevel({
        ...LevelMother.validHexaSortRaw(),
        difficulty: 9,
      } as unknown as Record<string, unknown>);

      api.thenErrorResponseMatches(403, 'FORBIDDEN');
      api.thenErrorResponseHasNoDetailOn('difficulty');
    });

    it('should_return_401_when_an_anonymous_caller_posts_a_broken_document', async () => {
      await api.givenCleanCatalog();
      api.givenUnauthenticated();

      await api.whenPostLevel({
        ...LevelMother.validHexaSortRaw(),
        difficulty: 9,
      } as unknown as Record<string, unknown>);

      api.thenErrorResponseMatches(401, 'UNAUTHORIZED');
    });

    it('should_return_400_with_the_field_when_admin_posts_a_broken_document', async () => {
      await api.givenCleanCatalog();
      api.givenAuthenticatedAsAdmin();

      await api.whenPostLevel({
        ...LevelMother.validHexaSortRaw(),
        difficulty: 9,
      } as unknown as Record<string, unknown>);

      api.thenErrorResponseMatches(400, 'VALIDATION_ERROR');
      api.thenErrorResponseHasDetailOn('difficulty');
    });

    it('should_create_level_and_persist_it_when_admin_posts_valid_document', async () => {
      await api.givenCleanCatalog();
      api.givenAuthenticatedAsAdmin();

      await api.whenPostLevel(
        LevelMother.validHexaFitRaw({ number: 1 }) as unknown as Record<string, unknown>,
      );

      api.thenLevelResponseMatches(201, 'hexa-fit-001', 1);
      await api.thenDatabaseStoresLevelVersion('hexa-fit-001', 1);
    });

    it('should_return_409_level_already_exists_when_admin_posts_duplicate_level_id', async () => {
      await api.givenCleanCatalog();
      await api.givenPersistedLevels(LevelMother.hexaFitDefinition({ number: 1 }));
      api.givenAuthenticatedAsAdmin();

      await api.whenPostLevel(
        LevelMother.validHexaFitRaw({ number: 1 }) as unknown as Record<string, unknown>,
      );

      api.thenErrorResponseMatches(409, 'LEVEL_ALREADY_EXISTS');
    });

    it('should_return_400_validation_error_when_admin_posts_duplicate_hexa_sort_seed', async () => {
      await api.givenCleanCatalog();
      await api.givenPersistedLevels(LevelMother.hexaSortDefinition({ number: 1, seed: 5001 }));
      api.givenAuthenticatedAsAdmin();

      await api.whenPostLevel(
        LevelMother.validHexaSortRaw({ number: 2, seed: 5001 }) as unknown as Record<
          string,
          unknown
        >,
      );

      api.thenErrorResponseMatches(400, 'VALIDATION_ERROR');
    });

    it('should_return_400_validation_error_when_admin_posts_geometrically_invalid_level', async () => {
      await api.givenCleanCatalog();
      api.givenAuthenticatedAsAdmin();
      const invalid = {
        ...LevelMother.validHexaFitRaw(),
        payload: {
          ...LevelMother.validHexaFitRaw().payload,
          par: { moves: 1, seconds: 30 },
        },
      };

      await api.whenPostLevel(invalid);

      api.thenErrorResponseMatches(400, 'VALIDATION_ERROR');
    });
  });

  describe('PUT /api/v1/levels/:levelId', () => {
    it('should_return_401_unauthorized_when_updating_level_without_authentication', async () => {
      await api.givenCleanCatalog();
      await api.givenPersistedLevels(LevelMother.hexaFitDefinition({ number: 1, version: 1 }));
      api.givenUnauthenticated();

      await api.whenPutLevel(
        'hexa-fit-001',
        LevelMother.validHexaFitRaw({ number: 1, version: 2 }) as unknown as Record<
          string,
          unknown
        >,
      );

      api.thenErrorResponseMatches(401, 'UNAUTHORIZED');
    });

    it('should_return_403_forbidden_when_player_attempts_to_update_level', async () => {
      await api.givenCleanCatalog();
      await api.givenPersistedLevels(LevelMother.hexaFitDefinition({ number: 1, version: 1 }));
      api.givenAuthenticatedAsPlayer();

      await api.whenPutLevel(
        'hexa-fit-001',
        LevelMother.validHexaFitRaw({ number: 1, version: 2 }) as unknown as Record<
          string,
          unknown
        >,
      );

      api.thenErrorResponseMatches(403, 'FORBIDDEN');
    });

    it('should_return_403_without_validation_details_when_player_puts_a_broken_document', async () => {
      await api.givenCleanCatalog();
      await api.givenPersistedLevels(LevelMother.hexaSortDefinition({ number: 1, version: 1 }));
      api.givenAuthenticatedAsPlayer();

      await api.whenPutLevel('hexa-sort-001', {
        ...LevelMother.validHexaSortRaw(),
        version: 2,
        difficulty: 9,
      } as unknown as Record<string, unknown>);

      api.thenErrorResponseMatches(403, 'FORBIDDEN');
      api.thenErrorResponseHasNoDetailOn('difficulty');
    });

    it('should_return_400_with_the_field_when_admin_puts_a_broken_document', async () => {
      await api.givenCleanCatalog();
      await api.givenPersistedLevels(LevelMother.hexaSortDefinition({ number: 1, version: 1 }));
      api.givenAuthenticatedAsAdmin();

      await api.whenPutLevel('hexa-sort-001', {
        ...LevelMother.validHexaSortRaw(),
        version: 2,
        difficulty: 9,
      } as unknown as Record<string, unknown>);

      api.thenErrorResponseMatches(400, 'VALIDATION_ERROR');
      api.thenErrorResponseHasDetailOn('difficulty');
    });

    it('should_update_level_when_admin_sends_strictly_greater_version', async () => {
      await api.givenCleanCatalog();
      await api.givenPersistedLevels(LevelMother.hexaFitDefinition({ number: 1, version: 1 }));
      api.givenAuthenticatedAsAdmin();

      await api.whenPutLevel(
        'hexa-fit-001',
        LevelMother.validHexaFitRaw({ number: 1, version: 2, difficulty: 2 }) as unknown as Record<
          string,
          unknown
        >,
      );

      api.thenLevelResponseMatches(200, 'hexa-fit-001', 2);
      await api.thenDatabaseStoresLevelVersion('hexa-fit-001', 2);
    });

    it('should_return_409_version_not_greater_when_admin_sends_equal_or_lower_version', async () => {
      await api.givenCleanCatalog();
      await api.givenPersistedLevels(LevelMother.hexaFitDefinition({ number: 1, version: 2 }));
      api.givenAuthenticatedAsAdmin();

      await api.whenPutLevel(
        'hexa-fit-001',
        LevelMother.validHexaFitRaw({ number: 1, version: 2 }) as unknown as Record<
          string,
          unknown
        >,
      );

      api.thenErrorResponseMatches(409, 'LEVEL_VERSION_NOT_GREATER');
    });

    it('should_return_404_level_not_found_when_admin_updates_unknown_level_id', async () => {
      await api.givenCleanCatalog();
      api.givenAuthenticatedAsAdmin();

      await api.whenPutLevel(
        'hexa-fit-099',
        LevelMother.validHexaFitRaw({ number: 99, version: 2 }) as unknown as Record<
          string,
          unknown
        >,
      );

      api.thenErrorResponseMatches(404, 'LEVEL_NOT_FOUND');
    });

    it('should_return_400_validation_error_when_path_and_body_level_ids_differ', async () => {
      await api.givenCleanCatalog();
      await api.givenPersistedLevels(LevelMother.hexaFitDefinition({ number: 1, version: 1 }));
      api.givenAuthenticatedAsAdmin();

      await api.whenPutLevel(
        'hexa-fit-001',
        LevelMother.validHexaFitRaw({ number: 2, version: 2 }) as unknown as Record<
          string,
          unknown
        >,
      );

      api.thenErrorResponseMatches(400, 'VALIDATION_ERROR');
    });

    it('should_allow_keeping_own_seed_when_admin_updates_hexa_sort_level', async () => {
      await api.givenCleanCatalog();
      await api.givenPersistedLevels(
        LevelMother.hexaSortDefinition({ number: 1, version: 1, seed: 6001 }),
        LevelMother.hexaSortDefinition({ number: 2, version: 1, seed: 6002 }),
      );
      api.givenAuthenticatedAsAdmin();

      await api.whenPutLevel(
        'hexa-sort-001',
        LevelMother.validHexaSortRaw({ number: 1, version: 2, seed: 6001 }) as unknown as Record<
          string,
          unknown
        >,
      );

      api.thenLevelResponseMatches(200, 'hexa-sort-001', 2);
    });

    it('should_return_400_validation_error_when_admin_updates_hexa_sort_level_to_duplicate_seed', async () => {
      await api.givenCleanCatalog();
      await api.givenPersistedLevels(
        LevelMother.hexaSortDefinition({ number: 1, version: 1, seed: 6001 }),
        LevelMother.hexaSortDefinition({ number: 2, version: 1, seed: 6002 }),
      );
      api.givenAuthenticatedAsAdmin();

      await api.whenPutLevel(
        'hexa-sort-001',
        LevelMother.validHexaSortRaw({ number: 1, version: 2, seed: 6002 }) as unknown as Record<
          string,
          unknown
        >,
      );

      api.thenErrorResponseMatches(400, 'VALIDATION_ERROR');
    });
  });

  describe('Repository constraints and public cross-module queries (integration)', () => {
    it('should_map_duplicate_game_number_constraint_to_level_already_exists_when_inserting_row', async () => {
      await api.givenCleanCatalog();
      await api.givenPersistedLevels(LevelMother.hexaFitDefinition({ number: 1 }));
      const conflictingNumberLevel = LevelMother.hexaFitDefinition({
        levelId: 'hexa-fit-099',
        number: 1,
      });

      await api.whenRepositoryCreatesDirectly(conflictingNumberLevel);

      api.thenDirectCallFailedWithCode('LEVEL_ALREADY_EXISTS', 'number');
    });

    it('should_reject_stale_version_atomically_when_repository_updates_with_non_greater_version', async () => {
      await api.givenCleanCatalog();
      await api.givenPersistedLevels(LevelMother.hexaFitDefinition({ number: 1, version: 3 }));
      const staleUpdate = LevelMother.hexaFitDefinition({ number: 1, version: 2 });

      await api.whenRepositoryUpdatesDirectly(staleUpdate);

      api.thenDirectCallFailedWithCode('LEVEL_VERSION_NOT_GREATER', 'version');
    });

    it('should_expose_game_metadata_when_find_game_use_case_runs_on_pglite', async () => {
      await api.givenCleanCatalog();

      await api.whenFindingGameViaPublicApi('hexa-fit');

      api.thenPublicGameQueryReturned('hexa-fit', 'LEVELS');
    });

    it('should_expose_ordered_level_ids_when_find_level_ids_use_case_runs_on_pglite', async () => {
      await api.givenCleanCatalog();
      await api.givenPersistedLevels(
        LevelMother.hexaFitDefinition({ number: 2 }),
        LevelMother.hexaFitDefinition({ number: 1 }),
      );

      await api.whenFindingLevelIdsViaPublicApi('hexa-fit');

      api.thenPublicLevelIdsQueryReturned(['hexa-fit-001', 'hexa-fit-002']);
    });
  });
});
