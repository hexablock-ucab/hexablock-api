import { Prisma, PrismaClient } from '@prisma/client';
import { PageRequest } from '../../../../shared/application/page-request';
import {
  GameId,
  LevelId,
  RankingCriterion,
  RankingDirection,
  Timestamp,
  UserId,
  VariantStatsConfig,
} from '../../../../shared/domain';
import {
  EndlessLeaderboardRow,
  LeaderboardPage,
  LeaderboardQuery,
  LevelBasedGlobalLeaderboardRow,
  LevelLeaderboardRow,
} from '../../application';
import { ResultStats } from '../../domain';

const STAT_KEY_PATTERN = /^[a-z][a-zA-Z0-9_]{0,31}$/;
const LEVELS_COMPLETED_KEY = 'levelsCompleted';
const DECIMAL_INTEGER_PATTERN = /^\d+$/;

interface RawSingleProgressRow {
  readonly user_id: string;
  readonly stats: unknown;
  readonly achieved_at: Date | string;
}

interface RawCountRow {
  readonly total: number | bigint | string;
}

function assertSafeStatKey(key: string): string {
  if (!STAT_KEY_PATTERN.test(key)) {
    throw new Error(`Unsafe stat key in VariantStatsConfig: ${key}`);
  }
  return key;
}

function assertSafeDirection(direction: RankingDirection): RankingDirection {
  if (direction !== 'ASC' && direction !== 'DESC') {
    throw new Error(`Unsafe ranking direction in VariantStatsConfig: ${String(direction)}`);
  }
  return direction;
}

function toTimestamp(value: unknown): Timestamp {
  if (value instanceof Date) {
    return Timestamp.fromDate(value);
  }
  if (typeof value === 'string') {
    return Timestamp.fromIsoString(value);
  }
  throw new Error('Unexpected achieved_at column type returned by leaderboard query');
}

function toNonNegativeSafeInteger(value: unknown, field: string): number {
  if (typeof value === 'bigint') {
    if (value < 0n || value > BigInt(Number.MAX_SAFE_INTEGER)) {
      throw new Error(`Aggregated integer out of safe JS range for ${field}`);
    }
    return Number(value);
  }

  if (typeof value === 'number') {
    if (!Number.isSafeInteger(value) || value < 0) {
      throw new Error(`Invalid integer value returned for ${field}`);
    }
    return value;
  }

  if (typeof value === 'string' && DECIMAL_INTEGER_PATTERN.test(value)) {
    const parsed = BigInt(value);
    if (parsed > BigInt(Number.MAX_SAFE_INTEGER)) {
      throw new Error(`Aggregated integer out of safe JS range for ${field}`);
    }
    return Number(parsed);
  }

  throw new Error(`Unexpected numeric value returned for ${field}`);
}

function parseStatsJson(raw: unknown): Readonly<Record<string, number>> {
  const parsed: unknown = typeof raw === 'string' ? JSON.parse(raw) : raw;
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    throw new Error('Unexpected stats JSONB payload returned by leaderboard query');
  }

  const record: Record<string, number> = {};
  for (const [key, value] of Object.entries(parsed as Record<string, unknown>)) {
    record[key] = toNonNegativeSafeInteger(value, `stats.${key}`);
  }
  return record;
}

function formatDirectionWithNulls(direction: RankingDirection, isRequired: boolean): string {
  if (direction === 'ASC' || !isRequired) {
    return `${direction} NULLS LAST`;
  }
  return direction;
}

function buildSingleResultOrderSql(statsConfig: VariantStatsConfig): string {
  const allowedStats = statsConfig.allowedStats;
  return statsConfig.rankingOrder
    .map((criterion: RankingCriterion) => {
      const key = assertSafeStatKey(criterion.key);
      const direction = assertSafeDirection(criterion.direction);
      const isRequired = allowedStats.get(key)?.required ?? false;
      const orderDirection = formatDirectionWithNulls(direction, isRequired);
      return `(stats->>'${key}')::integer ${orderDirection}`;
    })
    .join(', ');
}

function buildGlobalSelectSql(allowedStatKeys: readonly string[]): string {
  return allowedStatKeys
    .map((key) => {
      const safeKey = assertSafeStatKey(key);
      return `SUM((stats->>'${safeKey}')::integer) AS "stat_${safeKey}"`;
    })
    .join(', ');
}

function buildGlobalOrderSql(statsConfig: VariantStatsConfig): string {
  const allowedStats = statsConfig.allowedStats;
  const criteria = statsConfig.globalRankingOrder ?? statsConfig.rankingOrder;
  return criteria
    .map((criterion: RankingCriterion) => {
      const direction = assertSafeDirection(criterion.direction);
      if (criterion.key === LEVELS_COMPLETED_KEY) {
        return `levels_completed ${direction}`;
      }
      const key = assertSafeStatKey(criterion.key);
      const isRequired = allowedStats.get(key)?.required ?? false;
      const orderDirection = formatDirectionWithNulls(direction, isRequired);
      return `"stat_${key}" ${orderDirection}`;
    })
    .join(', ');
}

export class PrismaLeaderboardQuery implements LeaderboardQuery {
  constructor(private readonly prisma: PrismaClient) {}

  public async findEndlessGlobal(
    gameId: GameId,
    statsConfig: VariantStatsConfig,
    page: PageRequest,
  ): Promise<LeaderboardPage<EndlessLeaderboardRow>> {
    const total = await this.prisma.gameProgress.count({
      where: { gameId: gameId.value },
    });

    if (total === 0 || page.offset >= total) {
      return { rows: [], total };
    }

    const orderBySql = buildSingleResultOrderSql(statsConfig);
    const rawRows = await this.prisma.$queryRaw<readonly RawSingleProgressRow[]>(Prisma.sql`
      SELECT user_id, stats, achieved_at
      FROM game_progress
      WHERE game_id = ${gameId.value}
      ORDER BY ${Prisma.raw(orderBySql)}, achieved_at ASC, user_id ASC
      LIMIT ${page.limit} OFFSET ${page.offset}
    `);

    return {
      rows: rawRows.map((row) => ({
        userId: UserId.create(row.user_id),
        stats: ResultStats.restore(parseStatsJson(row.stats)),
        achievedAt: toTimestamp(row.achieved_at),
      })),
      total,
    };
  }

  public async findLevelBasedGlobal(
    levelIds: readonly LevelId[],
    statsConfig: VariantStatsConfig,
    page: PageRequest,
  ): Promise<LeaderboardPage<LevelBasedGlobalLeaderboardRow>> {
    if (levelIds.length === 0) {
      return { rows: [], total: 0 };
    }

    const levelIdValues = levelIds.map((id) => id.value);
    const countRows = await this.prisma.$queryRaw<readonly RawCountRow[]>(Prisma.sql`
      SELECT COUNT(DISTINCT user_id)::integer AS total
      FROM level_progress
      WHERE level_id = ANY(${levelIdValues}::text[])
    `);
    const total = countRows.length > 0 ? toNonNegativeSafeInteger(countRows[0].total, 'total') : 0;

    if (total === 0 || page.offset >= total) {
      return { rows: [], total };
    }

    const allowedStatKeys = Array.from(statsConfig.allowedStats.keys()).sort();
    const statSelectSql = buildGlobalSelectSql(allowedStatKeys);
    const orderBySql = buildGlobalOrderSql(statsConfig);

    const rawRows = await this.prisma.$queryRaw<readonly Record<string, unknown>[]>(Prisma.sql`
      SELECT user_id,
             COUNT(*)::integer AS levels_completed,
             ${Prisma.raw(statSelectSql)},
             MAX(achieved_at) AS achieved_at
      FROM level_progress
      WHERE level_id = ANY(${levelIdValues}::text[])
      GROUP BY user_id
      ORDER BY ${Prisma.raw(orderBySql)}, achieved_at ASC, user_id ASC
      LIMIT ${page.limit} OFFSET ${page.offset}
    `);

    return {
      rows: rawRows.map((row) => {
        const statsRecord: Record<string, number> = {};
        for (const key of allowedStatKeys) {
          const sumValue = row[`stat_${key}`];
          if (sumValue !== null && sumValue !== undefined) {
            statsRecord[key] = toNonNegativeSafeInteger(sumValue, `stats.${key}`);
          }
        }

        return {
          userId: UserId.create(String(row.user_id)),
          levelsCompleted: toNonNegativeSafeInteger(row.levels_completed, 'levelsCompleted'),
          stats: ResultStats.restore(statsRecord),
          achievedAt: toTimestamp(row.achieved_at),
        };
      }),
      total,
    };
  }

  public async findByLevel(
    levelId: LevelId,
    statsConfig: VariantStatsConfig,
    page: PageRequest,
  ): Promise<LeaderboardPage<LevelLeaderboardRow>> {
    const total = await this.prisma.levelProgress.count({
      where: { levelId: levelId.value },
    });

    if (total === 0 || page.offset >= total) {
      return { rows: [], total };
    }

    const orderBySql = buildSingleResultOrderSql(statsConfig);
    const rawRows = await this.prisma.$queryRaw<readonly RawSingleProgressRow[]>(Prisma.sql`
      SELECT user_id, stats, achieved_at
      FROM level_progress
      WHERE level_id = ${levelId.value}
      ORDER BY ${Prisma.raw(orderBySql)}, achieved_at ASC, user_id ASC
      LIMIT ${page.limit} OFFSET ${page.offset}
    `);

    return {
      rows: rawRows.map((row) => ({
        userId: UserId.create(row.user_id),
        stats: ResultStats.restore(parseStatsJson(row.stats)),
        achievedAt: toTimestamp(row.achieved_at),
      })),
      total,
    };
  }
}
