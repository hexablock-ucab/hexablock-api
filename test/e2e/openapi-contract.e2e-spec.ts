import { OpenApiContractTestApi } from '../support/openapi-contract.test-api';
import { PGliteTestDatabase } from '../support/pglite-database';

describe('OpenAPI 3.1 contract verification (e2e + PGlite + Ajv)', () => {
  let database: PGliteTestDatabase;
  let api: OpenApiContractTestApi;

  beforeAll(async () => {
    database = await PGliteTestDatabase.start();
    api = await OpenApiContractTestApi.start(database);
  }, 60_000);

  afterAll(async () => {
    await api?.close();
    await database?.stop();
  }, 30_000);

  beforeEach(async () => {
    await api.givenSeededBaseState();
  });

  describe('Health contract', () => {
    it('should_match_openapi_schema_when_get_health_returns_200', async () => {
      api.givenUnauthenticated();

      await api.whenGet('/health');

      api.thenResponseMatchesOpenApiContract('get', '/health', 200);
    });

    it('should_match_openapi_schema_when_get_health_ready_returns_200', async () => {
      api.givenUnauthenticated();

      await api.whenGet('/health/ready');

      api.thenResponseMatchesOpenApiContract('get', '/health/ready', 200);
    });

    it('should_match_openapi_schema_when_get_health_ready_returns_503', async () => {
      api.givenDatabaseUnreachable();

      await api.whenGet('/health/ready');

      api.thenResponseMatchesOpenApiContract('get', '/health/ready', 503, 'SERVICE_UNAVAILABLE');
    });

    it('should_reject_non_conforming_envelope_when_contract_validator_checks_invalid_body', () => {
      const invalidBody = { success: true, data: { status: 'ok', extra: true } };

      api.thenValidatorRejectsBody('get', '/health', 200, invalidBody);
    });

    it('should_validate_all_documented_examples_when_checking_openapi_yaml_requests_and_responses', () => {
      api.givenUnauthenticated();

      api.whenValidatingAllDocumentedExamples();

      api.thenAllDocumentedExamplesAreValid();
    });
  });

  describe('Auth contract', () => {
    it('should_match_openapi_schema_when_post_auth_register_returns_201', async () => {
      const payload = {
        email: 'player@example.com',
        username: 'hexa_master',
        password: 'correct horse battery staple',
      };

      await api.whenPost('/auth/register', payload);

      api.thenResponseMatchesOpenApiContract('post', '/auth/register', 201);
    });

    it('should_match_openapi_schema_when_post_auth_register_returns_400', async () => {
      const payload = {
        email: 'player@example.com',
        username: 'hexa_master',
        password: 'too-short',
      };

      await api.whenPost('/auth/register', payload, { expectValidRequest: false });

      api.thenResponseMatchesOpenApiContract('post', '/auth/register', 400, 'VALIDATION_ERROR');
    });

    it('should_match_openapi_schema_when_post_auth_register_returns_409_email_taken', async () => {
      await api.givenRegisteredPlayer({
        email: 'player@example.com',
        username: 'first_player',
        password: 'correct horse battery staple',
      });
      api.givenUnauthenticated();

      await api.whenPost('/auth/register', {
        email: 'PLAYER@example.com',
        username: 'second_player',
        password: 'another valid passphrase',
      });

      api.thenResponseMatchesOpenApiContract('post', '/auth/register', 409, 'EMAIL_TAKEN');
    });

    it('should_match_openapi_schema_when_post_auth_register_returns_409_username_taken', async () => {
      await api.givenRegisteredPlayer({
        email: 'first@example.com',
        username: 'Hexa_Master',
        password: 'correct horse battery staple',
      });
      api.givenUnauthenticated();

      await api.whenPost('/auth/register', {
        email: 'second@example.com',
        username: 'hexa_master',
        password: 'another valid passphrase',
      });

      api.thenResponseMatchesOpenApiContract('post', '/auth/register', 409, 'USERNAME_TAKEN');
    });

    it('should_match_openapi_schema_when_post_auth_login_returns_200', async () => {
      await api.givenRegisteredPlayer({
        email: 'player@example.com',
        username: 'hexa_master',
        password: 'correct horse battery staple',
      });
      api.givenUnauthenticated();

      await api.whenPost('/auth/login', {
        email: 'player@example.com',
        password: 'correct horse battery staple',
      });

      api.thenResponseMatchesOpenApiContract('post', '/auth/login', 200);
    });

    it('should_match_openapi_schema_when_post_auth_login_returns_400', async () => {
      const payload = {
        email: 'not-an-email',
        password: 'correct horse battery staple',
      };

      await api.whenPost('/auth/login', payload, { expectValidRequest: false });

      api.thenResponseMatchesOpenApiContract('post', '/auth/login', 400, 'VALIDATION_ERROR');
    });

    it('should_match_openapi_schema_when_post_auth_login_returns_401', async () => {
      await api.givenRegisteredPlayer({
        email: 'player@example.com',
        username: 'hexa_master',
        password: 'correct horse battery staple',
      });
      api.givenUnauthenticated();

      await api.whenPost('/auth/login', {
        email: 'player@example.com',
        password: 'wrong passphrase twelve plus',
      });

      api.thenResponseMatchesOpenApiContract('post', '/auth/login', 401, 'INVALID_CREDENTIALS');
    });
  });

  describe('Levels contract', () => {
    it('should_match_openapi_schema_when_get_levels_returns_200', async () => {
      api.givenUnauthenticated();

      await api.whenGet('/levels?gameId=hexa-fit&updatedAfter=2026-01-01T00:00:00.000Z');

      api.thenResponseMatchesOpenApiContract('get', '/levels', 200);
    });

    it('should_match_openapi_schema_when_get_levels_returns_400_for_endless_variant', async () => {
      api.givenUnauthenticated();

      await api.whenGet('/levels?gameId=hexa-lines');

      api.thenResponseMatchesOpenApiContract('get', '/levels', 400, 'GAME_HAS_NO_LEVELS');
    });

    it('should_match_openapi_schema_when_get_levels_returns_404_for_unknown_game', async () => {
      api.givenUnauthenticated();

      await api.whenGet('/levels?gameId=hexa-unknown');

      api.thenResponseMatchesOpenApiContract('get', '/levels', 404, 'GAME_NOT_FOUND');
    });

    it('should_match_openapi_schema_when_post_levels_returns_201_for_admin', async () => {
      api.givenAuthenticatedAsAdmin();
      const newLevel = api.validHexaSortLevelDocument({ number: 2, version: 1, seed: 2002 });

      await api.whenPost('/levels', newLevel);

      api.thenResponseMatchesOpenApiContract('post', '/levels', 201);
    });

    it('should_match_openapi_schema_when_post_levels_returns_400_for_invalid_level', async () => {
      api.givenAuthenticatedAsAdmin();

      await api.whenPost(
        '/levels',
        { formatVersion: 1, gameId: 'hexa-sort' },
        { expectValidRequest: false },
      );

      api.thenResponseMatchesOpenApiContract('post', '/levels', 400, 'VALIDATION_ERROR');
    });

    it('should_match_openapi_schema_when_post_levels_returns_401_without_token', async () => {
      api.givenUnauthenticated();
      const newLevel = api.validHexaSortLevelDocument({ number: 2, version: 1, seed: 2002 });

      await api.whenPost('/levels', newLevel);

      api.thenResponseMatchesOpenApiContract('post', '/levels', 401, 'UNAUTHORIZED');
    });

    it('should_match_openapi_schema_when_post_levels_returns_403_for_player', async () => {
      await api.givenRegisteredPlayer({
        email: 'player@example.com',
        username: 'hexa_player',
        password: 'correct horse battery staple',
      });
      const newLevel = api.validHexaSortLevelDocument({ number: 2, version: 1, seed: 2002 });

      await api.whenPost('/levels', newLevel);

      api.thenResponseMatchesOpenApiContract('post', '/levels', 403, 'FORBIDDEN');
    });

    it('should_match_openapi_schema_when_post_levels_returns_409_on_duplicate', async () => {
      api.givenAuthenticatedAsAdmin();
      const duplicateLevel = api.validHexaSortLevelDocument({ number: 1, version: 1, seed: 2099 });

      await api.whenPost('/levels', duplicateLevel);

      api.thenResponseMatchesOpenApiContract('post', '/levels', 409, 'LEVEL_ALREADY_EXISTS');
    });

    it('should_match_openapi_schema_when_put_level_returns_200_for_admin', async () => {
      api.givenAuthenticatedAsAdmin();
      const updatedLevel = api.validHexaFitLevelDocument({ number: 1, version: 3 });

      await api.whenPut('/levels/hexa-fit-001', updatedLevel);

      api.thenResponseMatchesOpenApiContract('put', '/levels/{levelId}', 200);
    });

    it('should_match_openapi_schema_when_put_level_returns_400_on_level_id_mismatch', async () => {
      api.givenAuthenticatedAsAdmin();
      const mismatchedLevel = api.validHexaFitLevelDocument({ number: 2, version: 3 });

      await api.whenPut('/levels/hexa-fit-001', mismatchedLevel);

      api.thenResponseMatchesOpenApiContract('put', '/levels/{levelId}', 400, 'VALIDATION_ERROR');
    });

    it('should_match_openapi_schema_when_put_level_returns_401_without_token', async () => {
      api.givenUnauthenticated();
      const updatedLevel = api.validHexaFitLevelDocument({ number: 1, version: 3 });

      await api.whenPut('/levels/hexa-fit-001', updatedLevel);

      api.thenResponseMatchesOpenApiContract('put', '/levels/{levelId}', 401, 'UNAUTHORIZED');
    });

    it('should_match_openapi_schema_when_put_level_returns_403_for_player', async () => {
      await api.givenRegisteredPlayer({
        email: 'player@example.com',
        username: 'hexa_player',
        password: 'correct horse battery staple',
      });
      const updatedLevel = api.validHexaFitLevelDocument({ number: 1, version: 3 });

      await api.whenPut('/levels/hexa-fit-001', updatedLevel);

      api.thenResponseMatchesOpenApiContract('put', '/levels/{levelId}', 403, 'FORBIDDEN');
    });

    it('should_match_openapi_schema_when_put_level_returns_404_for_missing_level', async () => {
      api.givenAuthenticatedAsAdmin();
      const missingLevel = api.validHexaFitLevelDocument({ number: 99, version: 2 });

      await api.whenPut('/levels/hexa-fit-099', missingLevel);

      api.thenResponseMatchesOpenApiContract('put', '/levels/{levelId}', 404, 'LEVEL_NOT_FOUND');
    });

    it('should_match_openapi_schema_when_put_level_returns_409_for_non_greater_version', async () => {
      api.givenAuthenticatedAsAdmin();
      const staleLevel = api.validHexaFitLevelDocument({ number: 1, version: 2 });

      await api.whenPut('/levels/hexa-fit-001', staleLevel);

      api.thenResponseMatchesOpenApiContract(
        'put',
        '/levels/{levelId}',
        409,
        'LEVEL_VERSION_NOT_GREATER',
      );
    });
  });

  describe('Progress contract', () => {
    it('should_match_openapi_schema_when_put_progress_sync_returns_200_for_endless_pull_only', async () => {
      await api.givenRegisteredPlayer({
        email: 'player@example.com',
        username: 'hexa_master',
        password: 'correct horse battery staple',
      });

      await api.whenPut('/progress/sync', { gameId: 'hexa-lines' });

      api.thenResponseMatchesOpenApiContract('put', '/progress/sync', 200);
    });

    it('should_match_openapi_schema_when_put_progress_sync_returns_200_for_endless_submit', async () => {
      await api.givenRegisteredPlayer({
        email: 'player@example.com',
        username: 'hexa_master',
        password: 'correct horse battery staple',
      });

      await api.whenPut('/progress/sync', {
        gameId: 'hexa-lines',
        stats: { score: 4250 },
        achievedAt: '2026-11-28T17:40:00.000Z',
      });

      api.thenResponseMatchesOpenApiContract('put', '/progress/sync', 200);
    });

    it('should_match_openapi_schema_when_put_progress_sync_returns_200_for_hexa_fit', async () => {
      await api.givenRegisteredPlayer({
        email: 'player@example.com',
        username: 'hexa_master',
        password: 'correct horse battery staple',
      });

      await api.whenPut('/progress/sync', {
        gameId: 'hexa-fit',
        levels: [
          {
            levelId: 'hexa-fit-001',
            stats: { stars: 3, moves: 4, seconds: 22 },
            achievedAt: '2026-11-28T16:10:00.000Z',
          },
        ],
      });

      api.thenResponseMatchesOpenApiContract('put', '/progress/sync', 200);
    });

    it('should_match_openapi_schema_when_put_progress_sync_returns_200_for_hexa_sort', async () => {
      await api.givenRegisteredPlayer({
        email: 'player@example.com',
        username: 'hexa_master',
        password: 'correct horse battery staple',
      });

      await api.whenPut('/progress/sync', {
        gameId: 'hexa-sort',
        levels: [
          {
            levelId: 'hexa-sort-001',
            stats: { stars: 3, moves: 10, score: 130 },
            achievedAt: '2026-11-28T16:25:00.000Z',
          },
        ],
      });

      api.thenResponseMatchesOpenApiContract('put', '/progress/sync', 200);
    });

    it('should_match_openapi_schema_when_put_progress_sync_returns_400_on_future_timestamp', async () => {
      await api.givenRegisteredPlayer({
        email: 'player@example.com',
        username: 'hexa_master',
        password: 'correct horse battery staple',
      });

      await api.whenPut('/progress/sync', {
        gameId: 'hexa-lines',
        stats: { score: 4250 },
        achievedAt: '2026-11-28T18:10:00.000Z',
      });

      api.thenResponseMatchesOpenApiContract('put', '/progress/sync', 400, 'VALIDATION_ERROR');
    });

    it('should_match_openapi_schema_when_put_progress_sync_returns_401_without_token', async () => {
      api.givenUnauthenticated();

      await api.whenPut('/progress/sync', { gameId: 'hexa-lines' });

      api.thenResponseMatchesOpenApiContract('put', '/progress/sync', 401, 'UNAUTHORIZED');
    });

    it('should_match_openapi_schema_when_put_progress_sync_returns_404_for_unknown_level', async () => {
      await api.givenRegisteredPlayer({
        email: 'player@example.com',
        username: 'hexa_master',
        password: 'correct horse battery staple',
      });

      await api.whenPut('/progress/sync', {
        gameId: 'hexa-fit',
        levels: [
          {
            levelId: 'hexa-fit-999',
            stats: { stars: 3, moves: 4, seconds: 22 },
            achievedAt: '2026-11-28T16:10:00.000Z',
          },
        ],
      });

      api.thenResponseMatchesOpenApiContract('put', '/progress/sync', 404, 'LEVEL_NOT_FOUND');
    });

    it('should_match_openapi_schema_when_get_progress_returns_200_with_mixed_variants', async () => {
      await api.givenRegisteredPlayer({
        email: 'player@example.com',
        username: 'hexa_master',
        password: 'correct horse battery staple',
      });
      await api.givenSyncedProgress({
        gameId: 'hexa-lines',
        stats: { score: 4250 },
        achievedAt: '2026-11-27T15:30:00.000Z',
      });
      await api.givenSyncedProgress({
        gameId: 'hexa-fit',
        levels: [
          {
            levelId: 'hexa-fit-001',
            stats: { stars: 3, moves: 4, seconds: 22 },
            achievedAt: '2026-11-28T16:10:00.000Z',
          },
        ],
      });
      await api.givenSyncedProgress({
        gameId: 'hexa-sort',
        levels: [
          {
            levelId: 'hexa-sort-001',
            stats: { stars: 3, moves: 10, score: 130 },
            achievedAt: '2026-11-28T16:25:00.000Z',
          },
        ],
      });

      await api.whenGet('/progress');

      api.thenResponseMatchesOpenApiContract('get', '/progress', 200);
    });

    it('should_match_openapi_schema_when_get_progress_returns_400_on_unknown_query_param', async () => {
      await api.givenRegisteredPlayer({
        email: 'player@example.com',
        username: 'hexa_master',
        password: 'correct horse battery staple',
      });

      await api.whenGet('/progress?extra=1');

      api.thenResponseMatchesOpenApiContract('get', '/progress', 400, 'VALIDATION_ERROR');
    });

    it('should_match_openapi_schema_when_get_progress_returns_401_without_token', async () => {
      api.givenUnauthenticated();

      await api.whenGet('/progress');

      api.thenResponseMatchesOpenApiContract('get', '/progress', 401, 'UNAUTHORIZED');
    });

    it('should_match_openapi_schema_when_get_progress_returns_404_for_unknown_game', async () => {
      await api.givenRegisteredPlayer({
        email: 'player@example.com',
        username: 'hexa_master',
        password: 'correct horse battery staple',
      });

      await api.whenGet('/progress?gameId=hexa-unknown');

      api.thenResponseMatchesOpenApiContract('get', '/progress', 404, 'GAME_NOT_FOUND');
    });
  });

  describe('Leaderboards contract', () => {
    it('should_match_openapi_schema_when_get_global_leaderboard_returns_200_for_endless', async () => {
      await api.givenRegisteredPlayer({
        email: 'player@example.com',
        username: 'hexa_master',
        password: 'correct horse battery staple',
      });
      await api.givenSyncedProgress({
        gameId: 'hexa-lines',
        stats: { score: 12480 },
        achievedAt: '2026-11-26T14:20:00.000Z',
      });
      api.givenUnauthenticated();

      await api.whenGet('/leaderboards/hexa-lines?limit=10&offset=0');

      api.thenResponseMatchesOpenApiContract('get', '/leaderboards/{gameId}', 200);
    });

    it('should_match_openapi_schema_when_get_global_leaderboard_returns_200_for_hexa_fit', async () => {
      await api.givenRegisteredPlayer({
        email: 'player@example.com',
        username: 'hexa_master',
        password: 'correct horse battery staple',
      });
      await api.givenSyncedProgress({
        gameId: 'hexa-fit',
        levels: [
          {
            levelId: 'hexa-fit-001',
            stats: { stars: 3, moves: 4, seconds: 22 },
            achievedAt: '2026-11-28T16:10:00.000Z',
          },
        ],
      });
      api.givenUnauthenticated();

      await api.whenGet('/leaderboards/hexa-fit');

      api.thenResponseMatchesOpenApiContract('get', '/leaderboards/{gameId}', 200);
    });

    it('should_match_openapi_schema_when_get_global_leaderboard_returns_200_for_hexa_sort', async () => {
      await api.givenRegisteredPlayer({
        email: 'player@example.com',
        username: 'hexa_master',
        password: 'correct horse battery staple',
      });
      await api.givenSyncedProgress({
        gameId: 'hexa-sort',
        levels: [
          {
            levelId: 'hexa-sort-001',
            stats: { stars: 3, moves: 10, score: 130 },
            achievedAt: '2026-11-28T16:25:00.000Z',
          },
        ],
      });
      api.givenUnauthenticated();

      await api.whenGet('/leaderboards/hexa-sort');

      api.thenResponseMatchesOpenApiContract('get', '/leaderboards/{gameId}', 200);
    });

    it('should_match_openapi_schema_when_get_global_leaderboard_returns_400', async () => {
      api.givenUnauthenticated();

      await api.whenGet('/leaderboards/hexa-lines?limit=999');

      api.thenResponseMatchesOpenApiContract(
        'get',
        '/leaderboards/{gameId}',
        400,
        'VALIDATION_ERROR',
      );
    });

    it('should_match_openapi_schema_when_get_global_leaderboard_returns_404', async () => {
      api.givenUnauthenticated();

      await api.whenGet('/leaderboards/hexa-unknown');

      api.thenResponseMatchesOpenApiContract(
        'get',
        '/leaderboards/{gameId}',
        404,
        'GAME_NOT_FOUND',
      );
    });

    it('should_match_openapi_schema_when_get_level_leaderboard_returns_200_for_hexa_fit', async () => {
      await api.givenRegisteredPlayer({
        email: 'player@example.com',
        username: 'hexa_master',
        password: 'correct horse battery staple',
      });
      await api.givenSyncedProgress({
        gameId: 'hexa-fit',
        levels: [
          {
            levelId: 'hexa-fit-001',
            stats: { stars: 3, moves: 4, seconds: 22 },
            achievedAt: '2026-11-28T16:10:00.000Z',
          },
        ],
      });
      api.givenUnauthenticated();

      await api.whenGet('/leaderboards/hexa-fit/levels/hexa-fit-001?limit=10&offset=0');

      api.thenResponseMatchesOpenApiContract('get', '/leaderboards/{gameId}/levels/{levelId}', 200);
    });

    it('should_match_openapi_schema_when_get_level_leaderboard_returns_200_for_hexa_sort', async () => {
      await api.givenRegisteredPlayer({
        email: 'player@example.com',
        username: 'hexa_master',
        password: 'correct horse battery staple',
      });
      await api.givenSyncedProgress({
        gameId: 'hexa-sort',
        levels: [
          {
            levelId: 'hexa-sort-001',
            stats: { stars: 3, moves: 10, score: 130 },
            achievedAt: '2026-11-28T16:25:00.000Z',
          },
        ],
      });
      api.givenUnauthenticated();

      await api.whenGet('/leaderboards/hexa-sort/levels/hexa-sort-001');

      api.thenResponseMatchesOpenApiContract('get', '/leaderboards/{gameId}/levels/{levelId}', 200);
    });

    it('should_match_openapi_schema_when_get_level_leaderboard_returns_400', async () => {
      api.givenUnauthenticated();

      await api.whenGet('/leaderboards/hexa-lines/levels/hexa-fit-001');

      api.thenResponseMatchesOpenApiContract(
        'get',
        '/leaderboards/{gameId}/levels/{levelId}',
        400,
        'GAME_HAS_NO_LEVELS',
      );
    });

    it('should_match_openapi_schema_when_get_level_leaderboard_returns_404', async () => {
      api.givenUnauthenticated();

      await api.whenGet('/leaderboards/hexa-fit/levels/hexa-fit-999');

      api.thenResponseMatchesOpenApiContract(
        'get',
        '/leaderboards/{gameId}/levels/{levelId}',
        404,
        'LEVEL_NOT_FOUND',
      );
    });
  });
});
