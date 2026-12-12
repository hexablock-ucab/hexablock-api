import { JwtAuthGuardTestApi } from '../../support/accounts/jwt-auth-guard.test-api';

const THIRTY_TWO_BYTE_SECRET = 'a'.repeat(32);

describe('JwtAuthGuard and JwtTokenIssuer', () => {
  it('should_attach_authenticated_player_to_request_when_bearer_token_is_valid', async () => {
    const userId = '550e8400-e29b-41d4-a716-446655440000';
    const api = await JwtAuthGuardTestApi.create().givenIssuedBearerTokenForPlayer(userId);

    await api.whenGuardEvaluatesRequest();

    api.thenRequestIsAuthenticatedAs(userId, 'PLAYER');
  });

  it('should_attach_authenticated_admin_to_request_when_admin_bearer_token_is_valid', async () => {
    const userId = '660e8400-e29b-41d4-a716-446655440001';
    const api = await JwtAuthGuardTestApi.create().givenIssuedBearerTokenForAdmin(userId);

    await api.whenGuardEvaluatesRequest();

    api.thenRequestIsAuthenticatedAs(userId, 'ADMIN');
  });

  it('should_throw_unauthorized_when_authorization_header_is_missing', async () => {
    const api = JwtAuthGuardTestApi.create().givenAuthorizationHeader(undefined);

    await api.whenGuardEvaluatesRequest();

    api.thenUnauthorizedErrorWasThrown();
  });

  it('should_throw_unauthorized_when_authorization_scheme_is_not_bearer', async () => {
    const api = JwtAuthGuardTestApi.create().givenAuthorizationHeader('Basic dXNlcjpwYXNz');

    await api.whenGuardEvaluatesRequest();

    api.thenUnauthorizedErrorWasThrown();
  });

  it('should_throw_unauthorized_when_bearer_token_is_malformed', async () => {
    const api = JwtAuthGuardTestApi.create().givenAuthorizationHeader('Bearer not-a-jwt');

    await api.whenGuardEvaluatesRequest();

    api.thenUnauthorizedErrorWasThrown();
  });

  it('should_throw_unauthorized_when_bearer_token_is_expired', async () => {
    const userId = '550e8400-e29b-41d4-a716-446655440000';
    const api = await JwtAuthGuardTestApi.create()
      .givenTokenExpiresInSeconds(60)
      .givenVerifyTime('2026-12-01T12:05:00.000Z')
      .givenIssuedBearerTokenForPlayer(userId);

    await api.whenGuardEvaluatesRequest();

    api.thenUnauthorizedErrorWasThrown();
  });

  it('should_throw_unauthorized_when_token_was_signed_with_different_secret', async () => {
    const api = JwtAuthGuardTestApi.create().givenTokenSignedWithDifferentSecret(
      '550e8400-e29b-41d4-a716-446655440000',
    );

    await api.whenGuardEvaluatesRequest();

    api.thenUnauthorizedErrorWasThrown();
  });

  it('should_throw_unauthorized_when_token_claims_contain_invalid_role', async () => {
    const api = JwtAuthGuardTestApi.create().givenTokenWithCustomClaims({
      sub: '550e8400-e29b-41d4-a716-446655440000',
      role: 'SUPERUSER',
    });

    await api.whenGuardEvaluatesRequest();

    api.thenUnauthorizedErrorWasThrown();
  });

  it('should_fail_explicitly_when_jwt_secret_is_not_configured', async () => {
    const api = JwtAuthGuardTestApi.create()
      .givenMissingSecret()
      .givenAuthorizationHeader('Bearer header.payload.signature');

    await api.whenGuardEvaluatesRequest();

    api.thenConfigurationErrorWasThrown('JWT_SECRET');
  });

  it('should_use_default_seven_day_ttl_when_jwt_expires_in_is_omitted', () => {
    const api = JwtAuthGuardTestApi.create();

    api.whenJwtConfigIsLoaded({ JWT_SECRET: THIRTY_TWO_BYTE_SECRET });

    api.thenConfigHas(THIRTY_TWO_BYTE_SECRET, 604_800);
  });

  it('should_refuse_to_start_when_jwt_secret_is_missing', () => {
    const api = JwtAuthGuardTestApi.create();

    api.whenJwtConfigIsLoaded({});

    api.thenConfigurationErrorWasThrown('JWT_SECRET is required');
  });

  it('should_refuse_to_start_when_jwt_secret_is_shorter_than_32_bytes', () => {
    const api = JwtAuthGuardTestApi.create();

    api.whenJwtConfigIsLoaded({ JWT_SECRET: 'x'.repeat(31) });

    api.thenConfigurationErrorWasThrown('JWT_SECRET must be at least 32 bytes');
  });

  it('should_load_the_secret_when_it_has_exactly_32_bytes', () => {
    const api = JwtAuthGuardTestApi.create();

    api.whenJwtConfigIsLoaded({ JWT_SECRET: THIRTY_TWO_BYTE_SECRET, JWT_EXPIRES_IN: '3600' });

    api.thenConfigHas(THIRTY_TWO_BYTE_SECRET, 3600);
  });

  it('should_reject_non_positive_jwt_expires_in_when_loading_config', () => {
    const api = JwtAuthGuardTestApi.create();

    api.whenJwtConfigIsLoaded({ JWT_SECRET: THIRTY_TWO_BYTE_SECRET, JWT_EXPIRES_IN: '0' });

    api.thenConfigurationErrorWasThrown('JWT_EXPIRES_IN');
  });
});
