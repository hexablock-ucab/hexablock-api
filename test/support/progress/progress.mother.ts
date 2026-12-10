import { AuthenticatedActor } from '../../../src/shared/application/decorators';
import {
  GameId,
  LevelId,
  ProgressMode,
  Timestamp,
  UserId,
  VariantStatsConfig,
} from '../../../src/shared/domain';
import {
  GameResult,
  LevelResult,
  PlayerProgress,
  ResultStats,
} from '../../../src/modules/progress/domain';

export class ProgressMother {
  public static readonly DEFAULT_USER_ID = '550e8400-e29b-41d4-a716-446655440000';
  public static readonly OTHER_USER_ID = '660e8400-e29b-41d4-a716-446655440001';
  public static readonly NOW = '2026-11-28T18:00:00.000Z';

  public static userId(value = ProgressMother.DEFAULT_USER_ID): UserId {
    return UserId.create(value);
  }

  public static playerActor(
    userId = ProgressMother.DEFAULT_USER_ID,
    role: 'PLAYER' | 'ADMIN' = 'PLAYER',
  ): AuthenticatedActor {
    return { userId, role };
  }

  public static endlessStatsConfig(): VariantStatsConfig {
    return VariantStatsConfig.create({
      allowedStats: {
        score: { required: true, min: 0 },
      },
      rankingOrder: [{ key: 'score', direction: 'DESC' }],
      mergeTieBreakers: [],
    });
  }

  public static fitStatsConfig(): VariantStatsConfig {
    return VariantStatsConfig.create({
      allowedStats: {
        stars: { required: true, min: 1, max: 3 },
        moves: { required: true, min: 1 },
        seconds: { required: true, min: 0 },
      },
      rankingOrder: [
        { key: 'stars', direction: 'DESC' },
        { key: 'moves', direction: 'ASC' },
        { key: 'seconds', direction: 'ASC' },
      ],
      mergeTieBreakers: [],
      globalRankingOrder: [
        { key: 'stars', direction: 'DESC' },
        { key: 'levelsCompleted', direction: 'DESC' },
        { key: 'moves', direction: 'ASC' },
        { key: 'seconds', direction: 'ASC' },
      ],
    });
  }

  public static sortStatsConfig(): VariantStatsConfig {
    return VariantStatsConfig.create({
      allowedStats: {
        stars: { required: true, min: 1, max: 3 },
        moves: { required: true, min: 1 },
        score: { required: false, min: 0 },
      },
      rankingOrder: [
        { key: 'stars', direction: 'DESC' },
        { key: 'moves', direction: 'ASC' },
      ],
      mergeTieBreakers: [{ key: 'score', direction: 'DESC' }],
      globalRankingOrder: [
        { key: 'stars', direction: 'DESC' },
        { key: 'levelsCompleted', direction: 'DESC' },
        { key: 'moves', direction: 'ASC' },
      ],
    });
  }

  public static endlessResult(score: number, achievedAt = '2026-11-28T17:00:00.000Z'): GameResult {
    return GameResult.create(
      { score },
      Timestamp.fromIsoString(achievedAt),
      ProgressMother.endlessStatsConfig(),
    );
  }

  public static fitLevelResult(params: {
    levelId: string;
    stars: number;
    moves: number;
    seconds: number;
    achievedAt?: string;
  }): LevelResult {
    return LevelResult.create(
      LevelId.create(params.levelId),
      { stars: params.stars, moves: params.moves, seconds: params.seconds },
      Timestamp.fromIsoString(params.achievedAt ?? '2026-11-28T16:10:00.000Z'),
      ProgressMother.fitStatsConfig(),
    );
  }

  public static sortLevelResult(params: {
    levelId: string;
    stars: number;
    moves: number;
    score?: number;
    achievedAt?: string;
  }): LevelResult {
    const stats: Record<string, number> = {
      stars: params.stars,
      moves: params.moves,
      ...(params.score !== undefined ? { score: params.score } : {}),
    };

    return LevelResult.create(
      LevelId.create(params.levelId),
      stats,
      Timestamp.fromIsoString(params.achievedAt ?? '2026-11-28T16:25:00.000Z'),
      ProgressMother.sortStatsConfig(),
    );
  }

  public static endlessProgress(params?: {
    userId?: string;
    gameId?: string;
    score?: number | null;
    achievedAt?: string;
  }): PlayerProgress {
    const userId = UserId.create(params?.userId ?? ProgressMother.DEFAULT_USER_ID);
    const gameId = GameId.create(params?.gameId ?? 'hexa-lines');
    const score = params?.score === undefined ? 4250 : params.score;

    if (score === null) {
      return PlayerProgress.empty(userId, gameId, ProgressMode.endless());
    }

    return PlayerProgress.restore({
      userId,
      gameId,
      mode: ProgressMode.endless(),
      endlessResult: ProgressMother.endlessResult(score, params?.achievedAt),
      levelResults: [],
    });
  }

  public static levelBasedProgress(params?: {
    userId?: string;
    gameId?: string;
    levels?: readonly LevelResult[];
  }): PlayerProgress {
    return PlayerProgress.restore({
      userId: UserId.create(params?.userId ?? ProgressMother.DEFAULT_USER_ID),
      gameId: GameId.create(params?.gameId ?? 'hexa-fit'),
      mode: ProgressMode.levels(),
      endlessResult: null,
      levelResults: params?.levels ?? [],
    });
  }

  public static resultStats(entries: Readonly<Record<string, number>>): ResultStats {
    return ResultStats.restore(entries);
  }
}
