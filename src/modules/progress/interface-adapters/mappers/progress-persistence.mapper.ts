import {
  GameProgress as PrismaGameProgress,
  LevelProgress as PrismaLevelProgress,
} from '@prisma/client';
import {
  GameId,
  LevelId,
  ProgressMode,
  Timestamp,
  UserId,
  ValidationError,
} from '../../../../shared/domain';
import { GameResult, LevelResult, PlayerProgress, ResultStats } from '../../domain';

function parseStoredStats(raw: unknown): Readonly<Record<string, number>> {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    throw new ValidationError('Invalid persisted stats payload', [
      { field: 'stats', issue: 'Persisted stats must be a JSON object' },
    ]);
  }

  const record: Record<string, number> = {};
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    if (typeof value !== 'number') {
      throw new ValidationError('Invalid persisted stats payload', [
        { field: `stats.${key}`, issue: 'Persisted stat value must be a number' },
      ]);
    }
    record[key] = value;
  }

  return record;
}

export class ProgressPersistenceMapper {
  public static gameProgressRowToResult(row: PrismaGameProgress): GameResult {
    return GameResult.restore(
      ResultStats.restore(parseStoredStats(row.stats)),
      Timestamp.restore(row.achievedAt),
    );
  }

  public static gameProgressRowToDomain(row: PrismaGameProgress): PlayerProgress {
    return PlayerProgress.restore({
      userId: UserId.create(row.userId),
      gameId: GameId.restore(row.gameId),
      mode: ProgressMode.endless(),
      endlessResult: ProgressPersistenceMapper.gameProgressRowToResult(row),
      levelResults: [],
    });
  }

  public static levelProgressRowToResult(row: PrismaLevelProgress): LevelResult {
    return LevelResult.restore(
      LevelId.restore(row.levelId),
      ResultStats.restore(parseStoredStats(row.stats)),
      Timestamp.restore(row.achievedAt),
    );
  }

  /** The same result from a raw SQL row, whose columns keep their database names. */
  public static levelProgressFieldsToResult(row: {
    readonly level_id: string;
    readonly stats: unknown;
    readonly achieved_at: Date;
  }): LevelResult {
    return LevelResult.restore(
      LevelId.restore(row.level_id),
      ResultStats.restore(parseStoredStats(row.stats)),
      Timestamp.restore(row.achieved_at),
    );
  }
}
