import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { Prisma } from '@prisma/client';
import { randomBytes } from 'node:crypto';
import request, { Response } from 'supertest';
import { App } from 'supertest/types';
import { GAME_CATALOG_SEED } from '../../prisma/seed';
import { AppModule } from '../../src/app.module';
import { JwtTokenIssuer } from '../../src/modules/accounts/frameworks/security/jwt-token-issuer';
import { PrismaUserRepository } from '../../src/modules/accounts/interface-adapters/repositories/prisma-user.repository';
import { JWT_CONFIG } from '../../src/modules/accounts/interface-adapters/tokens';
import { LevelDocumentObject } from '../../src/modules/levels/domain';
import { PrismaLevelRepository } from '../../src/modules/levels/interface-adapters/repositories/prisma-level-repository';
import { DatabaseHealthCheck } from '../../src/shared/application/ports/database-health-check';
import { PrismaDatabaseHealthCheck } from '../../src/shared/frameworks/database/prisma-database-health-check';
import { PrismaService } from '../../src/shared/frameworks/database/prisma.service';
import { configureApp } from '../../src/shared/frameworks/http/configure-app';
import { CLOCK, DATABASE_HEALTH_CHECK } from '../../src/shared/interface-adapters/tokens';
import { UserAccountMother } from './accounts/user-account.mother';
import { FixedClock } from './fixed-clock';
import { LevelMother } from './levels/level.mother';
import {
  DocumentedExamplesValidationResult,
  HttpMethod,
  OpenApiContractValidator,
} from './openapi-contract-validator';
import { PGliteTestDatabase } from './pglite-database';

class SwitchableDatabaseHealthCheck implements DatabaseHealthCheck {
  private reachable = true;

  constructor(private readonly realCheck: DatabaseHealthCheck) {}

  public setReachable(reachable: boolean): void {
    this.reachable = reachable;
  }

  public async isHealthy(): Promise<boolean> {
    if (!this.reachable) {
      return false;
    }
    return this.realCheck.isHealthy();
  }
}

export class OpenApiContractTestApi {
  public static readonly DEFAULT_NOW = '2026-11-28T18:00:00.000Z';

  private readonly database: PGliteTestDatabase;
  private readonly app: INestApplication;
  private readonly validator: OpenApiContractValidator;
  private readonly healthCheck: SwitchableDatabaseHealthCheck;
  private readonly levelRepository: PrismaLevelRepository;
  private readonly userRepository: PrismaUserRepository;
  private readonly adminBearerToken: string;
  private authorizationHeader: string | undefined;
  private lastPlayerToken: string | undefined;
  private response: Response | undefined;
  private examplesValidationResult: DocumentedExamplesValidationResult | undefined;

  private constructor(params: {
    database: PGliteTestDatabase;
    app: INestApplication;
    validator: OpenApiContractValidator;
    healthCheck: SwitchableDatabaseHealthCheck;
    levelRepository: PrismaLevelRepository;
    userRepository: PrismaUserRepository;
    adminBearerToken: string;
  }) {
    this.database = params.database;
    this.app = params.app;
    this.validator = params.validator;
    this.healthCheck = params.healthCheck;
    this.levelRepository = params.levelRepository;
    this.userRepository = params.userRepository;
    this.adminBearerToken = params.adminBearerToken;
  }

  public static async start(
    database: PGliteTestDatabase,
    fixedTimestamp = OpenApiContractTestApi.DEFAULT_NOW,
  ): Promise<OpenApiContractTestApi> {
    const clock = new FixedClock(fixedTimestamp);
    const jwtConfig = {
      secret: randomBytes(32).toString('hex'),
      expiresInSeconds: 604_800,
    };
    const healthCheck = new SwitchableDatabaseHealthCheck(
      new PrismaDatabaseHealthCheck(database.prisma),
    );

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(CLOCK)
      .useValue(clock)
      .overrideProvider(JWT_CONFIG)
      .useValue(jwtConfig)
      .overrideProvider(PrismaService)
      .useValue(database.prisma)
      .overrideProvider(DATABASE_HEALTH_CHECK)
      .useValue(healthCheck)
      .compile();

    const app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();

    const tokenIssuer = new JwtTokenIssuer(jwtConfig, clock);
    const adminToken = await tokenIssuer.issue(
      UserAccountMother.admin({
        userId: '110e8400-e29b-41d4-a716-446655440000',
        email: 'admin@example.com',
        username: 'Hexa_Admin',
      }),
    );

    return new OpenApiContractTestApi({
      database,
      app,
      validator: OpenApiContractValidator.load(),
      healthCheck,
      levelRepository: new PrismaLevelRepository(database.prisma),
      userRepository: new PrismaUserRepository(database.prisma),
      adminBearerToken: adminToken.accessToken,
    });
  }

  public async close(): Promise<void> {
    await this.app.close();
  }

  public async givenSeededBaseState(): Promise<this> {
    this.healthCheck.setReachable(true);
    this.authorizationHeader = undefined;
    this.lastPlayerToken = undefined;
    this.response = undefined;
    this.examplesValidationResult = undefined;

    await this.database.resetTables();

    for (const game of GAME_CATALOG_SEED) {
      await this.database.prisma.game.create({
        data: {
          gameId: game.gameId,
          name: game.name,
          progressMode: game.progressMode,
          statsConfig: game.statsConfig as unknown as Prisma.InputJsonValue,
        },
      });
    }

    await this.levelRepository.create(LevelMother.hexaFitDefinition({ number: 1, version: 2 }));
    await this.levelRepository.create(
      LevelMother.hexaSortDefinition({ number: 1, version: 1, seed: 1001 }),
    );
    await this.userRepository.save(
      UserAccountMother.admin({
        userId: '110e8400-e29b-41d4-a716-446655440000',
        email: 'admin@example.com',
        username: 'Hexa_Admin',
      }),
    );

    return this;
  }

  public givenDatabaseUnreachable(): this {
    this.healthCheck.setReachable(false);
    return this;
  }

  public givenUnauthenticated(): this {
    this.authorizationHeader = undefined;
    return this;
  }

  public givenAuthenticatedAsAdmin(): this {
    this.authorizationHeader = `Bearer ${this.adminBearerToken}`;
    return this;
  }

  public givenAuthenticatedAsLastRegisteredPlayer(): this {
    if (!this.lastPlayerToken) {
      throw new Error('No registered player token available; call givenRegisteredPlayer first');
    }
    this.authorizationHeader = `Bearer ${this.lastPlayerToken}`;
    return this;
  }

  public async givenRegisteredPlayer(params: {
    readonly email: string;
    readonly username: string;
    readonly password: string;
  }): Promise<this> {
    this.assertRequestContract('/auth/register', 'post', params, true);
    const server = this.app.getHttpServer() as App;
    const res = await request(server).post('/api/v1/auth/register').send(params);
    expect(res.status).toBe(201);
    const body = res.body as { data: { accessToken: string } };
    this.lastPlayerToken = body.data.accessToken;
    this.authorizationHeader = `Bearer ${this.lastPlayerToken}`;
    return this;
  }

  public async givenSyncedProgress(body: Record<string, unknown>): Promise<this> {
    this.assertRequestContract('/progress/sync', 'put', body, true);
    const server = this.app.getHttpServer() as App;
    const req = request(server).put('/api/v1/progress/sync');
    if (this.authorizationHeader) {
      req.set('Authorization', this.authorizationHeader);
    }
    const res = await req.send(body);
    expect(res.status).toBe(200);
    return this;
  }

  public validHexaSortLevelDocument(overrides?: {
    readonly number?: number;
    readonly version?: number;
    readonly seed?: number;
  }): LevelDocumentObject {
    return LevelMother.validHexaSortRaw(overrides);
  }

  public validHexaFitLevelDocument(overrides?: {
    readonly number?: number;
    readonly version?: number;
  }): LevelDocumentObject {
    return LevelMother.validHexaFitRaw(overrides);
  }

  public async whenGet(pathWithQuery: string): Promise<void> {
    const server = this.app.getHttpServer() as App;
    const req = request(server).get(`/api/v1${pathWithQuery}`);
    if (this.authorizationHeader) {
      req.set('Authorization', this.authorizationHeader);
    }
    this.response = await req;
  }

  public async whenPost(
    path: string,
    body: object,
    options: { readonly openApiPath?: string; readonly expectValidRequest?: boolean } = {},
  ): Promise<void> {
    const openApiPath = options.openApiPath ?? this.resolveOpenApiPathTemplate(path);
    this.assertRequestContract(openApiPath, 'post', body, options.expectValidRequest ?? true);
    const server = this.app.getHttpServer() as App;
    const req = request(server).post(`/api/v1${path}`);
    if (this.authorizationHeader) {
      req.set('Authorization', this.authorizationHeader);
    }
    this.response = await req.send(body);
  }

  public async whenPut(
    path: string,
    body: object,
    options: { readonly openApiPath?: string; readonly expectValidRequest?: boolean } = {},
  ): Promise<void> {
    const openApiPath = options.openApiPath ?? this.resolveOpenApiPathTemplate(path);
    this.assertRequestContract(openApiPath, 'put', body, options.expectValidRequest ?? true);
    const server = this.app.getHttpServer() as App;
    const req = request(server).put(`/api/v1${path}`);
    if (this.authorizationHeader) {
      req.set('Authorization', this.authorizationHeader);
    }
    this.response = await req.send(body);
  }

  public whenValidatingAllDocumentedExamples(): void {
    this.examplesValidationResult = this.validator.validateAllExamples();
  }

  public thenAllDocumentedExamplesAreValid(): void {
    expect(this.examplesValidationResult).toBeDefined();
    expect(this.examplesValidationResult?.checkedCount).toBeGreaterThan(0);
    if (this.examplesValidationResult && this.examplesValidationResult.failures.length > 0) {
      throw new Error(
        `OpenAPI examples violated their schemas:\n${this.examplesValidationResult.failures.join('\n')}`,
      );
    }
  }

  private resolveOpenApiPathTemplate(requestPath: string): string {
    const pathWithoutQuery = requestPath.split('?')[0];
    if (/^\/levels\/[^/]+$/.test(pathWithoutQuery)) {
      return '/levels/{levelId}';
    }
    return pathWithoutQuery;
  }

  private assertRequestContract(
    openApiPath: string,
    method: HttpMethod,
    body: unknown,
    expectValid: boolean,
  ): void {
    const result = this.validator.validateRequest(openApiPath, method, body);
    if (expectValid && !result.valid) {
      throw new Error(
        `Request body for ${method.toUpperCase()} ${openApiPath} violated docs/openapi.yaml:\n` +
          `${result.errors.join('\n')}\n` +
          `Actual body: ${JSON.stringify(body, null, 2)}`,
      );
    }
    if (!expectValid && result.valid) {
      throw new Error(
        `Expected request body for ${method.toUpperCase()} ${openApiPath} to fail OpenAPI request schema validation, but it passed:\n` +
          `Actual body: ${JSON.stringify(body, null, 2)}`,
      );
    }
  }

  public thenResponseMatchesOpenApiContract(
    method: HttpMethod,
    openApiPath: string,
    expectedStatus: number,
    expectedErrorCode?: string,
  ): void {
    expect(this.response).toBeDefined();
    expect(this.response?.status).toBe(expectedStatus);
    expect(this.response?.headers['content-type']).toMatch(/application\/json/i);

    const result = this.validator.validateResponse(
      method,
      openApiPath,
      expectedStatus,
      this.response?.body,
    );

    if (!result.valid) {
      throw new Error(
        `Response for ${method.toUpperCase()} ${openApiPath} (${expectedStatus}) violated docs/openapi.yaml:\n` +
          `${result.errors.join('\n')}\n` +
          `Actual body: ${JSON.stringify(this.response?.body, null, 2)}`,
      );
    }

    if (expectedErrorCode !== undefined) {
      const body = this.response?.body as { error?: { code?: string } };
      expect(body.error?.code).toBe(expectedErrorCode);
    }
  }

  public thenValidatorRejectsBody(
    method: HttpMethod,
    openApiPath: string,
    statusCode: number,
    invalidBody: unknown,
  ): void {
    const result = this.validator.validateResponse(method, openApiPath, statusCode, invalidBody);
    expect(result.valid).toBe(false);
    expect(result.errors.length).toBeGreaterThan(0);
  }
}
