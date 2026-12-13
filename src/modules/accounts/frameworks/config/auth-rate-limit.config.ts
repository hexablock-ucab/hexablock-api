export interface AuthRateLimitConfig {
  readonly windowMs: number;
  readonly ipLimit: number;
  readonly emailLimit: number;
}

export const DEFAULT_AUTH_RATE_LIMIT_WINDOW_SECONDS = 600;
export const DEFAULT_AUTH_RATE_LIMIT_IP_LIMIT = 30;
export const DEFAULT_AUTH_RATE_LIMIT_EMAIL_LIMIT = 10;

function readPositiveInteger(env: NodeJS.ProcessEnv, name: string, fallback: number): number {
  const raw = env[name]?.trim();
  if (!raw) {
    return fallback;
  }
  const parsed = Number(raw);
  if (!Number.isInteger(parsed) || parsed <= 0) {
    throw new Error(`${name} must be a positive integer`);
  }
  return parsed;
}

/**
 * Attempts allowed on `/auth/login` and `/auth/register` in one window, per client IP and per
 * email. Each attempt costs one Argon2id hash, so the limits also protect the CPU (NFR-06).
 */
export function loadAuthRateLimitConfig(env: NodeJS.ProcessEnv = process.env): AuthRateLimitConfig {
  const windowSeconds = readPositiveInteger(
    env,
    'AUTH_RATE_LIMIT_WINDOW_SECONDS',
    DEFAULT_AUTH_RATE_LIMIT_WINDOW_SECONDS,
  );
  return {
    windowMs: windowSeconds * 1000,
    ipLimit: readPositiveInteger(env, 'AUTH_RATE_LIMIT_IP_LIMIT', DEFAULT_AUTH_RATE_LIMIT_IP_LIMIT),
    emailLimit: readPositiveInteger(
      env,
      'AUTH_RATE_LIMIT_EMAIL_LIMIT',
      DEFAULT_AUTH_RATE_LIMIT_EMAIL_LIMIT,
    ),
  };
}
