import { LoggingUseCaseTestApi } from '../../support/logging-use-case.test-api';

describe('LoggingUseCaseDecorator', () => {
  it('should_log_the_start_with_safe_metadata_before_the_outcome_when_use_case_is_called', async () => {
    const api = LoggingUseCaseTestApi.create()
      .givenUseCaseName('SyncProgressUseCase')
      .givenInnerSucceedsWith('merged');

    await api.whenExecutedWith({ gameId: 'sample-game', score: 1200 });

    api.thenStartLogged('SyncProgressUseCase', { gameId: 'sample-game', score: 1200 });
  });

  it('should_log_the_start_without_the_password_when_the_input_contains_one', async () => {
    const api = LoggingUseCaseTestApi.create()
      .givenUseCaseName('SignInUseCase')
      .givenInnerThrowsDomainError('INVALID_CREDENTIALS', 'Invalid credentials');
    const redacted = api.redactedMarker();

    await api.whenExecutedWith({
      email: 'player@example.com',
      password: 'placeholder-start-password-789',
    });

    api.thenStartLogged('SignInUseCase', { email: 'player@example.com', password: redacted });
    api.thenLoggedOutputContainsNoSensitiveValues(['placeholder-start-password-789']);
  });

  it('should_log_success_with_duration_and_safe_metadata_when_use_case_succeeds', async () => {
    const api = LoggingUseCaseTestApi.create()
      .givenUseCaseName('SyncProgressUseCase')
      .givenExecutionTakesMs(35)
      .givenInnerSucceedsWith('merged');

    await api.whenExecutedWith({ gameId: 'sample-game', score: 1200 });

    api.thenSucceededAndLogged('merged', 'SyncProgressUseCase', 35, {
      gameId: 'sample-game',
      score: 1200,
    });
  });

  it('should_log_failure_with_domain_error_code_and_duration_when_domain_error_is_thrown', async () => {
    const api = LoggingUseCaseTestApi.create()
      .givenUseCaseName('SignInUseCase')
      .givenExecutionTakesMs(18)
      .givenInnerThrowsDomainError('INVALID_CREDENTIALS', 'Invalid credentials');

    await api.whenExecutedWith({
      email: 'player@example.com',
      password: 'placeholder-test-password-123',
    });

    api.thenFailedAndLogged('SignInUseCase', 18, 'INVALID_CREDENTIALS');
    api.thenLoggedOutputContainsNoSensitiveValues(['placeholder-test-password-123']);
  });

  it('should_log_unexpected_error_code_without_leaking_message_when_unknown_error_is_thrown', async () => {
    const api = LoggingUseCaseTestApi.create()
      .givenUseCaseName('RegisterUseCase')
      .givenExecutionTakesMs(22)
      .givenInnerThrowsUnexpectedError('Failed with Bearer synthetic-leaked-token-999');

    await api.whenExecutedWith({
      email: 'player@example.com',
      password: 'placeholder-test-password-456',
    });

    api.thenFailedAndLogged('RegisterUseCase', 22, 'UNEXPECTED_ERROR');
    api.thenLoggedOutputContainsNoSensitiveValues([
      'synthetic-leaked-token-999',
      'placeholder-test-password-456',
    ]);
  });

  it('should_redact_sensitive_fields_recursively_when_input_contains_credentials_and_tokens', async () => {
    const api = LoggingUseCaseTestApi.create()
      .givenUseCaseName('RegisterUseCase')
      .givenExecutionTakesMs(12)
      .givenInnerSucceedsWith('registered');
    const redacted = api.redactedMarker();

    await api.whenExecutedWith({
      email: 'player@example.com',
      password: 'placeholder-password-value',
      passwordHash: 'placeholder-argon2-hash',
      token: 'synthetic-token-1',
      accessToken: 'synthetic-access-2',
      refreshToken: 'synthetic-refresh-3',
      authorization: 'Bearer synthetic-auth-4',
      secret: 'synthetic-secret-5',
      cookie: 'session=synthetic-cookie-6',
      nested: {
        api_key: 'synthetic-api-key-7',
        gameId: 'sample-game',
      },
    });

    api.thenSuccessMetadataIs({
      email: 'player@example.com',
      password: redacted,
      passwordHash: redacted,
      token: redacted,
      accessToken: redacted,
      refreshToken: redacted,
      authorization: redacted,
      secret: redacted,
      cookie: redacted,
      nested: {
        api_key: redacted,
        gameId: 'sample-game',
      },
    });
    api.thenLoggedOutputContainsNoSensitiveValues([
      'placeholder-password-value',
      'placeholder-argon2-hash',
      'synthetic-token-1',
      'synthetic-access-2',
      'synthetic-refresh-3',
      'synthetic-auth-4',
      'synthetic-secret-5',
      'synthetic-cookie-6',
      'synthetic-api-key-7',
    ]);
  });

  it('should_redact_bearer_values_and_collections_when_input_contains_nested_structures', async () => {
    const api = LoggingUseCaseTestApi.create()
      .givenUseCaseName('AuditUseCase')
      .givenExecutionTakesMs(10)
      .givenInnerSucceedsWith('ok');
    const redacted = api.redactedMarker();
    const headerMap = new Map<string, unknown>([
      ['Authorization', 'Bearer map-token-value'],
      ['traceId', 'trace-123'],
    ]);
    const tags = new Set<string>(['public', 'Bearer set-token-value']);

    await api.whenExecutedWith({
      createdAt: new Date('2026-12-03T12:00:00.000Z'),
      headers: headerMap,
      tags,
      items: ['Bearer array-token-value', { password: 'nested-array-password', ok: true }],
    });

    api.thenSuccessMetadataIs({
      createdAt: '2026-12-03T12:00:00.000Z',
      headers: {
        Authorization: redacted,
        traceId: 'trace-123',
      },
      tags: ['public', redacted],
      items: [redacted, { password: redacted, ok: true }],
    });
    api.thenLoggedOutputContainsNoSensitiveValues([
      'map-token-value',
      'set-token-value',
      'array-token-value',
      'nested-array-password',
    ]);
  });

  it('should_handle_circular_references_safely_when_input_is_self_referential', async () => {
    const api = LoggingUseCaseTestApi.create()
      .givenUseCaseName('InspectUseCase')
      .givenExecutionTakesMs(5)
      .givenInnerSucceedsWith('ok');
    const payload: Record<string, unknown> = { gameId: 'sample-game' };
    payload.self = payload;

    await api.whenExecutedWith(payload);

    api.thenSuccessMetadataIs({
      gameId: 'sample-game',
      self: '[CIRCULAR]',
    });
  });

  it('should_use_custom_metadata_extractor_and_still_redact_sensitive_keys_when_configured', async () => {
    const api = LoggingUseCaseTestApi.create<{ gameId: string; secret: string }>()
      .givenUseCaseName('CustomMetaUseCase')
      .givenExecutionTakesMs(7)
      .givenInnerSucceedsWith('ok')
      .givenMetadataExtractor((input) => ({
        gameId: input.gameId,
        secret: input.secret,
      }));
    const redacted = api.redactedMarker();

    await api.whenExecutedWith({ gameId: 'sample-game', secret: 'must-not-appear' });

    api.thenSucceededAndLogged('ok', 'CustomMetaUseCase', 7, {
      gameId: 'sample-game',
      secret: redacted,
    });
    api.thenLoggedOutputContainsNoSensitiveValues(['must-not-appear']);
  });

  it('should_omit_metadata_when_input_is_primitive_or_absent', async () => {
    const api = LoggingUseCaseTestApi.create<void>()
      .givenUseCaseName('ListGamesUseCase')
      .givenExecutionTakesMs(4)
      .givenInnerSucceedsWith('games');

    await api.whenExecutedWith(undefined);

    api.thenSucceededAndLogged('games', 'ListGamesUseCase', 4, undefined);
  });
});
