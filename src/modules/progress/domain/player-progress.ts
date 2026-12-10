import {
  GameId,
  LevelId,
  ProgressMode,
  StatEntriesInput,
  Timestamp,
  UserId,
  ValidationError,
  VariantStatsConfig,
} from '../../../shared/domain';
import { ClockSkewTolerance } from './clock-skew-tolerance';
import { GameResult } from './game-result';
import { LevelResult } from './level-result';

export interface EndlessSubmissionInput {
  readonly stats: StatEntriesInput;
  readonly achievedAt: Timestamp;
}

export interface LevelSubmissionInput {
  readonly levelId: LevelId;
  readonly stats: StatEntriesInput;
  readonly achievedAt: Timestamp;
}

export interface ProgressSubmissionInput {
  readonly userId: UserId;
  readonly gameId: GameId;
  readonly mode: ProgressMode;
  readonly statsConfig: VariantStatsConfig;
  readonly hasStatsField: boolean;
  readonly hasAchievedAtField: boolean;
  readonly hasLevelsField?: boolean;
  readonly endlessSubmission?: EndlessSubmissionInput;
  readonly levelSubmissions?: readonly LevelSubmissionInput[];
  readonly levelsOfGame: ReadonlySet<LevelId>;
  readonly now: Timestamp;
  readonly clockSkewTolerance?: ClockSkewTolerance;
}

export interface RestorePlayerProgressInput {
  readonly userId: UserId;
  readonly gameId: GameId;
  readonly mode: ProgressMode;
  readonly endlessResult: GameResult | null;
  readonly levelResults: readonly LevelResult[];
}

export class PlayerProgress {
  private readonly ownerUserId: UserId;
  private readonly variantGameId: GameId;
  private readonly progressMode: ProgressMode;
  private readonly bestEndlessResult: GameResult | null;
  private readonly completedLevels: ReadonlyMap<string, LevelResult>;

  private constructor(
    userId: UserId,
    gameId: GameId,
    mode: ProgressMode,
    endlessResult: GameResult | null,
    completedLevels: ReadonlyMap<string, LevelResult>,
  ) {
    this.ownerUserId = userId;
    this.variantGameId = gameId;
    this.progressMode = mode;
    this.bestEndlessResult = endlessResult;
    this.completedLevels = completedLevels;
  }

  public static empty(userId: UserId, gameId: GameId, mode: ProgressMode): PlayerProgress {
    return new PlayerProgress(userId, gameId, mode, null, new Map());
  }

  public static restore(input: RestorePlayerProgressInput): PlayerProgress {
    if (input.mode.isEndless() && input.levelResults.length > 0) {
      throw new ValidationError('Invalid progress state', [
        {
          field: 'levels',
          issue: 'ENDLESS progress cannot contain level results',
        },
      ]);
    }

    if (input.mode.isLevelBased() && input.endlessResult !== null) {
      throw new ValidationError('Invalid progress state', [
        {
          field: 'stats',
          issue: 'LEVELS progress cannot contain an endless result',
        },
      ]);
    }

    const levelMap = new Map<string, LevelResult>();
    for (const result of input.levelResults) {
      levelMap.set(result.levelId.value, result);
    }

    return new PlayerProgress(
      input.userId,
      input.gameId,
      input.mode,
      input.endlessResult,
      levelMap,
    );
  }

  public static fromSubmission(input: ProgressSubmissionInput): PlayerProgress {
    const tolerance = input.clockSkewTolerance ?? ClockSkewTolerance.default();

    if (input.mode.isEndless()) {
      return PlayerProgress.fromEndlessSubmission(input, tolerance);
    }

    return PlayerProgress.fromLevelBasedSubmission(input, tolerance);
  }

  private static fromEndlessSubmission(
    input: ProgressSubmissionInput,
    tolerance: ClockSkewTolerance,
  ): PlayerProgress {
    if (input.hasLevelsField || input.levelSubmissions !== undefined) {
      throw new ValidationError('Invalid progress payload', [
        {
          field: 'levels',
          issue: 'levels is not allowed for ENDLESS variants',
        },
      ]);
    }

    if (input.hasStatsField !== input.hasAchievedAtField) {
      throw new ValidationError('Invalid progress payload', [
        {
          field: input.hasStatsField ? 'achievedAt' : 'stats',
          issue: 'stats and achievedAt must be provided together',
        },
      ]);
    }

    if (input.endlessSubmission === undefined) {
      return PlayerProgress.empty(input.userId, input.gameId, input.mode);
    }

    const gameResult = GameResult.create(
      input.endlessSubmission.stats,
      input.endlessSubmission.achievedAt,
      input.statsConfig,
      'stats',
    );
    tolerance.assertAcceptable(gameResult.achievedAt, input.now, 'achievedAt');

    return new PlayerProgress(input.userId, input.gameId, input.mode, gameResult, new Map());
  }

  private static fromLevelBasedSubmission(
    input: ProgressSubmissionInput,
    tolerance: ClockSkewTolerance,
  ): PlayerProgress {
    if (input.hasStatsField || input.endlessSubmission !== undefined) {
      throw new ValidationError('Invalid progress payload', [
        {
          field: 'stats',
          issue: 'stats is not allowed for LEVELS variants',
        },
      ]);
    }

    if (input.hasAchievedAtField) {
      throw new ValidationError('Invalid progress payload', [
        {
          field: 'achievedAt',
          issue: 'achievedAt is not allowed for LEVELS variants',
        },
      ]);
    }

    const submissions = input.levelSubmissions;
    if (submissions === undefined || submissions.length === 0) {
      return PlayerProgress.empty(input.userId, input.gameId, input.mode);
    }

    const allowedLevelIds = new Set(Array.from(input.levelsOfGame, (id) => id.value));
    const levelMap = new Map<string, LevelResult>();

    for (let index = 0; index < submissions.length; index += 1) {
      const item = submissions[index];
      const levelKey = item.levelId.value;
      const itemPrefix = `levels[${index}]`;

      if (levelMap.has(levelKey)) {
        throw new ValidationError('Invalid progress payload', [
          {
            field: `${itemPrefix}.levelId`,
            issue: `Duplicate levelId "${levelKey}" in submission`,
          },
        ]);
      }

      if (!allowedLevelIds.has(levelKey)) {
        throw new ValidationError('Invalid progress payload', [
          {
            field: `${itemPrefix}.levelId`,
            issue: `Level "${levelKey}" does not belong to game "${input.gameId.value}"`,
          },
        ]);
      }

      const levelResult = LevelResult.create(
        item.levelId,
        item.stats,
        item.achievedAt,
        input.statsConfig,
        `${itemPrefix}.stats`,
      );
      tolerance.assertAcceptable(levelResult.achievedAt, input.now, `${itemPrefix}.achievedAt`);

      levelMap.set(levelKey, levelResult);
    }

    return new PlayerProgress(input.userId, input.gameId, input.mode, null, levelMap);
  }

  public get userId(): UserId {
    return this.ownerUserId;
  }

  public get gameId(): GameId {
    return this.variantGameId;
  }

  public get mode(): ProgressMode {
    return this.progressMode;
  }

  public get endlessResult(): GameResult | null {
    return this.bestEndlessResult;
  }

  public get levelResults(): ReadonlyMap<LevelId, LevelResult> {
    const sorted = Array.from(this.completedLevels.values()).sort((a, b) =>
      a.levelId.value.localeCompare(b.levelId.value),
    );
    const map = new Map<LevelId, LevelResult>();
    for (const result of sorted) {
      map.set(result.levelId, result);
    }
    return map;
  }

  public bestResultFor(levelId: LevelId): LevelResult | null {
    return this.completedLevels.get(levelId.value) ?? null;
  }

  public hasCompleted(levelId: LevelId): boolean {
    return this.completedLevels.has(levelId.value);
  }

  public completedLevelCount(): number {
    return this.completedLevels.size;
  }

  public isEmpty(): boolean {
    return this.progressMode.isEndless()
      ? this.bestEndlessResult === null
      : this.completedLevels.size === 0;
  }

  public mergeWith(incoming: PlayerProgress, statsConfig: VariantStatsConfig): PlayerProgress {
    if (!this.ownerUserId.equals(incoming.ownerUserId)) {
      throw new ValidationError('Cannot merge progress of different users', [
        {
          field: 'userId',
          issue: 'Progress entries must belong to the same user',
        },
      ]);
    }

    if (!this.variantGameId.equals(incoming.variantGameId)) {
      throw new ValidationError('Cannot merge progress of different games', [
        {
          field: 'gameId',
          issue: 'Progress entries must belong to the same game',
        },
      ]);
    }

    if (!this.progressMode.equals(incoming.progressMode)) {
      throw new ValidationError('Cannot merge progress of different modes', [
        {
          field: 'progressMode',
          issue: 'Progress entries must share the same progress mode',
        },
      ]);
    }

    if (this.progressMode.isEndless()) {
      const mergedResult = this.pickBetterEndlessResult(
        this.bestEndlessResult,
        incoming.bestEndlessResult,
        statsConfig,
      );
      return new PlayerProgress(
        this.ownerUserId,
        this.variantGameId,
        this.progressMode,
        mergedResult,
        new Map(),
      );
    }

    const mergedLevels = new Map<string, LevelResult>(this.completedLevels);
    for (const [levelKey, incomingLevel] of incoming.completedLevels.entries()) {
      const existingLevel = mergedLevels.get(levelKey);
      if (!existingLevel || incomingLevel.isBetterThan(existingLevel, statsConfig)) {
        mergedLevels.set(levelKey, incomingLevel);
      }
    }

    return new PlayerProgress(
      this.ownerUserId,
      this.variantGameId,
      this.progressMode,
      null,
      mergedLevels,
    );
  }

  public equals(other: PlayerProgress): boolean {
    if (
      !this.ownerUserId.equals(other.ownerUserId) ||
      !this.variantGameId.equals(other.variantGameId) ||
      !this.progressMode.equals(other.progressMode)
    ) {
      return false;
    }

    if (this.bestEndlessResult === null && other.bestEndlessResult !== null) {
      return false;
    }
    if (this.bestEndlessResult !== null && other.bestEndlessResult === null) {
      return false;
    }
    if (
      this.bestEndlessResult !== null &&
      other.bestEndlessResult !== null &&
      !this.bestEndlessResult.equals(other.bestEndlessResult)
    ) {
      return false;
    }

    if (this.completedLevels.size !== other.completedLevels.size) {
      return false;
    }

    for (const [levelKey, result] of this.completedLevels.entries()) {
      const otherResult = other.completedLevels.get(levelKey);
      if (!otherResult || !result.equals(otherResult)) {
        return false;
      }
    }

    return true;
  }

  private pickBetterEndlessResult(
    existing: GameResult | null,
    incoming: GameResult | null,
    statsConfig: VariantStatsConfig,
  ): GameResult | null {
    if (existing === null) {
      return incoming;
    }
    if (incoming === null) {
      return existing;
    }
    return incoming.isBetterThan(existing, statsConfig) ? incoming : existing;
  }
}
