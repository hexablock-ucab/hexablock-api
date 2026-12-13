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

  it('should_keep_the_admin_password_when_seed_runs_again_with_another_password', async () => {
    const credentials = createEphemeralAdminCredentials();
    const api = await DatabasePrismaTestApi.forDatabase(database).givenCleanTables();
    await api.givenSeededDatabase(credentials);

    await api.whenSeedRunsAgainWithPassword(`another-test-${randomUUID()}`, credentials);

    await api.thenAdminPasswordHashIsUnchanged(credentials);
  });

  it('should_reject_an_admin_email_that_no_account_could_sign_in_with_when_the_domain_has_no_dot', async () => {
    const api = await DatabasePrismaTestApi.forDatabase(database).givenCleanTables();

    await api.whenSeedRunsWithAdmin({
      ...createEphemeralAdminCredentials(),
      email: 'admin@localhost',
    });

    await api.thenSeedFailedMentioning(['ADMIN_EMAIL']);
  });

  it('should_report_every_invalid_admin_variable_at_once_when_several_are_wrong', async () => {
    const api = await DatabasePrismaTestApi.forDatabase(database).givenCleanTables();

    await api.whenSeedRunsWithAdmin({ email: 'nobody', username: 'x', password: 'short' });

    await api.thenSeedFailedMentioning(['ADMIN_EMAIL', 'ADMIN_USERNAME', 'ADMIN_PASSWORD']);
  });
});
