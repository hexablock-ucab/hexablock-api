import { PGliteTestDatabase } from '../support/pglite-database';
import { TestVariantGenericityTestApi } from '../support/progress/test-variant-genericity.test-api';
import { TestVariantMother } from '../support/progress/test-variant.mother';

describe('Fifth test variant genericity via data only (e2e + PGlite)', () => {
  let database: PGliteTestDatabase;
  let api: TestVariantGenericityTestApi;

  beforeAll(async () => {
    database = await PGliteTestDatabase.start();
    api = await TestVariantGenericityTestApi.start(database);
  }, 60_000);

  afterAll(async () => {
    await api?.close();
    await database?.stop();
  }, 30_000);

  it('should_rank_players_by_highest_score_when_fifth_test_variant_syncs_and_queries_leaderboard', async () => {
    const firstPlayer = TestVariantMother.firstPlayer();
    const secondPlayer = TestVariantMother.secondPlayer();
    await api.givenCleanDatabaseWithVariant(TestVariantMother.endlessVariant());
    await api.givenPlayers(firstPlayer, secondPlayer);
    await api.givenSyncedEndlessScoreViaHttp({
      player: firstPlayer,
      gameId: TestVariantMother.GAME_ID,
      score: 1200,
      achievedAt: '2026-12-09T10:00:00.000Z',
    });
    await api.givenSyncedEndlessScoreViaHttp({
      player: secondPlayer,
      gameId: TestVariantMother.GAME_ID,
      score: 3400,
      achievedAt: '2026-12-09T10:05:00.000Z',
    });

    await api.whenGlobalLeaderboardIsRequested(TestVariantMother.GAME_ID);

    api.thenEndlessLeaderboardEquals({
      gameId: TestVariantMother.GAME_ID,
      entries: [
        {
          rank: 1,
          userId: secondPlayer.userId,
          username: secondPlayer.username,
          score: 3400,
          achievedAt: '2026-12-09T10:05:00.000Z',
        },
        {
          rank: 2,
          userId: firstPlayer.userId,
          username: firstPlayer.username,
          score: 1200,
          achievedAt: '2026-12-09T10:00:00.000Z',
        },
      ],
    });
  });

  it('should_isolate_fifth_test_variant_leaderboard_when_standard_variants_also_have_synced_progress', async () => {
    const firstPlayer = TestVariantMother.firstPlayer();
    const secondPlayer = TestVariantMother.secondPlayer();
    await api.givenCleanDatabaseWithVariant(TestVariantMother.endlessVariant(), {
      includeStandardCatalog: true,
    });
    await api.givenPlayers(firstPlayer, secondPlayer);
    await api.givenSyncedEndlessScoreViaHttp({
      player: firstPlayer,
      gameId: 'hexa-lines',
      score: 99999,
      achievedAt: '2026-12-09T09:00:00.000Z',
    });
    await api.givenSyncedEndlessScoreViaHttp({
      player: firstPlayer,
      gameId: TestVariantMother.GAME_ID,
      score: 500,
      achievedAt: '2026-12-09T10:15:00.000Z',
    });
    await api.givenSyncedEndlessScoreViaHttp({
      player: secondPlayer,
      gameId: TestVariantMother.GAME_ID,
      score: 1500,
      achievedAt: '2026-12-09T10:20:00.000Z',
    });

    await api.whenGlobalLeaderboardIsRequested(TestVariantMother.GAME_ID);

    api.thenEndlessLeaderboardEquals({
      gameId: TestVariantMother.GAME_ID,
      entries: [
        {
          rank: 1,
          userId: secondPlayer.userId,
          username: secondPlayer.username,
          score: 1500,
          achievedAt: '2026-12-09T10:20:00.000Z',
        },
        {
          rank: 2,
          userId: firstPlayer.userId,
          username: firstPlayer.username,
          score: 500,
          achievedAt: '2026-12-09T10:15:00.000Z',
        },
      ],
    });
  });
});
