import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { Prisma } from '@prisma/client';
import { randomBytes } from 'node:crypto';
import request, { Response } from 'supertest';
import { App } from 'supertest/types';
import { GAME_CATALOG_SEED, GameSeedEntry } from '../../../prisma/seed';
import { AppModule } from '../../../src/app.module';
import { JwtTokenIssuer } from '../../../src/modules/accounts/frameworks/security/jwt-token-issuer';
import { PrismaUserRepository } from '../../../src/modules/accounts/interface-adapters/repositories/prisma-user.repository';
import { JWT_CONFIG } from '../../../src/modules/accounts/interface-adapters/tokens';
import { PrismaService } from '../../../src/shared/frameworks/database/prisma.service';
import { configureApp } from '../../../src/shared/frameworks/http/configure-app';
import { CLOCK } from '../../../src/shared/interface-adapters/tokens';
import { UserAccountMother } from '../accounts/user-account.mother';
import { FixedClock } from '../fixed-clock';
import { PGliteTestDatabase } from '../pglite-database';
import { TestVariantMother, TestVariantPlayerSpec } from './test-variant.mother';

export class TestVariantGenericityTestApi {
  private readonly database: PGliteTestDatabase;
  private readonly app: INestApplication;
  private readonly fixedTimestamp: string;
  private readonly userRepository: PrismaUserRepository;
  private readonly tokenIssuer: JwtTokenIssuer;
  private readonly tokensByUserId = new Map<string, string>();
  private response: Response | undefined;

  private constructor(params: {
    database: PGliteTestDatabase;
    app: INestApplication;
    fixedTimestamp: string;
    userRepository: PrismaUserRepository;
    tokenIssuer: JwtTokenIssuer;
  }) {
    this.database = params.database;
    this.app = params.app;
    this.fixedTimestamp = params.fixedTimestamp;
    this.userRepository = params.userRepository;
    this.tokenIssuer = params.tokenIssuer;
  }

  public static async start(
    database: PGliteTestDatabase,
    fixedTimestamp = TestVariantMother.DEFAULT_NOW,
  ): Promise<TestVariantGenericityTestApi> {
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

    return new TestVariantGenericityTestApi({
      database,
      app,
      fixedTimestamp,
      userRepository: new PrismaUserRepository(database.prisma),
      tokenIssuer: new JwtTokenIssuer(jwtConfig, clock),
    });
  }

  public async close(): Promise<void> {
    await this.app.close();
  }

  public async givenCleanDatabaseWithVariant(
    variant: GameSeedEntry,
    options: { readonly includeStandardCatalog?: boolean } = {},
  ): Promise<this> {
    this.response = undefined;
    this.tokensByUserId.clear();
    await this.database.resetTables();

    const games: readonly GameSeedEntry[] = options.includeStandardCatalog
      ? [...GAME_CATALOG_SEED, variant]
      : [variant];

    for (const game of games) {
      const statsConfigJson = game.statsConfig as unknown as Prisma.InputJsonValue;
      await this.database.prisma.game.upsert({
        where: { gameId: game.gameId },
        create: {
          gameId: game.gameId,
          name: game.name,
          progressMode: game.progressMode,
          statsConfig: statsConfigJson,
        },
        update: {
          name: game.name,
          progressMode: game.progressMode,
          statsConfig: statsConfigJson,
        },
      });
    }

    return this;
  }

  public async givenPlayers(...players: readonly TestVariantPlayerSpec[]): Promise<this> {
    for (const player of players) {
      const account = UserAccountMother.player(player);
      await this.userRepository.save(account);
      const issued = await this.tokenIssuer.issue(account);
      this.tokensByUserId.set(player.userId, issued.accessToken);
    }
    return this;
  }

  public async givenSyncedEndlessScoreViaHttp(params: {
    readonly player: TestVariantPlayerSpec;
    readonly gameId: string;
    readonly score: number;
    readonly achievedAt: string;
  }): Promise<this> {
    const token = this.tokensByUserId.get(params.player.userId);
    const server = this.app.getHttpServer() as App;
    const res = await request(server)
      .put('/api/v1/progress/sync')
      .set('Authorization', `Bearer ${token}`)
      .send({
        gameId: params.gameId,
        stats: { score: params.score },
        achievedAt: params.achievedAt,
      });
    expect(res.status).toBe(200);
    return this;
  }

  public async whenGlobalLeaderboardIsRequested(gameId: string): Promise<void> {
    const server = this.app.getHttpServer() as App;
    this.response = await request(server).get(`/api/v1/leaderboards/${gameId}`);
  }

  public thenEndlessLeaderboardEquals(params: {
    readonly gameId: string;
    readonly entries: readonly {
      readonly rank: number;
      readonly userId: string;
      readonly username: string;
      readonly score: number;
      readonly achievedAt: string;
    }[];
  }): void {
    expect(this.response?.status).toBe(200);
    expect(this.response?.body).toEqual({
      success: true,
      data: {
        gameId: params.gameId,
        progressMode: 'ENDLESS',
        entries: params.entries.map((entry) => ({
          rank: entry.rank,
          userId: entry.userId,
          username: entry.username,
          stats: { score: entry.score },
          achievedAt: entry.achievedAt,
        })),
      },
      meta: {
        timestamp: this.fixedTimestamp,
        pagination: {
          limit: 50,
          offset: 0,
          total: params.entries.length,
        },
      },
    });
  }
}
