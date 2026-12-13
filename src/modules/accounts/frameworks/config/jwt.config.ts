export interface JwtConfig {
  readonly secret: string;
  readonly expiresInSeconds: number;
}

export const DEFAULT_JWT_EXPIRES_IN_SECONDS = 604_800;
export const MIN_JWT_SECRET_BYTES = 32;

export function loadJwtConfig(env: NodeJS.ProcessEnv = process.env): JwtConfig {
  const secret = env.JWT_SECRET?.trim();
  if (!secret) {
    throw new Error('JWT_SECRET is required');
  }
  if (Buffer.byteLength(secret, 'utf8') < MIN_JWT_SECRET_BYTES) {
    throw new Error(`JWT_SECRET must be at least ${MIN_JWT_SECRET_BYTES} bytes (RFC 7518 §3.2)`);
  }

  const rawExpiresIn = env.JWT_EXPIRES_IN?.trim();
  if (!rawExpiresIn) {
    return {
      secret,
      expiresInSeconds: DEFAULT_JWT_EXPIRES_IN_SECONDS,
    };
  }

  const parsedExpiresIn = Number(rawExpiresIn);
  if (!Number.isInteger(parsedExpiresIn) || parsedExpiresIn <= 0) {
    throw new Error('JWT_EXPIRES_IN must be a positive integer (seconds)');
  }

  return {
    secret,
    expiresInSeconds: parsedExpiresIn,
  };
}
