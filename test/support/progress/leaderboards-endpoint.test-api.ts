import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { Prisma } from '@prisma/client';
import { randomBytes } from 'node:crypto';
import request, { Response } from 'supertest';
import { App } from 'supertest/types';
import { GAME_CATALOG_SEED } from '../../../prisma/seed';
import { AppModule } from '../../../src/app.module';
import { JwtTokenIssuer } from '../../../src/modules/accounts/frameworks/security/jwt-token-issuer';
import { PrismaUserRepository } from '../../../src/modules/accounts/interface-adapters/repositories/prisma-user.repository';
import { JWT_CONFIG } from '../../../src/modules/accounts/interface-adapters/tokens';
import { PrismaLevelRepository } from '../../../src/modules/levels/interface-adapters/repositories/prisma-level-repository';
import { GameResult, LevelResult } from '../../../src/modules/progress/domain';
import { LevelId, Timestamp, VariantStatsConfig } from '../../../src/shared/domain';
import { PrismaService } from '../../../src/shared/frameworks/database/prisma.service';
import { configureApp } from '../../../src/shared/frameworks/http/configure-app';
import { CLOCK } from '../../../src/shared/interface-adapters/tokens';
import { UserAccountMother } from '../accounts/user-account.mother';
import { FixedClock } from '../fixed-clock';
import { LevelMother } from '../levels/level.mother';
import { PGliteTestDatabase } from '../pglite-database';

export interface SeededPlayerSpec {
  readonly userId: string;
  readonly email: string;
  readonly username: string;
}

export class LeaderboardsEndpointTestApi {
  public static readonly DEFAULT_NOW = '2026-11-28T18:00:00.000Z';

  public static readonly PLAYER_1: SeededPlayerSpec = {
    userId: '110e8400-e29b-41d4-a716-446655440001',
    email: 'player-1@example.com',
    username: 'Alpha_One',
  };

  public static readonly PLAYER_2: SeededPlayerSpec = {
    userId: '220e8400-e29b-41d4-a716-446655440002',
    email: 'player-2@example.com',
    username: 'Beta_Two',
  };

  public static readonly PLAYER_3: SeededPlayerSpec = {
    userId: '330e8400-e29b-41d4-a716-446655440003',
    email: 'player-3@example.com',
    username: 'Gamma_Three',
  };

  public static readonly PLAYER_4: SeededPlayerSpec = {
    userId: '440e8400-e29b-41d4-a716-446655440004',
    email: 'player-4@example.com',
    username: 'Delta_Four',
  };

  public static readonly PLAYER_5: SeededPlayerSpec = {
    userId: '550e8400-e29b-41d4-a716-446655440005',
    email: 'player-5@example.com',
    username: 'Epsilon_Five',
  };

  private readonly database: PGliteTestDatabase;
  private readonly app: INestApplication;
  private readonly fixedTimestamp: string;
  private readonly levelRepository: PrismaLevelRepository;
  private readonly userRepository: PrismaUserRepository;
  private readonly tokensByUserId: ReadonlyMap<string, string>;
  private response: Response | undefined;

  private constructor(params: {
    database: PGliteTestDatabase;
    app: INestApplication;
    fixedTimestamp: string;
    levelRepository: PrismaLevelRepository;
    userRepository: PrismaUserRepository;
    tokensByUserId: ReadonlyMap<string, string>;
  }) {
    this.database = params.database;
    this.app = params.app;
    this.fixedTimestamp = params.fixedTimestamp;
    this.levelRepository = params.levelRepository;
    this.userRepository = params.userRepository;
    this.tokensByUserId = params.tokensByUserId;
  }

  public static async start(
    database: PGliteTestDatabase,
    fixedTimestamp = LeaderboardsEndpointTestApi.DEFAULT_NOW,
  ): Promise<LeaderboardsEndpointTestApi> {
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
    const players = [
      LeaderboardsEndpointTestApi.PLAYER_1,
      LeaderboardsEndpointTestApi.PLAYER_2,
      LeaderboardsEndpointTestApi.PLAYER_3,
      LeaderboardsEndpointTestApi.PLAYER_4,
      LeaderboardsEndpointTestApi.PLAYER_5,
    ];
    const tokensByUserId = new Map<string, string>();
    for (const player of players) {
      const issued = await tokenIssuer.issue(UserAccountMother.player(player));
      tokensByUserId.set(player.userId, issued.accessToken);
    }

    return new LeaderboardsEndpointTestApi({
      database,
      app,
      fixedTimestamp,
      levelRepository: new PrismaLevelRepository(database.prisma),
      userRepository: new PrismaUserRepository(database.prisma),
      tokensByUserId,
    });
  }

  public async close(): Promise<void> {
    await this.app.close();
  }

  public async givenSeededCatalogAndPlayers(): Promise<this> {
    this.response = undefined;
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

    const players = [
      LeaderboardsEndpointTestApi.PLAYER_1,
      LeaderboardsEndpointTestApi.PLAYER_2,
      LeaderboardsEndpointTestApi.PLAYER_3,
      LeaderboardsEndpointTestApi.PLAYER_4,
      LeaderboardsEndpointTestApi.PLAYER_5,
    ];
    for (const player of players) {
      await this.userRepository.save(UserAccountMother.player(player));
    }

    return this;
  }

  public async givenSyncedEndlessProgress(params: {
    player: SeededPlayerSpec;
    gameId: string;
    score: number;
    achievedAt: string;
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

  public async givenSyncedLevelProgress(params: {
    player: SeededPlayerSpec;
    gameId: string;
    levels: readonly {
      readonly levelId: string;
      readonly stats: Readonly<Record<string, number>>;
      readonly achievedAt: string;
    }[];
  }): Promise<this> {
    const token = this.tokensByUserId.get(params.player.userId);
    const server = this.app.getHttpServer() as App;
    const res = await request(server)
      .put('/api/v1/progress/sync')
      .set('Authorization', `Bearer ${token}`)
      .send({
        gameId: params.gameId,
        levels: params.levels,
      });
    expect(res.status).toBe(200);
    return this;
  }

  public async whenGetGlobalLeaderboard(gameId: string, query = ''): Promise<void> {
    const server = this.app.getHttpServer() as App;
    const suffix = query.length > 0 ? `?${query}` : '';
    this.response = await request(server).get(`/api/v1/leaderboards/${gameId}${suffix}`);
  }

  public async whenGetLevelLeaderboard(gameId: string, levelId: string, query = ''): Promise<void> {
    const server = this.app.getHttpServer() as App;
    const suffix = query.length > 0 ? `?${query}` : '';
    this.response = await request(server).get(
      `/api/v1/leaderboards/${gameId}/levels/${levelId}${suffix}`,
    );
  }

  public thenPaginatedEnvelopeEquals(
    expectedStatus: number,
    expectedData: unknown,
    expectedPagination: { readonly limit: number; readonly offset: number; readonly total: number },
  ): void {
    expect(this.response?.status).toBe(expectedStatus);
    expect(this.response?.body).toEqual({
      success: true,
      data: expectedData,
      meta: {
        timestamp: this.fixedTimestamp,
        pagination: expectedPagination,
      },
    });
  }

  public thenEndlessSqlOrderMatchesDomainOrder(statsConfig: VariantStatsConfig): void {
    const body = this.response?.body as {
      data: {
        entries: readonly {
          readonly userId: string;
          readonly stats: Readonly<Record<string, number>>;
          readonly achievedAt: string;
        }[];
      };
    };

    const entries = body.data.entries;
    expect(entries.length).toBeGreaterThan(1);

    for (let index = 0; index < entries.length - 1; index += 1) {
      const current = entries[index];
      const next = entries[index + 1];
      const currentResult = GameResult.create(
        current.stats,
        Timestamp.fromIsoString(current.achievedAt),
        statsConfig,
      );
      const nextResult = GameResult.create(
        next.stats,
        Timestamp.fromIsoString(next.achievedAt),
        statsConfig,
      );

      const currentBetter = currentResult.isBetterThan(nextResult, statsConfig);
      const nextBetter = nextResult.isBetterThan(currentResult, statsConfig);
      if (!currentBetter && !nextBetter) {
        expect(current.userId < next.userId).toBe(true);
      } else {
        expect(currentBetter).toBe(true);
      }
    }
  }

  public thenLevelSqlOrderMatchesDomainOrder(
    levelId: string,
    statsConfig: VariantStatsConfig,
  ): void {
    const body = this.response?.body as {
      data: {
        entries: readonly {
          readonly userId: string;
          readonly stats: Readonly<Record<string, number>>;
          readonly achievedAt: string;
        }[];
      };
    };

    const entries = body.data.entries;
    expect(entries.length).toBeGreaterThan(1);
    const parsedLevelId = LevelId.create(levelId);

    for (let index = 0; index < entries.length - 1; index += 1) {
      const current = entries[index];
      const next = entries[index + 1];
      const currentResult = LevelResult.create(
        parsedLevelId,
        current.stats,
        Timestamp.fromIsoString(current.achievedAt),
        statsConfig,
      );
      const nextResult = LevelResult.create(
        parsedLevelId,
        next.stats,
        Timestamp.fromIsoString(next.achievedAt),
        statsConfig,
      );

      // Compare via RANK-1 only (excluding merge-only tie-breakers such as informative score).
      const rankDelta = statsConfig.compare(
        { stats: currentResult.stats.entries(), achievedAt: currentResult.achievedAt },
        { stats: nextResult.stats.entries(), achievedAt: nextResult.achievedAt },
        false,
      );

      if (rankDelta === 0) {
        expect(current.userId < next.userId).toBe(true);
      } else {
        expect(rankDelta).toBeLessThan(0);
      }
    }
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
}
