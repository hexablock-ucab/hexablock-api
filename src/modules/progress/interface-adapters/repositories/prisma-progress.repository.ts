import { Prisma, PrismaClient } from '@prisma/client';
import { GameId, LevelId, ProgressMode, UserId } from '../../../../shared/domain';
import { ProgressRepository, SyncProgressLockContext } from '../../application';
import { LevelResult, PlayerProgress } from '../../domain';
import { ProgressPersistenceMapper } from '../mappers/progress-persistence.mapper';

type PrismaQueryClient = PrismaClient | Prisma.TransactionClient;

interface LevelProgressWithGameRow {
  readonly user_id: string;
  readonly level_id: string;
  readonly stats: unknown;
  readonly achieved_at: Date;
  readonly game_id: string;
}

export class PrismaProgressRepository implements ProgressRepository {
  constructor(private readonly prisma: PrismaClient) {}

  public async findForGame(
    userId: UserId,
    gameId: GameId,
    mode: ProgressMode,
    levelsOfGame: ReadonlySet<LevelId>,
  ): Promise<PlayerProgress> {
    return this.loadForGame(this.prisma, userId, gameId, mode, levelsOfGame);
  }

  public async findAllForUser(userId: UserId): Promise<readonly PlayerProgress[]> {
    const [gameRows, levelRows] = await Promise.all([
      this.prisma.gameProgress.findMany({
        where: { userId: userId.value },
        orderBy: { gameId: 'asc' },
      }),
      // One query: each level result with the variant its level belongs to.
      this.prisma.$queryRaw<readonly LevelProgressWithGameRow[]>(Prisma.sql`
        SELECT lp.user_id, lp.level_id, lp.stats, lp.achieved_at, l.game_id
        FROM level_progress lp
        JOIN levels l ON l.level_id = lp.level_id
        WHERE lp.user_id = ${userId.value}::uuid
        ORDER BY l.game_id ASC, lp.level_id ASC
      `),
    ]);

    const levelResultsByGame = new Map<string, LevelResult[]>();
    for (const row of levelRows) {
      const results = levelResultsByGame.get(row.game_id) ?? [];
      results.push(ProgressPersistenceMapper.levelProgressFieldsToResult(row));
      levelResultsByGame.set(row.game_id, results);
    }

    return [
      ...gameRows.map((row) => ProgressPersistenceMapper.gameProgressRowToDomain(row)),
      ...Array.from(levelResultsByGame, ([gameId, levelResults]) =>
        PlayerProgress.restore({
          userId,
          gameId: GameId.restore(gameId),
          mode: ProgressMode.levels(),
          endlessResult: null,
          levelResults,
        }),
      ),
    ];
  }

  public async syncWithLock(
    context: SyncProgressLockContext,
    merge: (existing: PlayerProgress) => PlayerProgress,
  ): Promise<PlayerProgress> {
    return this.prisma.$transaction(async (tx) => {
      // Serialize every sync for (userId, gameId), including first-time inserts (docs/domain-model.md §4.2).
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${context.userId.value} || ':' || ${context.gameId.value}))`;

      const existing = await this.loadForGame(
        tx,
        context.userId,
        context.gameId,
        context.mode,
        context.levelsOfGame,
      );
      const merged = merge(existing);

      await this.persistChanges(tx, existing, merged, context.syncedAt.toDate());
      return merged;
    });
  }

  private async loadForGame(
    client: PrismaQueryClient,
    userId: UserId,
    gameId: GameId,
    mode: ProgressMode,
    levelsOfGame: ReadonlySet<LevelId>,
  ): Promise<PlayerProgress> {
    if (mode.isEndless()) {
      const row = await client.gameProgress.findUnique({
        where: {
          userId_gameId: {
            userId: userId.value,
            gameId: gameId.value,
          },
        },
      });

      if (!row) {
        return PlayerProgress.empty(userId, gameId, mode);
      }

      return ProgressPersistenceMapper.gameProgressRowToDomain(row);
    }

    const levelIdValues = Array.from(levelsOfGame, (id) => id.value);
    if (levelIdValues.length === 0) {
      return PlayerProgress.empty(userId, gameId, mode);
    }

    const rows = await client.levelProgress.findMany({
      where: {
        userId: userId.value,
        levelId: { in: levelIdValues },
      },
      orderBy: { levelId: 'asc' },
    });

    return PlayerProgress.restore({
      userId,
      gameId,
      mode,
      endlessResult: null,
      levelResults: rows.map((row) => ProgressPersistenceMapper.levelProgressRowToResult(row)),
    });
  }

  private async persistChanges(
    tx: Prisma.TransactionClient,
    existing: PlayerProgress,
    merged: PlayerProgress,
    updatedAt: Date,
  ): Promise<void> {
    if (merged.mode.isEndless()) {
      const mergedResult = merged.endlessResult;
      if (mergedResult === null) {
        return;
      }

      if (existing.endlessResult !== null && mergedResult.equals(existing.endlessResult)) {
        return;
      }

      const statsJson = mergedResult.stats.toPlainObject() as unknown as Prisma.InputJsonValue;
      const achievedAt = mergedResult.achievedAt.toDate();

      await tx.gameProgress.upsert({
        where: {
          userId_gameId: {
            userId: merged.userId.value,
            gameId: merged.gameId.value,
          },
        },
        create: {
          userId: merged.userId.value,
          gameId: merged.gameId.value,
          stats: statsJson,
          achievedAt,
          updatedAt,
        },
        update: {
          stats: statsJson,
          achievedAt,
          updatedAt,
        },
      });
      return;
    }

    for (const mergedLevel of merged.levelResults.values()) {
      const previous = existing.bestResultFor(mergedLevel.levelId);
      if (previous !== null && mergedLevel.equals(previous)) {
        continue;
      }

      const statsJson = mergedLevel.stats.toPlainObject() as unknown as Prisma.InputJsonValue;
      const achievedAt = mergedLevel.achievedAt.toDate();

      await tx.levelProgress.upsert({
        where: {
          userId_levelId: {
            userId: merged.userId.value,
            levelId: mergedLevel.levelId.value,
          },
        },
        create: {
          userId: merged.userId.value,
          levelId: mergedLevel.levelId.value,
          stats: statsJson,
          achievedAt,
          updatedAt,
        },
        update: {
          stats: statsJson,
          achievedAt,
          updatedAt,
        },
      });
    }
  }
}
