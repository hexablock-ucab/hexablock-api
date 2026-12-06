import { RegisterUseCaseTestApi } from '../../support/accounts/register-use-case.test-api';

describe('RegisterUseCase', () => {
  it('should_register_player_hash_password_and_issue_token_when_payload_is_valid', async () => {
    const api = RegisterUseCaseTestApi.create()
      .givenGeneratedUserId('550e8400-e29b-41d4-a716-446655440000')
      .givenFixedTime('2026-12-01T12:00:00.000Z');

    await api.whenRegisterIsExecuted({
      email: '  Player@Example.COM ',
      username: 'Hexa_Master',
      password: 'correct horse battery staple',
    });

    api.thenPlayerAccountWasRegisteredAndSignedIn({
      userId: '550e8400-e29b-41d4-a716-446655440000',
      email: 'player@example.com',
      username: 'Hexa_Master',
      createdAtIso: '2026-12-01T12:00:00.000Z',
    });
  });

  it('should_reject_registration_with_email_taken_when_email_is_already_registered', async () => {
    const api = RegisterUseCaseTestApi.create().givenExistingAccount({
      email: 'player@example.com',
      username: 'ExistingPlayer',
    });

    await api.whenRegisterIsExecuted({
      email: 'PLAYER@example.com',
      username: 'NewPlayer',
      password: 'correct horse battery staple',
    });

    api.thenDomainErrorWasThrown('EMAIL_TAKEN', ['email']);
    api.thenNoAccountWasPersisted(1);
  });

  it('should_reject_registration_with_username_taken_when_username_matches_in_different_case', async () => {
    const api = RegisterUseCaseTestApi.create().givenExistingAccount({
      email: 'first@example.com',
      username: 'Hexa_Master',
    });

    await api.whenRegisterIsExecuted({
      email: 'second@example.com',
      username: 'hexa_master',
      password: 'correct horse battery staple',
    });

    api.thenDomainErrorWasThrown('USERNAME_TAKEN', ['username']);
    api.thenNoAccountWasPersisted(1);
  });

  it('should_reject_registration_with_validation_error_when_password_is_shorter_than_12_chars', async () => {
    const api = RegisterUseCaseTestApi.create();

    await api.whenRegisterIsExecuted({
      email: 'player@example.com',
      username: 'Hexa_Master',
      password: 'too-short',
    });

    api.thenDomainErrorWasThrown('VALIDATION_ERROR', ['password']);
    api.thenNoAccountWasPersisted(0);
  });

  it('should_collect_all_field_errors_when_multiple_registration_fields_are_invalid', async () => {
    const api = RegisterUseCaseTestApi.create();

    await api.whenRegisterIsExecuted({
      email: 'invalid-email',
      username: 'x',
      password: 'short',
    });

    api.thenDomainErrorWasThrown('VALIDATION_ERROR', ['email', 'username', 'password']);
    api.thenNoAccountWasPersisted(0);
  });

  it('should_never_log_password_or_access_token_when_wrapped_with_aop_decorators', async () => {
    const rawPassword = 'super secret passphrase for logging check';
    const api = RegisterUseCaseTestApi.create().givenDecoratedWithLoggingAndResilience();

    await api.whenRegisterIsExecuted({
      email: 'player@example.com',
      username: 'Hexa_Master',
      password: rawPassword,
    });

    api.thenLogsContainNoSensitiveSecrets(rawPassword);
  });
});
