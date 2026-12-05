import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { Prisma } from '@prisma/client';
import { NextFunction, Request, Response as ExpressResponse } from 'express';
import request, { Response } from 'supertest';
import { App } from 'supertest/types';
import { GAME_CATALOG_SEED } from '../../../prisma/seed';
import { AppModule } from '../../../src/app.module';
import {
  FIND_GAME_USE_CASE,
  FIND_LEVEL_IDS_OF_GAME_USE_CASE,
  FindGameInput,
  FindGameOutput,
  FindLevelIdsOfGameInput,
} from '../../../src/modules/levels';
import { LevelDefinition, LevelDocumentObject } from '../../../src/modules/levels/domain';
import { PrismaLevelRepository } from '../../../src/modules/levels/interface-adapters/repositories/prisma-level-repository';
import { AuthenticatedActor } from '../../../src/shared/application/decorators';
import { IUseCase } from '../../../src/shared/application/ports/use-case';
import { DomainError, GameId, LevelId } from '../../../src/shared/domain';
import { PrismaService } from '../../../src/shared/frameworks/database/prisma.service';
import { configureApp } from '../../../src/shared/frameworks/http/configure-app';
import { CLOCK } from '../../../src/shared/interface-adapters/tokens';
import { FixedClock } from '../fixed-clock';
import { PGliteTestDatabase } from '../pglite-database';

interface RequestWithTestUser extends Request {
  user?: AuthenticatedActor | null;
}

export class LevelsEndpointTestApi {
  private readonly database: PGliteTestDatabase;
  private readonly app: INestApplication;
  private readonly fixedTimestamp: string;
  private readonly findGameUseCase: IUseCase<FindGameInput, FindGameOutput>;
  private readonly findLevelIdsUseCase: IUseCase<FindLevelIdsOfGameInput, readonly LevelId[]>;
  private readonly levelRepository: PrismaLevelRepository;
  private currentActor: AuthenticatedActor | null = null;
  private response: Response | undefined;
  private directResult: unknown;
  private directError: unknown;

  private constructor(params: {
    database: PGliteTestDatabase;
    app: INestApplication;
    fixedTimestamp: string;
    findGameUseCase: IUseCase<FindGameInput, FindGameOutput>;
    findLevelIdsUseCase: IUseCase<FindLevelIdsOfGameInput, readonly LevelId[]>;
    levelRepository: PrismaLevelRepository;
  }) {
    this.database = params.database;
    this.app = params.app;
    this.fixedTimestamp = params.fixedTimestamp;
    this.findGameUseCase = params.findGameUseCase;
    this.findLevelIdsUseCase = params.findLevelIdsUseCase;
    this.levelRepository = params.levelRepository;
  }

  public static async start(
    database: PGliteTestDatabase,
    fixedTimestamp = '2026-12-03T18:00:00.000Z',
  ): Promise<LevelsEndpointTestApi> {
    const holder: { actor: AuthenticatedActor | null } = { actor: null };

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(CLOCK)
      .useValue(new FixedClock(fixedTimestamp))
      .overrideProvider(PrismaService)
      .useValue(database.prisma)
      .compile();

    const app = moduleRef.createNestApplication();
    // Test-only middleware simulates the authenticated request populated by the JWT guard of accounts.
    app.use((req: RequestWithTestUser, _res: ExpressResponse, next: NextFunction) => {
      req.user = holder.actor;
      next();
    });
    configureApp(app);
    await app.init();

    const api = new LevelsEndpointTestApi({
      database,
      app,
      fixedTimestamp,
      findGameUseCase: moduleRef.get(FIND_GAME_USE_CASE),
      findLevelIdsUseCase: moduleRef.get(FIND_LEVEL_IDS_OF_GAME_USE_CASE),
      levelRepository: new PrismaLevelRepository(database.prisma),
    });

    Object.defineProperty(api, 'currentActor', {
      get: () => holder.actor,
      set: (value: AuthenticatedActor | null) => {
        holder.actor = value;
      },
    });

    return api;
  }

  public async close(): Promise<void> {
    await this.app.close();
  }

  public async givenCleanCatalog(): Promise<this> {
    this.currentActor = null;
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
    this.currentActor = null;
    return this;
  }

  public givenAuthenticatedAsPlayer(): this {
    this.currentActor = {
      userId: '550e8400-e29b-41d4-a716-446655440000',
      role: 'PLAYER',
    };
    return this;
  }

  public givenAuthenticatedAsAdmin(): this {
    this.currentActor = {
      userId: '110e8400-e29b-41d4-a716-446655440000',
      role: 'ADMIN',
    };
    return this;
  }

  public async whenGetLevels(query = ''): Promise<void> {
    const server = this.app.getHttpServer() as App;
    const suffix = query.length > 0 ? `?${query}` : '';
    this.response = await request(server).get(`/api/v1/levels${suffix}`);
  }

  public async whenPostLevel(body: Record<string, unknown>): Promise<void> {
    const server = this.app.getHttpServer() as App;
    this.response = await request(server).post('/api/v1/levels').send(body);
  }

  public async whenPutLevel(levelId: string, body: Record<string, unknown>): Promise<void> {
    const server = this.app.getHttpServer() as App;
    this.response = await request(server).put(`/api/v1/levels/${levelId}`).send(body);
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
    expect(error.code).toBe(expectedCode);
    if (expectedField !== undefined) {
      expect(error.details.some((detail) => detail.field === expectedField)).toBe(true);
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
