import { AccountsEndpointTestApi } from '../support/accounts/accounts-endpoint.test-api';
import { PGliteTestDatabase } from '../support/pglite-database';

describe('Accounts endpoints, PrismaUserRepository, and JwtAuthGuard (e2e + PGlite)', () => {
  const INITIAL_TIME = '2026-12-01T12:00:00.000Z';
  let database: PGliteTestDatabase;
  let api: AccountsEndpointTestApi;

  beforeAll(async () => {
    database = await PGliteTestDatabase.start();
    api = await AccountsEndpointTestApi.start(database, {
      initialTimestamp: INITIAL_TIME,
      jwtExpiresInSeconds: 604_800,
    });
  }, 30_000);

  afterAll(async () => {
    if (api) {
      await api.close();
    }
    if (database) {
      await database.stop();
    }
  });

  beforeEach(async () => {
    await api.givenCleanTables();
    api.givenClockAt(INITIAL_TIME);
  });

  it('should_register_new_player_with_argon2id_hash_and_jwt_when_request_is_valid', async () => {
    const rawPassword = 'correct horse battery staple';

    await api.whenRegisterIsPosted({
      email: '  Player@Example.COM ',
      username: 'Hexa_Master',
      password: rawPassword,
    });

    await api.thenRegistrationSucceededWithArgon2Hash({
      email: 'player@example.com',
      username: 'Hexa_Master',
      rawPassword,
      timestamp: INITIAL_TIME,
    });
  });

  it('should_return_409_email_taken_when_registering_duplicate_email', async () => {
    await api.givenRegisteredUser({
      email: 'player@example.com',
      username: 'FirstPlayer',
      password: 'correct horse battery staple',
    });

    await api.whenRegisterIsPosted({
      email: 'PLAYER@example.com',
      username: 'SecondPlayer',
      password: 'another valid passphrase',
    });

    api.thenErrorEnvelopeWasReturned(409, 'EMAIL_TAKEN', ['email']);
  });

  it('should_return_409_username_taken_when_registering_duplicate_username_in_different_case', async () => {
    await api.givenRegisteredUser({
      email: 'first@example.com',
      username: 'Hexa_Master',
      password: 'correct horse battery staple',
    });

    await api.whenRegisterIsPosted({
      email: 'second@example.com',
      username: 'hexa_master',
      password: 'another valid passphrase',
    });

    api.thenErrorEnvelopeWasReturned(409, 'USERNAME_TAKEN', ['username']);
  });

  it('should_return_400_validation_error_when_register_payload_includes_disallowed_role_field', async () => {
    const body = {
      email: 'player@example.com',
      username: 'Hexa_Master',
      password: 'correct horse battery staple',
      role: 'ADMIN',
    };

    await api.whenRegisterIsPosted(body);

    api.thenErrorEnvelopeWasReturned(400, 'VALIDATION_ERROR', ['role']);
  });

  it('should_return_400_validation_error_when_register_password_is_shorter_than_12_chars', async () => {
    const body = {
      email: 'player@example.com',
      username: 'Hexa_Master',
      password: 'short-pass',
    };

    await api.whenRegisterIsPosted(body);

    api.thenErrorEnvelopeWasReturned(400, 'VALIDATION_ERROR', ['password']);
  });

  it('should_return_200_and_jwt_when_logging_in_with_valid_credentials', async () => {
    await api.givenRegisteredUser({
      email: 'player@example.com',
      username: 'Hexa_Master',
      password: 'correct horse battery staple',
    });

    await api.whenLoginIsPosted({
      email: 'PLAYER@Example.com',
      password: 'correct horse battery staple',
    });

    api.thenLoginSucceeded({
      email: 'player@example.com',
      username: 'Hexa_Master',
      role: 'PLAYER',
      timestamp: INITIAL_TIME,
    });
  });

  it('should_return_401_invalid_credentials_when_login_password_is_wrong', async () => {
    await api.givenRegisteredUser({
      email: 'player@example.com',
      username: 'Hexa_Master',
      password: 'correct horse battery staple',
    });

    await api.whenLoginIsPosted({
      email: 'player@example.com',
      password: 'wrong passphrase twelve plus',
    });

    api.thenErrorEnvelopeWasReturned(401, 'INVALID_CREDENTIALS');
  });

  it('should_return_401_invalid_credentials_when_login_email_does_not_exist', async () => {
    const credentials = {
      email: 'unknown@example.com',
      password: 'correct horse battery staple',
    };

    await api.whenLoginIsPosted(credentials);

    api.thenErrorEnvelopeWasReturned(401, 'INVALID_CREDENTIALS');
  });

  it('should_allow_protected_route_when_valid_bearer_jwt_is_sent', async () => {
    await api.givenRegisteredUser({
      email: 'player@example.com',
      username: 'Hexa_Master',
      password: 'correct horse battery staple',
    });

    await api.whenProtectedRouteIsRequestedWithLastToken();

    api.thenProtectedRouteReturnedAuthenticatedActor('PLAYER');
  });

  it('should_return_401_unauthorized_when_bearer_token_is_missing', async () => {
    const noHeader = undefined;

    await api.whenProtectedRouteIsRequested(noHeader);

    api.thenErrorEnvelopeWasReturned(401, 'UNAUTHORIZED');
  });

  it('should_return_401_unauthorized_when_bearer_token_is_malformed', async () => {
    const malformedHeader = 'Bearer not-a-valid-jwt-token';

    await api.whenProtectedRouteIsRequested(malformedHeader);

    api.thenErrorEnvelopeWasReturned(401, 'UNAUTHORIZED');
  });

  it('should_return_401_unauthorized_when_bearer_token_is_expired', async () => {
    await api.givenRegisteredUser({
      email: 'player@example.com',
      username: 'Hexa_Master',
      password: 'correct horse battery staple',
    });
    api.givenClockAt('2026-12-10T12:00:00.000Z');

    await api.whenProtectedRouteIsRequestedWithLastToken();

    api.thenErrorEnvelopeWasReturned(401, 'UNAUTHORIZED');
  });

  it('should_return_401_unauthorized_when_authorization_scheme_is_basic', async () => {
    const basicHeader = 'Basic dXNlcjpwYXNz';

    await api.whenProtectedRouteIsRequested(basicHeader);

    api.thenErrorEnvelopeWasReturned(401, 'UNAUTHORIZED');
  });

  it('should_return_401_unauthorized_when_signed_token_has_unknown_role', async () => {
    api.givenSignedBearerTokenWithClaims({
      sub: '550e8400-e29b-41d4-a716-446655440000',
      role: 'SUPERUSER',
    });

    await api.whenProtectedRouteIsRequestedWithLastToken();

    api.thenErrorEnvelopeWasReturned(401, 'UNAUTHORIZED');
  });

  it('should_return_401_unauthorized_when_signed_token_has_non_uuid_subject', async () => {
    api.givenSignedBearerTokenWithClaims({
      sub: 'not-a-uuid',
      role: 'PLAYER',
    });

    await api.whenProtectedRouteIsRequestedWithLastToken();

    api.thenErrorEnvelopeWasReturned(401, 'UNAUTHORIZED');
  });

  it('should_return_401_unauthorized_when_token_is_signed_with_another_secret', async () => {
    api.givenBearerTokenSignedWithAnotherSecret({
      sub: '550e8400-e29b-41d4-a716-446655440000',
      role: 'PLAYER',
    });

    await api.whenProtectedRouteIsRequestedWithLastToken();

    api.thenErrorEnvelopeWasReturned(401, 'UNAUTHORIZED');
  });

  it('should_map_postgres_unique_email_constraint_to_email_taken_when_repository_saves_duplicate', async () => {
    await api.givenRegisteredUser({
      email: 'race@example.com',
      username: 'RaceOne',
      password: 'correct horse battery staple',
    });

    await api.whenDuplicateAccountIsSavedDirectlyToRepository({
      userId: '880e8400-e29b-41d4-a716-446655440008',
      email: 'race@example.com',
      username: 'RaceTwo',
    });

    api.thenRepositoryThrewDomainError('EMAIL_TAKEN');
  });

  it('should_map_postgres_lower_username_index_to_username_taken_when_repository_saves_duplicate_case', async () => {
    await api.givenRegisteredUser({
      email: 'first@example.com',
      username: 'RaceUser',
      password: 'correct horse battery staple',
    });

    await api.whenDuplicateAccountIsSavedDirectlyToRepository({
      userId: '990e8400-e29b-41d4-a716-446655440009',
      email: 'second@example.com',
      username: 'raceuser',
    });

    api.thenRepositoryThrewDomainError('USERNAME_TAKEN');
  });

  it('should_resolve_batch_display_usernames_from_pglite_when_find_usernames_use_case_runs', async () => {
    const firstId = await api.givenRegisteredUser({
      email: 'first@example.com',
      username: 'Hexa_Master',
      password: 'correct horse battery staple',
    });
    const secondId = await api.givenRegisteredUser({
      email: 'second@example.com',
      username: 'PuzzlePro',
      password: 'another valid passphrase',
    });

    await api.whenFindUsernamesUseCaseIsExecuted([
      firstId,
      secondId,
      'aa0e8400-e29b-41d4-a716-44665544000a',
    ]);

    api.thenUsernamesMapMatches([
      [firstId, 'Hexa_Master'],
      [secondId, 'PuzzlePro'],
    ]);
  });

  it('should_return_400_with_a_fixed_message_when_the_json_body_is_malformed', async () => {
    await api.whenRawJsonIsPosted('/api/v1/auth/login', '{bad json');

    api.thenErrorEnvelopeWasReturned(400, 'VALIDATION_ERROR');
    api.thenErrorMessageIs('Malformed JSON body');
  });

  it('should_return_413_payload_too_large_when_the_body_exceeds_the_limit', async () => {
    const oversized = JSON.stringify({ email: 'player@example.com', padding: 'x'.repeat(200_000) });

    await api.whenRawJsonIsPosted('/api/v1/auth/login', oversized);

    api.thenErrorEnvelopeWasReturned(413, 'PAYLOAD_TOO_LARGE');
  });
});
