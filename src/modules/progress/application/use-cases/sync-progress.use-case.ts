import { AuthorizedInput, UnauthorizedError } from '../../../../shared/application/decorators';
import { Clock } from '../../../../shared/application/ports/clock';
import { IUseCase } from '../../../../shared/application/ports/use-case';
import { GameId, LevelId, Timestamp, UserId } from '../../../../shared/domain';
import {
  EndlessSubmissionInput,
  LevelNotFoundError,
  LevelSubmissionInput,
  PlayerProgress,
} from '../../domain';
import { GameCatalog } from '../ports/game-catalog';
import { LevelCatalog } from '../ports/level-catalog';
import { ProgressRepository } from '../ports/progress-repository';
import { GameProgressOutput, toGameProgressOutput } from './progress-output';

export interface SyncLevelItemInput {
  readonly levelId: string;
  readonly stats: Readonly<Record<string, number>>;
  readonly achievedAt: string;
}

export interface SyncProgressInput extends AuthorizedInput {
  readonly gameId: string;
  readonly hasStatsField: boolean;
  readonly hasAchievedAtField: boolean;
  readonly hasLevelsField?: boolean;
  readonly stats?: Readonly<Record<string, number>>;
  readonly achievedAt?: string;
  readonly levels?: readonly SyncLevelItemInput[];
}

export class SyncProgressUseCase implements IUseCase<SyncProgressInput, GameProgressOutput> {
  constructor(
    private readonly gameCatalog: GameCatalog,
    private readonly levelCatalog: LevelCatalog,
    private readonly progressRepository: ProgressRepository,
    private readonly clock: Clock,
  ) {}

  public async execute(input: SyncProgressInput): Promise<GameProgressOutput> {
    if (!input.actor) {
      throw new UnauthorizedError();
    }

    const userId = UserId.create(input.actor.userId);
    const gameId = GameId.create(input.gameId, 'gameId');
    const game = await this.gameCatalog.findById(gameId);
    const now = Timestamp.fromDate(this.clock.now());

    const hasLevelsField = input.hasLevelsField ?? input.levels !== undefined;
    let levelsOfGame: ReadonlySet<LevelId> = new Set<LevelId>();
    let endlessSubmission: EndlessSubmissionInput | undefined;
    let levelSubmissions: LevelSubmissionInput[] | undefined;

    if (game.mode.isEndless()) {
      if (
        !hasLevelsField &&
        input.hasStatsField &&
        input.hasAchievedAtField &&
        input.stats !== undefined &&
        input.achievedAt !== undefined
      ) {
        endlessSubmission = {
          stats: input.stats,
          achievedAt: Timestamp.fromIsoString(input.achievedAt, 'achievedAt'),
        };
      }
    } else {
      levelsOfGame = await this.levelCatalog.findLevelIdsOfGame(gameId);

      if (!input.hasStatsField && !input.hasAchievedAtField && input.levels !== undefined) {
        levelSubmissions = input.levels.map((item, index) => ({
          levelId: LevelId.create(item.levelId, `levels[${index}].levelId`),
          stats: item.stats,
          achievedAt: Timestamp.fromIsoString(item.achievedAt, `levels[${index}].achievedAt`),
        }));

        await this.ensureSubmittedLevelsExist(levelSubmissions, levelsOfGame);
      }
    }

    const incoming = PlayerProgress.fromSubmission({
      userId,
      gameId,
      mode: game.mode,
      statsConfig: game.statsConfig,
      hasStatsField: input.hasStatsField,
      hasAchievedAtField: input.hasAchievedAtField,
      hasLevelsField,
      endlessSubmission,
      levelSubmissions,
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
