import { ExecutionContext } from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import { sign } from 'jsonwebtoken';
import {
  DEFAULT_JWT_EXPIRES_IN_SECONDS,
  JwtConfig,
  loadJwtConfig,
} from '../../../src/modules/accounts/frameworks/config/jwt.config';
import { JwtTokenIssuer } from '../../../src/modules/accounts/frameworks/security/jwt-token-issuer';
import {
  AuthenticatedRequest,
  JwtAuthGuard,
} from '../../../src/modules/accounts/interface-adapters/guards/jwt-auth.guard';
import { DomainError } from '../../../src/shared/domain/domain-error';
import { FixedClock } from '../fixed-clock';
import { UserAccountMother } from './user-account.mother';

export class JwtAuthGuardTestApi {
  private secret: string | undefined = randomBytes(32).toString('hex');
  private expiresInSeconds = 3600;
  private issueTimeIso = '2026-12-01T12:00:00.000Z';
  private verifyTimeIso = '2026-12-01T12:10:00.000Z';
  private authorizationHeader: string | undefined;
  private request: Partial<AuthenticatedRequest> = {};
  private allowed: boolean | undefined;
  private thrownError: unknown;
  private loadedConfig: JwtConfig | undefined;

  public static create(): JwtAuthGuardTestApi {
    return new JwtAuthGuardTestApi();
  }

  public givenMissingSecret(): this {
    this.secret = undefined;
    return this;
  }

  public givenTokenExpiresInSeconds(seconds: number): this {
    this.expiresInSeconds = seconds;
    return this;
  }

  public givenVerifyTime(isoTimestamp: string): this {
    this.verifyTimeIso = isoTimestamp;
    return this;
  }

  public givenAuthorizationHeader(header: string | undefined): this {
    this.authorizationHeader = header;
    return this;
  }

  public async givenIssuedBearerTokenForPlayer(userId: string): Promise<this> {
    const issuer = new JwtTokenIssuer(
      { secret: this.secret, expiresInSeconds: this.expiresInSeconds },
      new FixedClock(this.issueTimeIso),
    );
    const issued = await issuer.issue(UserAccountMother.player({ userId }));
    this.authorizationHeader = `Bearer ${issued.accessToken}`;
    return this;
  }

  public async givenIssuedBearerTokenForAdmin(userId: string): Promise<this> {
    const issuer = new JwtTokenIssuer(
      { secret: this.secret, expiresInSeconds: this.expiresInSeconds },
      new FixedClock(this.issueTimeIso),
    );
    const issued = await issuer.issue(UserAccountMother.admin({ userId }));
    this.authorizationHeader = `Bearer ${issued.accessToken}`;
    return this;
  }

  public givenTokenSignedWithDifferentSecret(userId: string): this {
    const otherSecret = randomBytes(32).toString('hex');
    const token = sign({ sub: userId, role: 'PLAYER' }, otherSecret, { algorithm: 'HS256' });
    this.authorizationHeader = `Bearer ${token}`;
    return this;
  }

  public givenTokenWithCustomClaims(claims: Record<string, unknown>): this {
    const token = sign(claims, this.secret ?? randomBytes(32).toString('hex'), {
      algorithm: 'HS256',
    });
    this.authorizationHeader = `Bearer ${token}`;
    return this;
  }

  public async whenGuardEvaluatesRequest(): Promise<void> {
    const verifier = new JwtTokenIssuer(
      { secret: this.secret, expiresInSeconds: this.expiresInSeconds },
      new FixedClock(this.verifyTimeIso),
    );
    const guard = new JwtAuthGuard(verifier);

    this.request = {
      headers:
        this.authorizationHeader !== undefined ? { authorization: this.authorizationHeader } : {},
    };

    const executionContext = {
      switchToHttp: () => ({
        getRequest: () => this.request,
      }),
    } as unknown as ExecutionContext;

    try {
      this.allowed = await guard.canActivate(executionContext);
    } catch (error: unknown) {
      this.thrownError = error;
    }
  }

  public whenJwtConfigIsLoaded(env: NodeJS.ProcessEnv): void {
    try {
      this.loadedConfig = loadJwtConfig(env);
    } catch (error: unknown) {
      this.thrownError = error;
    }
  }

  public thenRequestIsAuthenticatedAs(userId: string, role: 'PLAYER' | 'ADMIN'): void {
    expect(this.thrownError).toBeUndefined();
    expect(this.allowed).toBe(true);
    expect(this.request.user).toEqual({ userId, role });
  }

  public thenUnauthorizedErrorWasThrown(): void {
    expect(this.allowed).toBeUndefined();
    expect(this.thrownError).toBeInstanceOf(DomainError);
    const domainError = this.thrownError as DomainError;
    expect(domainError.code()).toBe('UNAUTHORIZED');
    expect(domainError.message).toBe('Authentication required');
  }

  public thenConfigurationErrorWasThrown(expectedSubstring: string): void {
    expect(this.thrownError).toBeInstanceOf(Error);
    expect((this.thrownError as Error).message).toContain(expectedSubstring);
  }

  public thenConfigHas(
    expectedSecret: string | undefined,
    expectedExpiresIn = DEFAULT_JWT_EXPIRES_IN_SECONDS,
  ): void {
    expect(this.thrownError).toBeUndefined();
    expect(this.loadedConfig).toEqual({
      secret: expectedSecret,
      expiresInSeconds: expectedExpiresIn,
    });
  }
}
