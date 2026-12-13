import { Controller, Get, INestApplication, Req, UseGuards } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { sign } from 'jsonwebtoken';
import { randomBytes } from 'node:crypto';
import request, { Response } from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../../../src/app.module';
import {
  AuthenticatedRequest,
  IFindUsernamesUseCase,
  FindUsernamesOutput,
  JwtAuthGuard,
} from '../../../src/modules/accounts';
import { AccountsModule, FIND_USERNAMES_USE_CASE } from '../../../src/modules/accounts/frameworks';
import { Email } from '../../../src/modules/accounts/domain/email';
import { PasswordHash } from '../../../src/modules/accounts/domain/password-hash';
import { UserAccount } from '../../../src/modules/accounts/domain/user-account';
import { Username } from '../../../src/modules/accounts/domain/username';
import { PrismaUserRepository } from '../../../src/modules/accounts/interface-adapters/repositories/prisma-user.repository';
import { JWT_CONFIG } from '../../../src/modules/accounts/interface-adapters/tokens';
import { Clock } from '../../../src/shared/application/ports/clock';
import { DomainError } from '../../../src/shared/domain/domain-error';
import { UserId } from '../../../src/shared/domain/user-id';
import { PrismaDatabaseHealthCheck } from '../../../src/shared/frameworks/database/prisma-database-health-check';
import { PrismaService } from '../../../src/shared/frameworks/database/prisma.service';
import { configureApp } from '../../../src/shared/frameworks/http/configure-app';
import { CLOCK, DATABASE_HEALTH_CHECK } from '../../../src/shared/interface-adapters/tokens';
import { PGliteTestDatabase } from '../pglite-database';

function setAuthRateLimitEnvironment(
  limits: { ipLimit: number; emailLimit: number; windowSeconds: number } | undefined,
): () => void {
  if (limits === undefined) {
    return () => undefined;
  }
  const previous = { ...process.env };
  process.env.AUTH_RATE_LIMIT_IP_LIMIT = String(limits.ipLimit);
  process.env.AUTH_RATE_LIMIT_EMAIL_LIMIT = String(limits.emailLimit);
  process.env.AUTH_RATE_LIMIT_WINDOW_SECONDS = String(limits.windowSeconds);
  return () => {
    process.env = previous;
  };
}

class MutableClock implements Clock {
  private instant: Date;

  constructor(isoTimestamp: string) {
    this.instant = new Date(isoTimestamp);
  }

  public now(): Date {
    return new Date(this.instant.getTime());
  }

  public setTime(isoTimestamp: string): void {
    this.instant = new Date(isoTimestamp);
  }
}

@Controller('test-protected')
class ProtectedProbeController {
  @Get('me')
  @UseGuards(JwtAuthGuard)
  public me(@Req() req: AuthenticatedRequest): { userId: string; role: string } {
    return {
      userId: req.user.userId,
      role: req.user.role,
    };
  }
}

interface AuthResponseBody {
  success: boolean;
  data?: {
    user: {
      userId: string;
      email: string;
      username: string;
      role: string;
    };
    accessToken: string;
    tokenType: string;
    expiresIn: number;
  };
  error?: {
    code: string;
    message: string;
    details: Array<{ field: string; issue: string }>;
  };
  meta: {
    timestamp: string;
  };
}

export class AccountsEndpointTestApi {
  private readonly clock: MutableClock;
  private readonly jwtSecret = randomBytes(32).toString('hex');
  private readonly jwtExpiresInSeconds: number;
  private app: INestApplication | undefined;
  private response: Response | undefined;
  private lastIssuedToken: string | undefined;
  private lastRegisteredUserId: string | undefined;
  private thrownDomainError: unknown;
  private resolvedUsernames: FindUsernamesOutput | undefined;

  private constructor(
    private readonly database: PGliteTestDatabase,
    initialTimestamp: string,
    jwtExpiresInSeconds: number,
  ) {
    this.clock = new MutableClock(initialTimestamp);
    this.jwtExpiresInSeconds = jwtExpiresInSeconds;
  }

  public static async start(
    database: PGliteTestDatabase,
    options: {
      initialTimestamp?: string;
      jwtExpiresInSeconds?: number;
      authRateLimit?: { ipLimit: number; emailLimit: number; windowSeconds: number };
    } = {},
  ): Promise<AccountsEndpointTestApi> {
    const api = new AccountsEndpointTestApi(
      database,
      options.initialTimestamp ?? '2026-12-01T12:00:00.000Z',
      options.jwtExpiresInSeconds ?? 604_800,
    );

    const restoreEnvironment = setAuthRateLimitEnvironment(options.authRateLimit);
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule, AccountsModule],
      controllers: [ProtectedProbeController],
    })
      .overrideProvider(CLOCK)
      .useValue(api.clock)
      .overrideProvider(JWT_CONFIG)
      .useValue({
        secret: api.jwtSecret,
        expiresInSeconds: api.jwtExpiresInSeconds,
      })
      .overrideProvider(PrismaService)
      .useValue(database.prisma)
      .overrideProvider(DATABASE_HEALTH_CHECK)
      .useValue(new PrismaDatabaseHealthCheck(database.prisma))
      .compile()
      .finally(restoreEnvironment);

    api.app = moduleRef.createNestApplication();
    configureApp(api.app);
    await api.app.init();

    return api;
  }

  public async givenCleanTables(): Promise<this> {
    await this.database.resetTables();
    this.response = undefined;
    this.lastIssuedToken = undefined;
    this.lastRegisteredUserId = undefined;
    this.thrownDomainError = undefined;
    this.resolvedUsernames = undefined;
    return this;
  }

  public givenClockAt(isoTimestamp: string): this {
    this.clock.setTime(isoTimestamp);
    return this;
  }

  public givenSignedBearerTokenWithClaims(
    claims: Record<string, unknown>,
    secret: string = this.jwtSecret,
  ): this {
    const issuedAtSeconds = Math.floor(this.clock.now().getTime() / 1000);
    this.lastIssuedToken = sign(
      {
        iat: issuedAtSeconds,
        exp: issuedAtSeconds + this.jwtExpiresInSeconds,
        ...claims,
      },
      secret,
      {
        algorithm: 'HS256',
        noTimestamp: true,
      },
    );
    return this;
  }

  public givenBearerTokenSignedWithAnotherSecret(claims: Record<string, unknown>): this {
    return this.givenSignedBearerTokenWithClaims(claims, 'another-signing-secret-of-32-bytes!');
  }

  public async givenRegisteredUser(payload: {
    email: string;
    username: string;
    password: string;
  }): Promise<string> {
    const server = this.requireApp().getHttpServer() as App;
    const res = await request(server).post('/api/v1/auth/register').send(payload);
    expect(res.status).toBe(201);
    const body = res.body as AuthResponseBody;
    this.lastIssuedToken = body.data?.accessToken;
    this.lastRegisteredUserId = body.data?.user.userId;
    return body.data!.user.userId;
  }

  public async whenRegisterIsPosted(body: Record<string, unknown>): Promise<void> {
    const server = this.requireApp().getHttpServer() as App;
    this.response = await request(server).post('/api/v1/auth/register').send(body);
    const parsed = this.response.body as AuthResponseBody;
    if (this.response.status === 201 && parsed.data) {
      this.lastIssuedToken = parsed.data.accessToken;
      this.lastRegisteredUserId = parsed.data.user.userId;
    }
  }

  public async whenLoginIsPosted(body: Record<string, unknown>): Promise<void> {
    const server = this.requireApp().getHttpServer() as App;
    this.response = await request(server).post('/api/v1/auth/login').send(body);
    const parsed = this.response.body as AuthResponseBody;
    if (this.response.status === 200 && parsed.data) {
      this.lastIssuedToken = parsed.data.accessToken;
    }
  }

  public async whenRawJsonIsPosted(path: string, rawBody: string): Promise<void> {
    const server = this.requireApp().getHttpServer() as App;
    this.response = await request(server)
      .post(path)
      .set('Content-Type', 'application/json')
      .send(rawBody);
  }

  public async whenProtectedRouteIsRequested(authorizationHeader?: string): Promise<void> {
    const server = this.requireApp().getHttpServer() as App;
    const req = request(server).get('/api/v1/test-protected/me');
    if (authorizationHeader !== undefined) {
      req.set('Authorization', authorizationHeader);
    }
    this.response = await req;
  }

  public async whenProtectedRouteIsRequestedWithLastToken(): Promise<void> {
    await this.whenProtectedRouteIsRequested(`Bearer ${this.lastIssuedToken ?? ''}`);
  }

  public async whenDuplicateAccountIsSavedDirectlyToRepository(params: {
    userId: string;
    email: string;
    username: string;
  }): Promise<void> {
    const repository = new PrismaUserRepository(this.database.prisma);
    const account = UserAccount.register({
      userId: UserId.create(params.userId),
      email: Email.create(params.email),
      username: Username.create(params.username),
      passwordHash: PasswordHash.create('$argon2id$v=19$m=65536,t=3,p=4$direct$hash'),
      now: this.clock.now(),
    });

    try {
      await repository.save(account);
    } catch (error: unknown) {
      this.thrownDomainError = error;
    }
  }

  public async whenFindUsernamesUseCaseIsExecuted(rawIds: readonly string[]): Promise<void> {
    const useCase = this.requireApp().get<IFindUsernamesUseCase>(FIND_USERNAMES_USE_CASE);
    this.resolvedUsernames = await useCase.execute({
      userIds: rawIds.map((id) => UserId.create(id)),
    });
  }

  public async thenRegistrationSucceededWithArgon2Hash(expected: {
    email: string;
    username: string;
    rawPassword: string;
    timestamp: string;
  }): Promise<void> {
    expect(this.response?.status).toBe(201);
    const body = this.response?.body as AuthResponseBody;
    expect(body.success).toBe(true);
    expect(body.meta).toEqual({ timestamp: expected.timestamp });
    expect(body.data?.user).toEqual({
      userId: expect.stringMatching(
        /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
      ) as unknown,
      email: expected.email,
      username: expected.username,
      role: 'PLAYER',
    });
    expect(body.data?.tokenType).toBe('Bearer');
    expect(body.data?.expiresIn).toBe(this.jwtExpiresInSeconds);
    expect(typeof body.data?.accessToken).toBe('string');
    expect(body.data?.accessToken.split('.')).toHaveLength(3);

    const storedRow = await this.database.prisma.user.findUnique({
      where: { email: expected.email },
    });
    expect(storedRow).not.toBeNull();
    expect(storedRow?.passwordHash).toMatch(/^\$argon2id\$/);
    expect(storedRow?.passwordHash).not.toContain(expected.rawPassword);
    expect(storedRow?.role).toBe('PLAYER');
  }

  public thenLoginSucceeded(expected: {
    email: string;
    username: string;
    role: string;
    timestamp: string;
  }): void {
    expect(this.response?.status).toBe(200);
    const body = this.response?.body as AuthResponseBody;
    expect(body.success).toBe(true);
    expect(body.meta).toEqual({ timestamp: expected.timestamp });
    expect(body.data?.user.email).toBe(expected.email);
    expect(body.data?.user.username).toBe(expected.username);
    expect(body.data?.user.role).toBe(expected.role);
    expect(body.data?.tokenType).toBe('Bearer');
    expect(body.data?.expiresIn).toBe(this.jwtExpiresInSeconds);
    expect(body.data?.accessToken.split('.')).toHaveLength(3);
  }

  public thenProtectedRouteReturnedAuthenticatedActor(expectedRole: 'PLAYER' | 'ADMIN'): void {
    expect(this.response?.status).toBe(200);
    expect(this.response?.body).toEqual({
      success: true,
      data: {
        userId: this.lastRegisteredUserId,
        role: expectedRole,
      },
      meta: { timestamp: this.clock.now().toISOString() },
    });
  }

  public thenErrorEnvelopeWasReturned(
    expectedStatus: number,
    expectedCode: string,
    expectedFields: readonly string[] = [],
  ): void {
    expect(this.response?.status).toBe(expectedStatus);
    const body = this.response?.body as AuthResponseBody;
    expect(body.success).toBe(false);
    expect(body.error?.code).toBe(expectedCode);
    expect(body.meta.timestamp).toBe(this.clock.now().toISOString());
    for (const field of expectedFields) {
      expect(body.error?.details.some((detail) => detail.field === field)).toBe(true);
    }
  }

  public thenErrorMessageIs(expectedMessage: string): void {
    const body = this.response?.body as AuthResponseBody;
    expect(body.error?.message).toBe(expectedMessage);
  }

  public thenRepositoryThrewDomainError(expectedCode: string): void {
    expect(this.thrownDomainError).toBeInstanceOf(DomainError);
    expect((this.thrownDomainError as DomainError).code()).toBe(expectedCode);
  }

  public thenUsernamesMapMatches(expectedEntries: ReadonlyArray<readonly [string, string]>): void {
    expect(this.resolvedUsernames).toBeDefined();
    for (const [userId, username] of expectedEntries) {
      expect(this.resolvedUsernames?.get(userId)).toBe(username);
    }
    expect(this.resolvedUsernames?.size).toBe(expectedEntries.length);
  }

  public async close(): Promise<void> {
    if (this.app) {
      await this.app.close();
      this.app = undefined;
    }
  }

  private requireApp(): INestApplication {
    if (!this.app) {
      throw new Error('Application must be started before sending requests');
    }
    return this.app;
  }
}
