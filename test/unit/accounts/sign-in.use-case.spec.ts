import { SignInUseCaseTestApi } from '../../support/accounts/sign-in-use-case.test-api';

describe('SignInUseCase', () => {
  it('should_issue_token_for_player_when_email_and_password_match', async () => {
    const api = SignInUseCaseTestApi.create().givenRegisteredPlayer({
      userId: '550e8400-e29b-41d4-a716-446655440000',
      email: 'player@example.com',
      username: 'Hexa_Master',
      password: 'correct horse battery staple',
    });

    await api.whenSignInIsExecuted({
      email: '  PLAYER@Example.COM ',
      password: 'correct horse battery staple',
    });

    api.thenSignInSucceededFor({
      userId: '550e8400-e29b-41d4-a716-446655440000',
      email: 'player@example.com',
      username: 'Hexa_Master',
      role: 'PLAYER',
    });
  });

  it('should_issue_admin_token_when_admin_credentials_match', async () => {
    const api = SignInUseCaseTestApi.create().givenRegisteredAdmin({
      userId: '660e8400-e29b-41d4-a716-446655440001',
      email: 'admin@example.com',
      username: 'HexaAdmin',
      password: 'admin passphrase twelve plus',
    });

    await api.whenSignInIsExecuted({
      email: 'admin@example.com',
      password: 'admin passphrase twelve plus',
    });

    api.thenSignInSucceededFor({
      userId: '660e8400-e29b-41d4-a716-446655440001',
      email: 'admin@example.com',
      username: 'HexaAdmin',
      role: 'ADMIN',
    });
  });

  it('should_throw_invalid_credentials_when_email_is_unknown', async () => {
    const api = SignInUseCaseTestApi.create().givenRegisteredPlayer({
      email: 'player@example.com',
      password: 'correct horse battery staple',
    });

    await api.whenSignInIsExecuted({
      email: 'missing@example.com',
      password: 'correct horse battery staple',
    });

    api.thenInvalidCredentialsErrorWasThrown();
  });

  it('should_verify_the_password_against_a_decoy_hash_when_email_is_unknown', async () => {
    const api = SignInUseCaseTestApi.create();

    await api.whenSignInIsExecuted({
      email: 'missing@example.com',
      password: 'correct horse battery staple',
    });

    api.thenInvalidCredentialsErrorWasThrown();
    api.thenPasswordWasVerifiedAgainstTheDecoyHash('correct horse battery staple');
  });

  it('should_not_use_the_decoy_hash_when_the_account_exists', async () => {
    const api = SignInUseCaseTestApi.create().givenRegisteredPlayer({
      email: 'player@example.com',
      password: 'correct horse battery staple',
    });

    await api.whenSignInIsExecuted({
      email: 'player@example.com',
      password: 'wrong passphrase twelve plus',
    });

    api.thenInvalidCredentialsErrorWasThrown();
    api.thenNoDecoyVerificationWasNeeded();
  });

  it('should_throw_same_invalid_credentials_error_when_password_is_wrong', async () => {
    const api = SignInUseCaseTestApi.create().givenRegisteredPlayer({
      email: 'player@example.com',
      password: 'correct horse battery staple',
    });

    await api.whenSignInIsExecuted({
      email: 'player@example.com',
      password: 'wrong passphrase twelve plus',
    });

    api.thenInvalidCredentialsErrorWasThrown();
  });

  it('should_throw_validation_error_when_login_email_or_password_format_is_invalid', async () => {
    const api = SignInUseCaseTestApi.create();

    await api.whenSignInIsExecuted({
      email: 'not-an-email',
      password: 'short',
    });

    api.thenValidationErrorWasThrownForFields(['email', 'password']);
  });

  it('should_never_log_password_or_access_token_when_sign_in_is_decorated', async () => {
    const rawPassword = 'correct horse battery staple';
    const api = SignInUseCaseTestApi.create()
      .givenRegisteredPlayer({
        email: 'player@example.com',
        password: rawPassword,
      })
      .givenDecoratedWithLoggingAndResilience();

    await api.whenSignInIsExecuted({
      email: 'player@example.com',
      password: rawPassword,
    });

    api.thenLogsContainNoSensitiveSecrets(rawPassword);
  });
});
