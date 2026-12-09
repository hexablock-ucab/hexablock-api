import {
  JwtConfig,
  loadJwtConfig,
} from '../../../src/modules/accounts/frameworks/config/jwt.config';

export class JwtConfigTestApi {
  private env: NodeJS.ProcessEnv = {};
  private loadedConfig: JwtConfig | undefined;
  private thrownError: unknown;

  public static create(): JwtConfigTestApi {
    return new JwtConfigTestApi();
  }

  public givenEnvironment(env: NodeJS.ProcessEnv): this {
    this.env = env;
    this.loadedConfig = undefined;
    this.thrownError = undefined;
    return this;
  }

  public whenConfigIsLoaded(): void {
    try {
      this.loadedConfig = loadJwtConfig(this.env);
    } catch (error: unknown) {
      this.thrownError = error;
    }
  }

  public thenConfigEquals(
    expectedSecret: string | undefined,
    expectedExpiresInSeconds: number,
  ): void {
    expect(this.thrownError).toBeUndefined();
    expect(this.loadedConfig).toEqual({
      secret: expectedSecret,
      expiresInSeconds: expectedExpiresInSeconds,
    });
  }

  public thenConfigurationErrorWasThrown(expectedSubstring: string): void {
    expect(this.loadedConfig).toBeUndefined();
    expect(this.thrownError).toBeInstanceOf(Error);
    expect((this.thrownError as Error).message).toContain(expectedSubstring);
  }
}
