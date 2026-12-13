import { loadAuthRateLimitConfig } from '../../../src/modules/accounts/frameworks/config/auth-rate-limit.config';

describe('loadAuthRateLimitConfig', () => {
  it('should_use_default_limits_when_no_variable_is_set', () => {
    const config = loadAuthRateLimitConfig({});

    expect(config).toEqual({ windowMs: 600_000, ipLimit: 30, emailLimit: 10 });
  });

  it('should_read_the_limits_from_the_environment_when_variables_are_set', () => {
    const config = loadAuthRateLimitConfig({
      AUTH_RATE_LIMIT_WINDOW_SECONDS: '60',
      AUTH_RATE_LIMIT_IP_LIMIT: '5',
      AUTH_RATE_LIMIT_EMAIL_LIMIT: '2',
    });

    expect(config).toEqual({ windowMs: 60_000, ipLimit: 5, emailLimit: 2 });
  });

  it('should_throw_naming_the_variable_when_a_limit_is_not_a_positive_integer', () => {
    expect(() => loadAuthRateLimitConfig({ AUTH_RATE_LIMIT_IP_LIMIT: '0' })).toThrow(
      'AUTH_RATE_LIMIT_IP_LIMIT must be a positive integer',
    );
  });
});
