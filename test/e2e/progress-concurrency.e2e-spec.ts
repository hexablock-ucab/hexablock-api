import { ProgressConcurrencyTestApi } from '../support/progress/progress-concurrency.test-api';

const concurrencyDatabaseUrl = process.env.CONCURRENCY_DATABASE_URL?.trim();
const describeConcurrency = concurrencyDatabaseUrl ? describe : describe.skip;

describeConcurrency(
  'PrismaProgressRepository advisory lock concurrency (multi-connection PostgreSQL)',
  () => {
    const ROUNDS = 5;
    let api: ProgressConcurrencyTestApi;

    beforeAll(async () => {
      api = await ProgressConcurrencyTestApi.start(concurrencyDatabaseUrl as string);
    }, 30_000);

    afterAll(async () => {
      if (api) {
        await api.close();
      }
    });

    it('should_serialize_simultaneous_first_endless_syncs_and_keep_best_score_when_multiple_devices_race', async () => {
      await api.givenSeededCatalogAndUsers(ROUNDS);

      await api.whenRunningConcurrentEndlessFirstSyncRounds();

      await api.thenEveryRoundPersistedBestEndlessScore(4800);
    }, 20_000);

    it('should_serialize_simultaneous_first_level_syncs_and_preserve_complete_best_union_when_multiple_devices_race', async () => {
      await api.givenSeededCatalogAndUsers(ROUNDS);

      await api.whenRunningConcurrentLevelFirstSyncRounds();

      await api.thenEveryRoundPersistedFullBestLevelUnion();
    }, 20_000);
  },
);
