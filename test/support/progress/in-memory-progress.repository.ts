import { GameId, LevelId, ProgressMode, UserId } from '../../../src/shared/domain';
import {
  ProgressRepository,
  StoredUserProgress,
  SyncProgressLockContext,
} from '../../../src/modules/progress/application';
import { GameResult, LevelResult, PlayerProgress } from '../../../src/modules/progress/domain';

export class InMemoryProgressRepository implements ProgressRepository {
  private readonly endlessByKey = new Map<
    string,
    { userId: UserId; gameId: GameId; result: GameResult }
  >();
  private readonly levelByKey = new Map<string, { userId: UserId; result: LevelResult }>();
  private failOnceError: Error | null = null;

  public seed(progress: PlayerProgress): void {
    if (progress.mode.isEndless()) {
      if (progress.endlessResult !== null) {
        this.endlessByKey.set(`${progress.userId.value}:${progress.gameId.value}`, {
          userId: progress.userId,
          gameId: progress.gameId,
          result: progress.endlessResult,
        });
      }
      return;
    }

    for (const levelResult of progress.levelResults.values()) {
      this.levelByKey.set(`${progress.userId.value}:${levelResult.levelId.value}`, {
        userId: progress.userId,
        result: levelResult,
      });
    }
  }

  public failNextSyncOnce(error: Error): void {
    this.failOnceError = error;
  }

  public findForGame(
    userId: UserId,
    gameId: GameId,
    mode: ProgressMode,
    levelsOfGame: ReadonlySet<LevelId>,
  ): Promise<PlayerProgress> {
    return Promise.resolve(this.readForGame(userId, gameId, mode, levelsOfGame));
  }

  public findAllStoredByUser(userId: UserId): Promise<StoredUserProgress> {
    const endlessProgress: PlayerProgress[] = [];
    for (const entry of this.endlessByKey.values()) {
      if (entry.userId.equals(userId)) {
        endlessProgress.push(
          PlayerProgress.restore({
            userId: entry.userId,
            gameId: entry.gameId,
            mode: ProgressMode.endless(),
            endlessResult: entry.result,
            levelResults: [],
          }),
        );
      }
    }

    const levelResults: LevelResult[] = [];
    for (const entry of this.levelByKey.values()) {
      if (entry.userId.equals(userId)) {
        levelResults.push(entry.result);
      }
    }

    return Promise.resolve({ endlessProgress, levelResults });
  }

  public syncWithLock(
    context: SyncProgressLockContext,
    merge: (existing: PlayerProgress) => PlayerProgress,
  ): Promise<PlayerProgress> {
    if (this.failOnceError !== null) {
      const err = this.failOnceError;
      this.failOnceError = null;
      return Promise.reject(err);
    }

    const existing = this.readForGame(
      context.userId,
      context.gameId,
      context.mode,
      context.levelsOfGame,
    );
    const merged = merge(existing);
    this.seed(merged);
    return Promise.resolve(merged);
  }

  private readForGame(
    userId: UserId,
    gameId: GameId,
    mode: ProgressMode,
    levelsOfGame: ReadonlySet<LevelId>,
  ): PlayerProgress {
    if (mode.isEndless()) {
      const entry = this.endlessByKey.get(`${userId.value}:${gameId.value}`);
      if (!entry) {
        return PlayerProgress.empty(userId, gameId, mode);
      }
      return PlayerProgress.restore({
        userId,
        gameId,
        mode,
        endlessResult: entry.result,
        levelResults: [],
      });
    }

    const results: LevelResult[] = [];
    for (const levelId of levelsOfGame) {
      const entry = this.levelByKey.get(`${userId.value}:${levelId.value}`);
      if (entry) {
        results.push(entry.result);
      }
    }

    return PlayerProgress.restore({
      userId,
      gameId,
      mode,
      endlessResult: null,
      levelResults: results,
    });
  }
}
