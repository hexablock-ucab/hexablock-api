import { AccountsEndpointTestApi } from '../support/accounts/accounts-endpoint.test-api';
import { PGliteTestDatabase } from '../support/pglite-database';

describe('Attempt limits of the authentication endpoints (e2e + PGlite)', () => {
  const INITIAL_TIME = '2026-12-01T12:00:00.000Z';
  const WRONG_PASSWORD = 'wrong passphrase twelve plus';
  let database: PGliteTestDatabase;
  let api: AccountsEndpointTestApi;

  beforeAll(async () => {
    database = await PGliteTestDatabase.start();
  }, 30_000);

  afterAll(async () => {
    await database.stop();
  });

  afterEach(async () => {
    await api.close();
  });

  it('should_return_429_too_many_requests_when_one_ip_exceeds_the_login_attempts', async () => {
    api = await AccountsEndpointTestApi.start(database, {
      initialTimestamp: INITIAL_TIME,
      authRateLimit: { ipLimit: 3, emailLimit: 100, windowSeconds: 600 },
    });
    await api.givenCleanTables();
    await api.whenLoginIsPosted({ email: 'one@example.com', password: WRONG_PASSWORD });
    await api.whenLoginIsPosted({ email: 'two@example.com', password: WRONG_PASSWORD });
    await api.whenLoginIsPosted({ email: 'three@example.com', password: WRONG_PASSWORD });

    await api.whenLoginIsPosted({ email: 'four@example.com', password: WRONG_PASSWORD });

    api.thenErrorEnvelopeWasReturned(429, 'TOO_MANY_REQUESTS');
  });

  it('should_return_429_too_many_requests_when_one_email_exceeds_the_login_attempts', async () => {
    api = await AccountsEndpointTestApi.start(database, {
      initialTimestamp: INITIAL_TIME,
      authRateLimit: { ipLimit: 100, emailLimit: 2, windowSeconds: 600 },
    });
    await api.givenCleanTables();
    await api.whenLoginIsPosted({ email: 'target@example.com', password: WRONG_PASSWORD });
    await api.whenLoginIsPosted({ email: ' Target@Example.com ', password: WRONG_PASSWORD });

    await api.whenLoginIsPosted({ email: 'target@example.com', password: WRONG_PASSWORD });

    api.thenErrorEnvelopeWasReturned(429, 'TOO_MANY_REQUESTS');
  });

  it('should_keep_answering_other_emails_when_one_email_is_blocked', async () => {
    api = await AccountsEndpointTestApi.start(database, {
      initialTimestamp: INITIAL_TIME,
      authRateLimit: { ipLimit: 100, emailLimit: 1, windowSeconds: 600 },
    });
    await api.givenCleanTables();
    await api.whenLoginIsPosted({ email: 'target@example.com', password: WRONG_PASSWORD });
    await api.whenLoginIsPosted({ email: 'target@example.com', password: WRONG_PASSWORD });

    await api.whenLoginIsPosted({ email: 'other@example.com', password: WRONG_PASSWORD });

    api.thenErrorEnvelopeWasReturned(401, 'INVALID_CREDENTIALS');
  });

  it('should_return_429_too_many_requests_when_one_ip_exceeds_the_registration_attempts', async () => {
    api = await AccountsEndpointTestApi.start(database, {
      initialTimestamp: INITIAL_TIME,
      authRateLimit: { ipLimit: 1, emailLimit: 100, windowSeconds: 600 },
    });
    await api.givenCleanTables();
    await api.whenRegisterIsPosted({
      email: 'first@example.com',
      username: 'First_Player',
      password: 'correct horse battery staple',
    });

    await api.whenRegisterIsPosted({
      email: 'second@example.com',
      username: 'Second_Player',
      password: 'correct horse battery staple',
    });

    api.thenErrorEnvelopeWasReturned(429, 'TOO_MANY_REQUESTS');
  });
});
