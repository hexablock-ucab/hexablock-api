import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { Prisma } from '@prisma/client';
import { randomBytes } from 'node:crypto';
import request, { Response } from 'supertest';
import { App } from 'supertest/types';
import { GAME_CATALOG_SEED } from '../../../prisma/seed';
import { AppModule } from '../../../src/app.module';
import { JwtTokenIssuer } from '../../../src/modules/accounts/frameworks/security/jwt-token-issuer';
import { JWT_CONFIG } from '../../../src/modules/accounts/interface-adapters/tokens';
import {
  IFindGameUseCase,
  FindGameOutput,
  IFindLevelIdsOfGameUseCase,
} from '../../../src/modules/levels';
import {
  FIND_GAME_USE_CASE,
  FIND_LEVEL_IDS_OF_GAME_USE_CASE,
} from '../../../src/modules/levels/frameworks';
import { LevelDefinition, LevelDocumentObject } from '../../../src/modules/levels/domain';
import { PrismaLevelRepository } from '../../../src/modules/levels/interface-adapters/repositories/prisma-level-repository';
import { DomainError, GameId, LevelId } from '../../../src/shared/domain';
import { PrismaService } from '../../../src/shared/frameworks/database/prisma.service';
import { configureApp } from '../../../src/shared/frameworks/http/configure-app';
import { CLOCK } from '../../../src/shared/interface-adapters/tokens';
import { UserAccountMother } from '../accounts/user-account.mother';
import { FixedClock } from '../fixed-clock';
import { PGliteTestDatabase } from '../pglite-database';

export class LevelsEndpointTestApi {
  private readonly database: PGliteTestDatabase;
  private readonly app: INestApplication;
  private readonly fixedTimestamp: string;
  private readonly findGameUseCase: IFindGameUseCase;
  private readonly findLevelIdsUseCase: IFindLevelIdsOfGameUseCase;
  private readonly levelRepository: PrismaLevelRepository;
  private readonly playerBearerToken: string;
  private readonly adminBearerToken: string;
  private authorizationHeader: string | undefined;
  private response: Response | undefined;
  private directResult: unknown;
  private directError: unknown;
  private concurrentResponses: readonly Response[] = [];

  private constructor(params: {
    database: PGliteTestDatabase;
    app: INestApplication;
    fixedTimestamp: string;
    findGameUseCase: IFindGameUseCase;
    findLevelIdsUseCase: IFindLevelIdsOfGameUseCase;
    levelRepository: PrismaLevelRepository;
    playerBearerToken: string;
    adminBearerToken: string;
  }) {
    this.database = params.database;
    this.app = params.app;
    this.fixedTimestamp = params.fixedTimestamp;
    this.findGameUseCase = params.findGameUseCase;
    this.findLevelIdsUseCase = params.findLevelIdsUseCase;
    this.levelRepository = params.levelRepository;
    this.playerBearerToken = params.playerBearerToken;
    this.adminBearerToken = params.adminBearerToken;
  }

  public static async start(
    database: PGliteTestDatabase,
    fixedTimestamp = '2026-12-03T18:00:00.000Z',
  ): Promise<LevelsEndpointTestApi> {
    const clock = new FixedClock(fixedTimestamp);
    const jwtConfig = {
      secret: randomBytes(32).toString('hex'),
      expiresInSeconds: 3600,
    };

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(CLOCK)
      .useValue(clock)
      .overrideProvider(JWT_CONFIG)
      .useValue(jwtConfig)
      .overrideProvider(PrismaService)
      .useValue(database.prisma)
      .compile();

    const app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();

    const tokenIssuer = new JwtTokenIssuer(jwtConfig, clock);
    const [playerToken, adminToken] = await Promise.all([
      tokenIssuer.issue(
        UserAccountMother.player({ userId: '550e8400-e29b-41d4-a716-446655440000' }),
      ),
      tokenIssuer.issue(
        UserAccountMother.admin({ userId: '110e8400-e29b-41d4-a716-446655440000' }),
      ),
    ]);

    return new LevelsEndpointTestApi({
      database,
      app,
      fixedTimestamp,
      findGameUseCase: moduleRef.get(FIND_GAME_USE_CASE),
      findLevelIdsUseCase: moduleRef.get(FIND_LEVEL_IDS_OF_GAME_USE_CASE),
      levelRepository: new PrismaLevelRepository(database.prisma),
      playerBearerToken: playerToken.accessToken,
      adminBearerToken: adminToken.accessToken,
    });
  }

  public async close(): Promise<void> {
    await this.app.close();
  }

  public async givenCleanCatalog(): Promise<this> {
    this.authorizationHeader = undefined;
    this.response = undefined;
    this.directResult = undefined;
    this.directError = undefined;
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

    return this;
  }

  public async givenPersistedLevels(...levels: readonly LevelDefinition[]): Promise<this> {
    for (const level of levels) {
      await this.levelRepository.create(level);
    }
    return this;
  }

  public givenUnauthenticated(): this {
    this.authorizationHeader = undefined;
    return this;
  }

  public givenMalformedBearerToken(): this {
    this.authorizationHeader = 'Bearer not-a-valid-jwt-token';
    return this;
  }

  public givenAuthenticatedAsPlayer(): this {
    this.authorizationHeader = `Bearer ${this.playerBearerToken}`;
    return this;
  }

  public givenAuthenticatedAsAdmin(): this {
    this.authorizationHeader = `Bearer ${this.adminBearerToken}`;
    return this;
  }

  public async whenGetLevels(query = ''): Promise<void> {
    const server = this.app.getHttpServer() as App;
    const suffix = query.length > 0 ? `?${query}` : '';
    this.response = await request(server).get(`/api/v1/levels${suffix}`);
  }

  public async whenPostLevel(body: Record<string, unknown>): Promise<void> {
    const server = this.app.getHttpServer() as App;
    const req = request(server).post('/api/v1/levels');
    if (this.authorizationHeader !== undefined) {
      req.set('Authorization', this.authorizationHeader);
    }
    this.response = await req.send(body);
  }

  public async whenPutLevel(levelId: string, body: Record<string, unknown>): Promise<void> {
    const server = this.app.getHttpServer() as App;
    const req = request(server).put(`/api/v1/levels/${levelId}`);
    if (this.authorizationHeader !== undefined) {
      req.set('Authorization', this.authorizationHeader);
    }
    this.response = await req.send(body);
  }

  /** Sends every body at the same time, as two ADMIN sessions would. */
  public async whenPostingAtTheSameTime(bodies: readonly Record<string, unknown>[]): Promise<void> {
    const server = this.app.getHttpServer() as App;
    this.concurrentResponses = await Promise.all(
      bodies.map((body) => {
        const req = request(server).post('/api/v1/levels');
        if (this.authorizationHeader !== undefined) {
          req.set('Authorization', this.authorizationHeader);
        }
        return req.send(body);
      }),
    );
  }

  public async whenRepositoryUpdatesDirectly(level: LevelDefinition): Promise<void> {
    this.directResult = undefined;
    this.directError = undefined;
    try {
      await this.levelRepository.update(level);
      this.directResult = 'updated';
    } catch (error: unknown) {
      this.directError = error;
    }
  }

  public async whenRepositoryCreatesDirectly(level: LevelDefinition): Promise<void> {
    this.directResult = undefined;
    this.directError = undefined;
    try {
      await this.levelRepository.create(level);
      this.directResult = 'created';
    } catch (error: unknown) {
      this.directError = error;
    }
  }

  public async whenFindingGameViaPublicApi(gameId: string): Promise<void> {
    this.directResult = undefined;
    this.directError = undefined;
    try {
      this.directResult = await this.findGameUseCase.execute({ gameId: GameId.create(gameId) });
    } catch (error: unknown) {
      this.directError = error;
    }
  }

  public async whenFindingLevelIdsViaPublicApi(gameId: string): Promise<void> {
    this.directResult = undefined;
    this.directError = undefined;
    try {
      this.directResult = await this.findLevelIdsUseCase.execute({
        gameId: GameId.create(gameId),
      });
    } catch (error: unknown) {
      this.directError = error;
    }
  }

  public thenOneRequestWasCreatedAndTheOtherRejected(
    rejectedStatus: number,
    rejectedCode: string,
  ): void {
    const statuses = this.concurrentResponses.map((response) => response.status).sort();
    expect(statuses).toEqual([201, rejectedStatus].sort());
    const rejected = this.concurrentResponses.find((response) => response.status !== 201);
    expect((rejected?.body as { error: { code: string } }).error.code).toBe(rejectedCode);
  }

  public async thenDatabaseStoresUniqueKey(
    levelId: string,
    expectedKey: string | null,
  ): Promise<void> {
    const rows = await this.database.prisma.$queryRaw<{ key: string | null }[]>`
      SELECT "unique_payload_key" AS key FROM "levels" WHERE "level_id" = ${levelId}
    `;
    expect(rows).toEqual([{ key: expectedKey }]);
  }

  public thenListResponseReturnsLevels(expectedLevelIds: readonly string[]): void {
    expect(this.response?.status).toBe(200);
    const body = this.response?.body as {
      success: boolean;
      data: { syncedAt: string; levels: readonly LevelDocumentObject[] };
      meta: { timestamp: string };
    };
    expect(body.success).toBe(true);
    expect(body.data.syncedAt).toBe(this.fixedTimestamp);
    expect(body.data.levels.map((level) => level.levelId)).toEqual(expectedLevelIds);
    expect(body.meta).toEqual({ timestamp: this.fixedTimestamp });
  }

  public thenLevelResponseMatches(
    expectedStatus: number,
    expectedLevelId: string,
    expectedVersion: number,
  ): void {
    expect(this.response?.status).toBe(expectedStatus);
    const body = this.response?.body as {
      success: boolean;
      data: LevelDocumentObject;
      meta: { timestamp: string };
    };
    expect(body.success).toBe(true);
    expect(body.data.levelId).toBe(expectedLevelId);
    expect(body.data.version).toBe(expectedVersion);
    expect(body.meta).toEqual({ timestamp: this.fixedTimestamp });
  }

  public thenErrorResponseMatches(expectedStatus: number, expectedCode: string): void {
    expect(this.response?.status).toBe(expectedStatus);
    const body = this.response?.body as {
      success: boolean;
      error: { code: string; message: string; details: readonly unknown[] };
      meta: { timestamp: string };
    };
    expect(body.success).toBe(false);
    expect(body.error.code).toBe(expectedCode);
    expect(Array.isArray(body.error.details)).toBe(true);
    expect(body.meta).toEqual({ timestamp: this.fixedTimestamp });
  }

  public thenErrorResponseHasDetailOn(field: string): void {
    const body = this.response?.body as { error: { details: readonly { field?: string }[] } };
    expect(body.error.details.map((detail) => detail.field)).toContain(field);
  }

  public thenErrorResponseHasNoDetailOn(field: string): void {
    const body = this.response?.body as { error: { details: readonly { field?: string }[] } };
    expect(body.error.details.map((detail) => detail.field)).not.toContain(field);
  }

  public async thenDatabaseStoresLevelVersion(
    levelId: string,
    expectedVersion: number,
  ): Promise<void> {
    const row = await this.database.prisma.level.findUnique({ where: { levelId } });
    expect(row).not.toBeNull();
    expect(row?.version).toBe(expectedVersion);
  }

  public thenDirectCallFailedWithCode(expectedCode: string, expectedField?: string): void {
    expect(this.directError).toBeInstanceOf(DomainError);
    const error = this.directError as DomainError;
    expect(error.code()).toBe(expectedCode);
    if (expectedField !== undefined) {
      expect(error.details().some((detail) => detail.field === expectedField)).toBe(true);
    }
  }

  public thenPublicGameQueryReturned(
    expectedGameId: string,
    expectedMode: 'ENDLESS' | 'LEVELS',
  ): void {
    expect(this.directError).toBeUndefined();
    const output = this.directResult as FindGameOutput;
    expect(output.gameId.value).toBe(expectedGameId);
    expect(output.mode.value).toBe(expectedMode);
    expect(output.statsConfig.rankingOrder.length).toBeGreaterThan(0);
  }

  public thenPublicLevelIdsQueryReturned(expectedIds: readonly string[]): void {
    expect(this.directError).toBeUndefined();
    const ids = this.directResult as readonly LevelId[];
    expect(ids.map((id) => id.value)).toEqual(expectedIds);
  }
}
