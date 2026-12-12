import { LevelMother } from '../support/levels/level.mother';
import { LevelsEndpointTestApi } from '../support/levels/levels-endpoint.test-api';
import { LevelUniqueKeyMigrationTestApi } from '../support/levels/level-unique-key-migration.test-api';
import { PGliteTestDatabase } from '../support/pglite-database';

describe('Unique payload key of a level (API-08, e2e on PGlite)', () => {
  let database: PGliteTestDatabase;
  let api: LevelsEndpointTestApi;

  beforeAll(async () => {
    database = await PGliteTestDatabase.start();
    api = await LevelsEndpointTestApi.start(database, '2026-12-11T18:00:00.000Z');
  }, 30_000);

  afterAll(async () => {
    if (api) {
      await api.close();
    }
    if (database) {
      await database.stop();
    }
  });

  it('should_store_the_seed_as_unique_key_when_a_hexa_sort_level_is_created', async () => {
    await api.givenCleanCatalog();
    api.givenAuthenticatedAsAdmin();

    await api.whenPostLevel(LevelMother.validHexaSortRaw({ number: 1, seed: 7001 }) as never);

    await api.thenDatabaseStoresUniqueKey('hexa-sort-001', 'seed:7001');
  });

  it('should_store_no_unique_key_when_a_hexa_fit_level_is_created', async () => {
    await api.givenCleanCatalog();
    api.givenAuthenticatedAsAdmin();

    await api.whenPostLevel(LevelMother.validHexaFitRaw({ number: 1 }) as never);

    await api.thenDatabaseStoresUniqueKey('hexa-fit-001', null);
  });

  it('should_accept_only_one_level_when_two_creations_use_the_same_seed_at_the_same_time', async () => {
    await api.givenCleanCatalog();
    api.givenAuthenticatedAsAdmin();

    await api.whenPostingAtTheSameTime([
      LevelMother.validHexaSortRaw({ number: 1, seed: 7002 }) as never,
      LevelMother.validHexaSortRaw({ number: 2, seed: 7002 }) as never,
    ]);

    api.thenOneRequestWasCreatedAndTheOtherRejected(400, 'VALIDATION_ERROR');
  });

  it('should_reject_a_second_level_with_the_same_key_when_the_repository_creates_it_directly', async () => {
    await api.givenCleanCatalog();
    await api.givenPersistedLevels(LevelMother.hexaSortDefinition({ number: 1, seed: 7003 }));

    await api.whenRepositoryCreatesDirectly(
      LevelMother.hexaSortDefinition({ number: 2, seed: 7003 }),
    );

    api.thenDirectCallFailedWithCode('VALIDATION_ERROR', 'payload');
  });

  it('should_reject_an_update_that_takes_the_seed_of_another_level_when_the_repository_updates_it_directly', async () => {
    await api.givenCleanCatalog();
    await api.givenPersistedLevels(
      LevelMother.hexaSortDefinition({ number: 1, seed: 7004 }),
      LevelMother.hexaSortDefinition({ number: 2, seed: 7005 }),
    );

    await api.whenRepositoryUpdatesDirectly(
      LevelMother.hexaSortDefinition({ number: 2, version: 2, seed: 7004 }),
    );

    api.thenDirectCallFailedWithCode('VALIDATION_ERROR', 'payload');
  });
});

describe('Migration of the unique payload key (API-08, e2e on PGlite)', () => {
  let migration: LevelUniqueKeyMigrationTestApi;

  beforeAll(async () => {
    migration = await LevelUniqueKeyMigrationTestApi.start();
  }, 30_000);

  afterAll(async () => {
    if (migration) {
      await migration.close();
    }
  });

  it('should_remove_the_column_and_the_index_when_the_migration_is_reverted', async () => {
    await migration.whenRevertingTheMigration();

    await migration.thenColumnAndIndexDoNotExist();
  });

  it('should_fill_the_key_of_stored_hexa_sort_levels_when_the_migration_is_applied_again', async () => {
    await migration.givenStoredHexaSortLevelWithoutKey('hexa-sort-001', 7101);

    await migration.whenApplyingTheMigration();

    await migration.thenStoredKeyIs('hexa-sort-001', 'seed:7101');
  });
});
