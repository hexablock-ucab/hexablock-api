import { ThrottlerModuleOptions } from '@nestjs/throttler';
import { AuthRateLimitConfig } from './auth-rate-limit.config';

function emailOf(request: { body?: unknown }): string | undefined {
  const body = request.body;
  if (typeof body !== 'object' || body === null) {
    return undefined;
  }
  const email = (body as Record<string, unknown>).email;
  return typeof email === 'string' && email.trim() !== '' ? email.trim().toLowerCase() : undefined;
}

/**
 * Two counters per endpoint: one per client IP, and one per email, so a guesser who rotates IPs
 * still cannot hammer one account. The email counter skips requests without a usable email.
 */
export function buildAuthThrottlerOptions(limits: AuthRateLimitConfig): ThrottlerModuleOptions {
  return {
    throttlers: [
      { name: 'ip', ttl: limits.windowMs, limit: limits.ipLimit },
      {
        name: 'email',
        ttl: limits.windowMs,
        limit: limits.emailLimit,
        skipIf: (context) =>
          emailOf(context.switchToHttp().getRequest<{ body?: unknown }>()) === undefined,
        getTracker: (req) => emailOf(req) ?? '',
      },
    ],
  };
}
