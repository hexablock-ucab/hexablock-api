export interface AppConfig {
  readonly port: number;
  readonly nodeEnv: string;
}

const DEFAULT_PORT = 3000;

export function loadAppConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  const parsedPort = Number(env.PORT);
  const port = Number.isInteger(parsedPort) && parsedPort > 0 ? parsedPort : DEFAULT_PORT;
  const nodeEnv = env.NODE_ENV?.trim() || 'development';
  return { port, nodeEnv };
}
