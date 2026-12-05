export interface JwtConfig {
  readonly secret: string | undefined;
  readonly expiresInSeconds: number;
}

export const DEFAULT_JWT_EXPIRES_IN_SECONDS = 604_800;

export function loadJwtConfig(env: NodeJS.ProcessEnv = process.env): JwtConfig {
  const rawSecret = env.JWT_SECRET?.trim();
  const secret = rawSecret && rawSecret.length > 0 ? rawSecret : undefined;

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
