import { GameId, LevelId, ProgressMode, Timestamp, UserId } from '../../../../shared/domain';
import { LevelResult, PlayerProgress } from '../../domain';

export interface StoredUserProgress {
  readonly endlessProgress: readonly PlayerProgress[];
  readonly levelResults: readonly LevelResult[];
}

export interface SyncProgressLockContext {
  readonly userId: UserId;
  readonly gameId: GameId;
  readonly mode: ProgressMode;
  readonly levelsOfGame: ReadonlySet<LevelId>;
  readonly syncedAt: Timestamp;
}

export interface ProgressRepository {
  findForGame(
    userId: UserId,
    gameId: GameId,
    mode: ProgressMode,
    levelsOfGame: ReadonlySet<LevelId>,
  ): Promise<PlayerProgress>;

  findAllStoredByUser(userId: UserId): Promise<StoredUserProgress>;

  syncWithLock(
    context: SyncProgressLockContext,
    merge: (existing: PlayerProgress) => PlayerProgress,
  ): Promise<PlayerProgress>;
}
