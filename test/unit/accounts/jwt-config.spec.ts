import { JwtConfigTestApi } from '../../support/accounts/jwt-config.test-api';

describe('loadJwtConfig', () => {
  it('should_use_default_seven_day_ttl_and_trim_secret_when_jwt_expires_in_is_omitted', () => {
    const api = JwtConfigTestApi.create().givenEnvironment({
      JWT_SECRET: '  test-signing-secret  ',
    });

    api.whenConfigIsLoaded();

    api.thenConfigEquals('test-signing-secret', 604_800);
  });

  it('should_leave_secret_undefined_when_jwt_secret_is_blank', () => {
    const api = JwtConfigTestApi.create().givenEnvironment({
      JWT_SECRET: '   ',
    });

    api.whenConfigIsLoaded();

    api.thenConfigEquals(undefined, 604_800);
  });

  it('should_parse_positive_integer_ttl_when_jwt_expires_in_is_configured', () => {
    const api = JwtConfigTestApi.create().givenEnvironment({
      JWT_SECRET: 'test-signing-secret',
      JWT_EXPIRES_IN: '3600',
    });

    api.whenConfigIsLoaded();

    api.thenConfigEquals('test-signing-secret', 3_600);
  });

  it('should_reject_zero_ttl_when_jwt_expires_in_is_not_positive', () => {
    const api = JwtConfigTestApi.create().givenEnvironment({
      JWT_EXPIRES_IN: '0',
    });

    api.whenConfigIsLoaded();

    api.thenConfigurationErrorWasThrown('JWT_EXPIRES_IN');
  });

  it('should_reject_non_integer_ttl_when_jwt_expires_in_is_malformed', () => {
    const api = JwtConfigTestApi.create().givenEnvironment({
      JWT_EXPIRES_IN: '12.5',
    });

    api.whenConfigIsLoaded();

    api.thenConfigurationErrorWasThrown('JWT_EXPIRES_IN');
  });
});
