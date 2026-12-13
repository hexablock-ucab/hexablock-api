import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { Prisma, PrismaClient } from '@prisma/client';
import { randomBytes } from 'node:crypto';
import request, { Response } from 'supertest';
import { App } from 'supertest/types';
import { GAME_CATALOG_SEED } from '../../../prisma/seed';
import { AppModule } from '../../../src/app.module';
import { JwtTokenIssuer } from '../../../src/modules/accounts/frameworks/security/jwt-token-issuer';
import { PrismaUserRepository } from '../../../src/modules/accounts/interface-adapters/repositories/prisma-user.repository';
import { JWT_CONFIG } from '../../../src/modules/accounts/interface-adapters/tokens';
import { PrismaLevelRepository } from '../../../src/modules/levels/interface-adapters/repositories/prisma-level-repository';
import { PlayerProgress } from '../../../src/modules/progress/domain';
import { PrismaProgressRepository } from '../../../src/modules/progress/interface-adapters/repositories/prisma-progress.repository';
import { GameId, LevelId, ProgressMode, Timestamp, UserId } from '../../../src/shared/domain';
import { PrismaService } from '../../../src/shared/frameworks/database/prisma.service';
import { configureApp } from '../../../src/shared/frameworks/http/configure-app';
import { CLOCK } from '../../../src/shared/interface-adapters/tokens';
import { UserAccountMother } from '../accounts/user-account.mother';
import { FixedClock } from '../fixed-clock';
import { LevelMother } from '../levels/level.mother';
import { PGliteTestDatabase } from '../pglite-database';
import { ProgressMother } from './progress.mother';

export class ProgressEndpointTestApi {
  public static readonly PLAYER_A_ID = '550e8400-e29b-41d4-a716-446655440000';
  public static readonly PLAYER_B_ID = '660e8400-e29b-41d4-a716-446655440001';
  public static readonly DEFAULT_NOW = '2026-11-28T18:00:00.000Z';

  private readonly database: PGliteTestDatabase;
  private readonly app: INestApplication;
  private readonly fixedTimestamp: string;
  private readonly levelRepository: PrismaLevelRepository;
  private readonly userRepository: PrismaUserRepository;
  private readonly playerAToken: string;
  private readonly playerBToken: string;
  private authorizationHeader: string | undefined;
  private response: Response | undefined;
  private observedLockStatements: string[] = [];

  private constructor(params: {
    database: PGliteTestDatabase;
    app: INestApplication;
    fixedTimestamp: string;
    levelRepository: PrismaLevelRepository;
    userRepository: PrismaUserRepository;
    playerAToken: string;
    playerBToken: string;
  }) {
    this.database = params.database;
    this.app = params.app;
    this.fixedTimestamp = params.fixedTimestamp;
    this.levelRepository = params.levelRepository;
    this.userRepository = params.userRepository;
    this.playerAToken = params.playerAToken;
    this.playerBToken = params.playerBToken;
  }

  public static async start(
    database: PGliteTestDatabase,
    fixedTimestamp = ProgressEndpointTestApi.DEFAULT_NOW,
  ): Promise<ProgressEndpointTestApi> {
    const clock = new FixedClock(fixedTimestamp);
    const jwtConfig = {
      secret: randomBytes(32).toString('hex'),
      expiresInSeconds: 604_800,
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
    const [tokenA, tokenB] = await Promise.all([
      tokenIssuer.issue(
        UserAccountMother.player({
          userId: ProgressEndpointTestApi.PLAYER_A_ID,
          email: 'player-a@example.com',
          username: 'Hexa_Master',
        }),
      ),
      tokenIssuer.issue(
        UserAccountMother.player({
          userId: ProgressEndpointTestApi.PLAYER_B_ID,
          email: 'player-b@example.com',
          username: 'Puzzle_Pro',
        }),
      ),
    ]);

    return new ProgressEndpointTestApi({
      database,
      app,
      fixedTimestamp,
      levelRepository: new PrismaLevelRepository(database.prisma),
      userRepository: new PrismaUserRepository(database.prisma),
      playerAToken: tokenA.accessToken,
      playerBToken: tokenB.accessToken,
    });
  }

  public async close(): Promise<void> {
    await this.app.close();
  }

  public async givenSeededCatalogAndPlayers(): Promise<this> {
    this.authorizationHeader = undefined;
    this.response = undefined;
    this.observedLockStatements = [];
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

    await this.levelRepository.create(LevelMother.hexaFitDefinition({ number: 1 }));
    await this.levelRepository.create(LevelMother.hexaFitDefinition({ number: 2 }));
    await this.levelRepository.create(LevelMother.hexaSortDefinition({ number: 1, seed: 1001 }));
    await this.levelRepository.create(LevelMother.hexaSortDefinition({ number: 2, seed: 1002 }));

    await this.userRepository.save(
      UserAccountMother.player({
        userId: ProgressEndpointTestApi.PLAYER_A_ID,
        email: 'player-a@example.com',
        username: 'Hexa_Master',
      }),
    );
    await this.userRepository.save(
      UserAccountMother.player({
        userId: ProgressEndpointTestApi.PLAYER_B_ID,
        email: 'player-b@example.com',
        username: 'Puzzle_Pro',
      }),
    );

    return this;
  }

  public givenUnauthenticated(): this {
    this.authorizationHeader = undefined;
    return this;
  }

  public givenAuthenticatedAsPlayerA(): this {
    this.authorizationHeader = `Bearer ${this.playerAToken}`;
    return this;
  }

  public givenAuthenticatedAsPlayerB(): this {
    this.authorizationHeader = `Bearer ${this.playerBToken}`;
    return this;
  }

  public async givenSyncedProgress(body: Record<string, unknown>): Promise<this> {
    const server = this.app.getHttpServer() as App;
    const req = request(server).put('/api/v1/progress/sync');
    if (this.authorizationHeader !== undefined) {
      req.set('Authorization', this.authorizationHeader);
    }
    const res = await req.send(body);
    expect(res.status).toBe(200);
    this.response = undefined;
    return this;
  }

  public async whenGetProgress(query = ''): Promise<void> {
    const server = this.app.getHttpServer() as App;
    const suffix = query.length > 0 ? `?${query}` : '';
    const req = request(server).get(`/api/v1/progress${suffix}`);
    if (this.authorizationHeader !== undefined) {
      req.set('Authorization', this.authorizationHeader);
    }
    this.response = await req;
  }

  public async whenPutProgressSync(body: Record<string, unknown>): Promise<void> {
    const server = this.app.getHttpServer() as App;
    const req = request(server).put('/api/v1/progress/sync');
    if (this.authorizationHeader !== undefined) {
      req.set('Authorization', this.authorizationHeader);
    }
    this.response = await req.send(body);
  }

  public async whenRepositorySyncsWithLockObserver(params: {
    userId: string;
    gameId: string;
    score: number;
    achievedAtIso: string;
  }): Promise<void> {
    this.observedLockStatements = [];
    const observedStatements = this.observedLockStatements;
    const realPrisma = this.database.prisma;

    const proxyPrisma = new Proxy(realPrisma, {
      get(target, prop, receiver): unknown {
        if (prop === '$transaction') {
          return async <T>(fn: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> => {
            return target.$transaction(async (tx) => {
              const txProxy = new Proxy(tx, {
                get(txTarget, txProp, txReceiver): unknown {
                  if (txProp === '$executeRaw') {
                    return (
                      strings: TemplateStringsArray,
                      ...values: unknown[]
                    ): Prisma.PrismaPromise<number> => {
                      observedStatements.push(strings.join('$'));
                      return txTarget.$executeRaw(strings, ...values);
                    };
                  }
                  return Reflect.get(txTarget, txProp, txReceiver);
                },
              });
              return fn(txProxy);
            });
          };
        }
        return Reflect.get(target, prop, receiver);
      },
    }) as PrismaClient;

    const repository = new PrismaProgressRepository(proxyPrisma);
    const incoming = ProgressMother.endlessProgress({
      userId: params.userId,
      gameId: params.gameId,
      score: params.score,
      achievedAt: params.achievedAtIso,
    });
    const config = ProgressMother.endlessStatsConfig();

    await repository.syncWithLock(
      {
        userId: UserId.create(params.userId),
        gameId: GameId.create(params.gameId),
        mode: ProgressMode.endless(),
        levelsOfGame: new Set<LevelId>(),
        syncedAt: Timestamp.fromIsoString(this.fixedTimestamp),
      },
      (existing: PlayerProgress) => existing.mergeWith(incoming, config),
    );
  }

  public thenSuccessEnvelopeEquals(expectedStatus: number, expectedData: unknown): void {
    expect(this.response?.status).toBe(expectedStatus);
    expect(this.response?.body).toEqual({
      success: true,
      data: expectedData,
      meta: {
        timestamp: this.fixedTimestamp,
      },
    });
  }

  public thenErrorEnvelopeMatches(
    expectedStatus: number,
    expectedCode: string,
    expectedFields: readonly string[] = [],
  ): void {
    expect(this.response?.status).toBe(expectedStatus);
    const body = this.response?.body as {
      success: boolean;
      error: {
        code: string;
        message: string;
        details: readonly { field: string; issue: string }[];
      };
      meta: { timestamp: string };
    };
    expect(body.success).toBe(false);
    expect(body.error.code).toBe(expectedCode);
    expect(body.meta).toEqual({ timestamp: this.fixedTimestamp });
    for (const field of expectedFields) {
      expect(body.error.details.some((detail) => detail.field === field)).toBe(true);
    }
  }

  public async thenGameProgressRowCountIs(expectedCount: number): Promise<void> {
    const count = await this.database.prisma.gameProgress.count();
    expect(count).toBe(expectedCount);
  }

  public async thenGameProgressUpdatedAtMatchesClock(
    userId: string,
    gameId: string,
  ): Promise<void> {
    const row = await this.database.prisma.gameProgress.findUnique({
      where: { userId_gameId: { userId, gameId } },
    });
    expect(row).not.toBeNull();
    expect(row?.updatedAt.toISOString()).toBe(this.fixedTimestamp);
  }

  public thenAdvisoryTransactionLockWasExecuted(): void {
    expect(
      this.observedLockStatements.some((sql) => sql.includes('pg_advisory_xact_lock(hashtext(')),
    ).toBe(true);
  }
}
