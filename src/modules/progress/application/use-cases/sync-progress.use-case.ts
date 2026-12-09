import { Clock } from '../../../../shared/application/ports/clock';
import { GameId, LevelId, Timestamp, UserId } from '../../../../shared/domain';
import {
  LevelNotFoundError,
  LevelSubmissionInput,
  PlayerProgress,
  ProgressSubmission,
} from '../../domain';
import { GameCatalog } from '../ports/game-catalog';
import { LevelCatalog } from '../ports/level-catalog';
import { ProgressRepository } from '../ports/progress-repository';
import { ISyncProgressUseCase, SyncProgressInput } from '../ports/input/sync-progress.port';
import { GameProgressOutput, toGameProgressOutput } from './progress-output';

export class SyncProgressUseCase implements ISyncProgressUseCase {
  constructor(
    private readonly gameCatalog: GameCatalog,
    private readonly levelCatalog: LevelCatalog,
    private readonly progressRepository: ProgressRepository,
    private readonly clock: Clock,
  ) {}

  public async execute(input: SyncProgressInput): Promise<GameProgressOutput> {
    const userId = UserId.create(input.actor.userId);
    const gameId = GameId.create(input.gameId, 'gameId');
    const game = await this.gameCatalog.findById(gameId);
    const now = Timestamp.fromDate(this.clock.now());

    const submission = this.toSubmission(input);
    const levelsOfGame: ReadonlySet<LevelId> = game.mode.isLevelBased()
      ? await this.levelCatalog.findLevelIdsOfGame(gameId)
      : new Set<LevelId>();

    // Tells a level that exists in no game (404) from one of another game, which the aggregate rejects.
    if (submission.kind === 'levels' && game.mode.isLevelBased()) {
      await this.ensureSubmittedLevelsExist(submission.levels, levelsOfGame);
    }

    const incoming = PlayerProgress.fromSubmission({
      userId,
      gameId,
      mode: game.mode,
      statsConfig: game.statsConfig,
      submission,
      levelsOfGame,
      now,
    });

    const merged = await this.progressRepository.syncWithLock(
      {
        userId,
        gameId,
        mode: game.mode,
        levelsOfGame,
        syncedAt: now,
      },
      (existing) => existing.mergeWith(incoming, game.statsConfig),
    );

    return toGameProgressOutput(merged);
  }

  /** Translates the request into the domain submission; the aggregate decides if it fits. */
  private toSubmission(input: SyncProgressInput): ProgressSubmission {
    if (input.levels !== undefined) {
      return {
        kind: 'levels',
        levels: input.levels.map((item, index) => ({
          levelId: LevelId.create(item.levelId, `levels[${index}].levelId`),
          stats: item.stats,
          achievedAt: Timestamp.fromIsoString(item.achievedAt, `levels[${index}].achievedAt`),
        })),
      };
    }

    if (input.stats !== undefined) {
      return {
        kind: 'endless',
        stats: input.stats,
        achievedAt: Timestamp.fromIsoString(input.achievedAt, 'achievedAt'),
      };
    }

    return { kind: 'read-only' };
  }

  private async ensureSubmittedLevelsExist(
    submissions: readonly LevelSubmissionInput[],
    levelsOfGame: ReadonlySet<LevelId>,
  ): Promise<void> {
    const allowedValues = new Set(Array.from(levelsOfGame, (id) => id.value));
    const outsideGame: { readonly index: number; readonly levelId: LevelId }[] = [];

    for (let index = 0; index < submissions.length; index += 1) {
      const levelId = submissions[index].levelId;
      if (!allowedValues.has(levelId.value)) {
        outsideGame.push({ index, levelId });
      }
    }

    if (outsideGame.length === 0) {
      return;
    }

    const knownGamesByLevel = await this.levelCatalog.findGameIdsByLevelIds(
      outsideGame.map((item) => item.levelId),
    );

    for (const item of outsideGame) {
      if (!knownGamesByLevel.has(item.levelId.value)) {
        throw new LevelNotFoundError(item.levelId.value, `levels[${item.index}].levelId`);
      }
    }
  }
}
