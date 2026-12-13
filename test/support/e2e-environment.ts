// Endpoint suites sign users up and in many times from one address, so the attempt limits of the
// authentication endpoints are lifted here. The suite that checks the limits sets its own.
process.env.AUTH_RATE_LIMIT_IP_LIMIT = '100000';
process.env.AUTH_RATE_LIMIT_EMAIL_LIMIT = '100000';

// The API refuses to start without a secret of at least 32 bytes. Suites that check tokens
// override the configuration with their own random secret.
process.env.JWT_SECRET ??= 'e2e-only-secret-of-more-than-32-bytes-0123456789';
