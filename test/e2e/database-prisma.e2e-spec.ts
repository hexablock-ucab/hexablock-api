import { randomUUID } from 'node:crypto';
import {
  AdminSeedTestCredentials,
  DatabasePrismaTestApi,
} from '../support/database-prisma.test-api';
import { PGliteTestDatabase } from '../support/pglite-database';

describe('Prisma migrations and idempotent seed on PGlite (integration)', () => {
  let database: PGliteTestDatabase;

  const createEphemeralAdminCredentials = (): AdminSeedTestCredentials => ({
    email: 'Admin@Example.com',
    username: 'hexablock_admin',
    password: `ephemeral-test-${randomUUID()}`,
  });

  beforeAll(async () => {
    database = await PGliteTestDatabase.start();
  }, 30_000);

  afterAll(async () => {
    if (database) {
      await database.stop();
    }
  });

  it('should_apply_prisma_migration_with_all_tables_constraints_and_indexes_when_deployed_on_pglite', async () => {
    const api = await DatabasePrismaTestApi.forDatabase(database).givenCleanTables();

    await api.whenSchemaCatalogIsInspected();

    api.thenAllTablesAndIndexesExist();
  });

  it('should_enforce_check_constraints_unique_indexes_and_restrict_fks_when_invalid_rows_are_written', async () => {
    const api = await DatabasePrismaTestApi.forDatabase(database).givenCleanTables();

    await api.whenInvalidRowsAndViolationsAreAttempted();

    api.thenAllDatabaseConstraintsEnforcedIntegrity();
  });

  it('should_seed_games_levels_and_admin_idempotently_when_seed_runs_twice', async () => {
    const credentials = createEphemeralAdminCredentials();
    const api = await DatabasePrismaTestApi.forDatabase(database).givenCleanTables();

    await api.whenSeedRunsTwice(credentials);

    await api.thenDatabaseContainsIdempotentSeedState(credentials);
  });

  it('should_preserve_higher_stored_level_version_when_seed_runs_with_older_file', async () => {
    const credentials = createEphemeralAdminCredentials();
    const api = await DatabasePrismaTestApi.forDatabase(database).givenCleanTables();
    await api.givenSeededDatabase(credentials);
    await api.givenStoredLevelVersionIsRaised('hexa-fit-001', 99);

    await api.whenSeedRunsAgainAndLevelIsRead(credentials, 'hexa-fit-001');

    api.thenStoredLevelVersionRemained(99);
  });

  it('should_fail_with_clear_error_when_admin_seed_env_vars_are_missing', async () => {
    const api = await DatabasePrismaTestApi.forDatabase(database).givenCleanTables();

    await api.whenSeedRunsWithoutAdminEnv();

    api.thenMissingAdminEnvErrorWasThrown();
  });
});
