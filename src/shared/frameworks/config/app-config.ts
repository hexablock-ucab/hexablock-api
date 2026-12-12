export interface AppConfig {
  readonly port: number;
  readonly nodeEnv: string;
  readonly trustProxyHops: number;
}

const DEFAULT_PORT = 3000;
// The host puts one reverse proxy in front of the API; the client address is the last hop it adds.
const DEFAULT_TRUST_PROXY_HOPS = 1;

export function loadAppConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  const parsedPort = Number(env.PORT);
  const port = Number.isInteger(parsedPort) && parsedPort > 0 ? parsedPort : DEFAULT_PORT;
  const nodeEnv = env.NODE_ENV?.trim() || 'development';
  const rawHops = env.TRUST_PROXY_HOPS?.trim();
  const trustProxyHops = rawHops ? Number(rawHops) : DEFAULT_TRUST_PROXY_HOPS;
  if (!Number.isInteger(trustProxyHops) || trustProxyHops < 0) {
    throw new Error('TRUST_PROXY_HOPS must be a non-negative integer');
  }
  return { port, nodeEnv, trustProxyHops };
}
