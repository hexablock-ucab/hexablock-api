import { GameId, LevelId, ProgressMode, Timestamp, UserId } from '../../../../shared/domain';
import { PlayerProgress } from '../../domain';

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

  /** Every stored progress of one user, one whole aggregate per variant. */
  findAllForUser(userId: UserId): Promise<readonly PlayerProgress[]>;

  syncWithLock(
    context: SyncProgressLockContext,
    merge: (existing: PlayerProgress) => PlayerProgress,
  ): Promise<PlayerProgress>;
}
