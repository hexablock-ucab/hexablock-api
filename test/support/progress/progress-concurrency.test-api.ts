import { Prisma } from '@prisma/client';
import { execFile } from 'node:child_process';
import path from 'node:path';
import { promisify } from 'node:util';
import { GAME_CATALOG_SEED } from '../../../prisma/seed';
import { PrismaUserRepository } from '../../../src/modules/accounts/interface-adapters/repositories/prisma-user.repository';
import { PrismaLevelRepository } from '../../../src/modules/levels/interface-adapters/repositories/prisma-level-repository';
import { PlayerProgress } from '../../../src/modules/progress/domain';
import { PrismaProgressRepository } from '../../../src/modules/progress/interface-adapters/repositories/prisma-progress.repository';
import { GameId, LevelId, ProgressMode, Timestamp, UserId } from '../../../src/shared/domain';
import { PrismaService } from '../../../src/shared/frameworks/database/prisma.service';
import { UserAccountMother } from '../accounts/user-account.mother';
import { LevelMother } from '../levels/level.mother';
import { ProgressMother } from './progress.mother';

const execFileAsync = promisify(execFile);
const REPO_ROOT = path.resolve(__dirname, '..', '..', '..');

function withMinimumConnectionLimit(rawUrl: string, minConnections = 8): string {
  const parsed = new URL(rawUrl);
  const current = Number(parsed.searchParams.get('connection_limit'));
  if (!Number.isInteger(current) || current < minConnections) {
    parsed.searchParams.set('connection_limit', String(minConnections));
  }
  return parsed.toString();
}

export class ProgressConcurrencyTestApi {
  private static readonly SYNCED_AT = Timestamp.fromIsoString('2026-11-28T18:00:00.000Z');
  private readonly prisma: PrismaService;
  private readonly progressRepository: PrismaProgressRepository;
  private readonly levelRepository: PrismaLevelRepository;
  private readonly userRepository: PrismaUserRepository;
  private roundUserIds: string[] = [];

  private constructor(prisma: PrismaService) {
    this.prisma = prisma;
    this.progressRepository = new PrismaProgressRepository(prisma);
    this.levelRepository = new PrismaLevelRepository(prisma);
    this.userRepository = new PrismaUserRepository(prisma);
  }

  public static async start(rawDatabaseUrl: string): Promise<ProgressConcurrencyTestApi> {
    const databaseUrl = withMinimumConnectionLimit(rawDatabaseUrl);
    await ProgressConcurrencyTestApi.applyMigrations(databaseUrl);

    const prisma = new PrismaService(databaseUrl);
    await prisma.$connect();
    return new ProgressConcurrencyTestApi(prisma);
  }

  private static async applyMigrations(databaseUrl: string): Promise<void> {
    // Invoke Prisma CLI via Node directly to avoid CVE-2024-27980 spawn EINVAL on Windows .cmd shims.
    const prismaCliPath = require.resolve('prisma/build/index.js');

    await execFileAsync(process.execPath, [prismaCliPath, 'migrate', 'deploy'], {
      cwd: REPO_ROOT,
      env: {
        ...process.env,
        DATABASE_URL: databaseUrl,
        DIRECT_URL: databaseUrl,
      },
    });
  }

  public async close(): Promise<void> {
    await this.resetTables();
    await this.prisma.$disconnect();
  }

  public async givenSeededCatalogAndUsers(rounds: number): Promise<this> {
    this.roundUserIds = [];
    await this.resetTables();

    for (const game of GAME_CATALOG_SEED) {
      await this.prisma.game.create({
        data: {
          gameId: game.gameId,
          name: game.name,
          progressMode: game.progressMode,
          statsConfig: game.statsConfig as unknown as Prisma.InputJsonValue,
        },
      });
    }

    for (let number = 1; number <= 5; number += 1) {
      await this.levelRepository.create(LevelMother.hexaFitDefinition({ number }));
    }

    for (let round = 0; round < rounds; round += 1) {
      const suffix = String(round + 1).padStart(4, '0');
      const userId = `550e8400-e29b-41d4-a716-44665544${suffix}`;
      await this.userRepository.save(
        UserAccountMother.player({
          userId,
          email: `concurrent-player-${suffix}@example.com`,
          username: `Concurrent_${suffix}`,
        }),
      );
      this.roundUserIds.push(userId);
    }

    return this;
  }

  public async whenRunningConcurrentEndlessFirstSyncRounds(): Promise<void> {
    const gameId = GameId.create('hexa-lines');
    const statsConfig = ProgressMother.endlessStatsConfig();
    const baseScores = [1200, 4800, 3500, 2900];

    for (let round = 0; round < this.roundUserIds.length; round += 1) {
      const userId = UserId.create(this.roundUserIds[round]);
      // Rotate submission order each round so the winning score arrives from different tasks.
      const rotated = baseScores.map((_, idx) => baseScores[(idx + round) % baseScores.length]);

      await Promise.all(
        rotated.map((score, idx) => {
          const incoming = ProgressMother.endlessProgress({
            userId: userId.value,
            gameId: gameId.value,
            score,
            achievedAt: `2026-11-28T17:${String(10 + idx).padStart(2, '0')}:00.000Z`,
          });

          return this.progressRepository.syncWithLock(
            {
              userId,
              gameId,
              mode: ProgressMode.endless(),
              levelsOfGame: new Set<LevelId>(),
              syncedAt: ProgressConcurrencyTestApi.SYNCED_AT,
            },
            (existing: PlayerProgress) => existing.mergeWith(incoming, statsConfig),
          );
        }),
      );
    }
  }

  public async whenRunningConcurrentLevelFirstSyncRounds(): Promise<void> {
    const gameId = GameId.create('hexa-fit');
    const statsConfig = ProgressMother.fitStatsConfig();
    const levelsOfGame = new Set<LevelId>([
      LevelId.create('hexa-fit-001'),
      LevelId.create('hexa-fit-002'),
      LevelId.create('hexa-fit-003'),
      LevelId.create('hexa-fit-004'),
      LevelId.create('hexa-fit-005'),
    ]);

    for (const rawUserId of this.roundUserIds) {
      const userId = UserId.create(rawUserId);
      const devicePayloads: readonly PlayerProgress[] = [
        ProgressMother.levelBasedProgress({
          userId: userId.value,
          gameId: gameId.value,
          levels: [
            ProgressMother.fitLevelResult({
              levelId: 'hexa-fit-001',
              stars: 2,
              moves: 8,
              seconds: 40,
            }),
            ProgressMother.fitLevelResult({
              levelId: 'hexa-fit-002',
              stars: 3,
              moves: 5,
              seconds: 25,
            }),
          ],
        }),
        ProgressMother.levelBasedProgress({
          userId: userId.value,
          gameId: gameId.value,
          levels: [
            ProgressMother.fitLevelResult({
              levelId: 'hexa-fit-001',
              stars: 3,
              moves: 4,
              seconds: 22,
            }),
            ProgressMother.fitLevelResult({
              levelId: 'hexa-fit-003',
              stars: 2,
              moves: 7,
              seconds: 35,
            }),
          ],
        }),
        ProgressMother.levelBasedProgress({
          userId: userId.value,
          gameId: gameId.value,
          levels: [
            ProgressMother.fitLevelResult({
              levelId: 'hexa-fit-002',
              stars: 1,
              moves: 12,
              seconds: 60,
            }),
            ProgressMother.fitLevelResult({
              levelId: 'hexa-fit-004',
              stars: 3,
              moves: 4,
              seconds: 19,
            }),
          ],
        }),
        ProgressMother.levelBasedProgress({
          userId: userId.value,
          gameId: gameId.value,
          levels: [
            ProgressMother.fitLevelResult({
              levelId: 'hexa-fit-003',
              stars: 3,
              moves: 6,
              seconds: 28,
            }),
            ProgressMother.fitLevelResult({
              levelId: 'hexa-fit-005',
              stars: 2,
              moves: 9,
              seconds: 44,
            }),
          ],
        }),
      ];

      await Promise.all(
        devicePayloads.map((incoming) =>
          this.progressRepository.syncWithLock(
            {
              userId,
              gameId,
              mode: ProgressMode.levels(),
              levelsOfGame,
              syncedAt: ProgressConcurrencyTestApi.SYNCED_AT,
            },
            (existing: PlayerProgress) => existing.mergeWith(incoming, statsConfig),
          ),
        ),
      );
    }
  }

  public async thenEveryRoundPersistedBestEndlessScore(expectedScore: number): Promise<void> {
    for (const userId of this.roundUserIds) {
      const row = await this.prisma.gameProgress.findUnique({
        where: {
          userId_gameId: {
            userId,
            gameId: 'hexa-lines',
          },
        },
      });
      expect(row).not.toBeNull();
      expect(row?.stats).toEqual({ score: expectedScore });
    }
  }

  public async thenEveryRoundPersistedFullBestLevelUnion(): Promise<void> {
    const expectedByLevel: Readonly<Record<string, Readonly<Record<string, number>>>> = {
      'hexa-fit-001': { moves: 4, seconds: 22, stars: 3 },
      'hexa-fit-002': { moves: 5, seconds: 25, stars: 3 },
      'hexa-fit-003': { moves: 6, seconds: 28, stars: 3 },
      'hexa-fit-004': { moves: 4, seconds: 19, stars: 3 },
      'hexa-fit-005': { moves: 9, seconds: 44, stars: 2 },
    };

    for (const userId of this.roundUserIds) {
      const rows = await this.prisma.levelProgress.findMany({
        where: { userId },
        orderBy: { levelId: 'asc' },
      });
      expect(rows).toHaveLength(5);
      for (const row of rows) {
        expect(row.stats).toEqual(expectedByLevel[row.levelId]);
      }
    }
  }

  private async resetTables(): Promise<void> {
    await this.prisma.$executeRawUnsafe(
      'TRUNCATE TABLE "level_progress", "game_progress", "levels", "users", "games" CASCADE',
    );
  }
}
