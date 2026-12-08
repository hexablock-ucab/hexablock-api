import { AuthorizedInput, UnauthorizedError } from '../../../../shared/application/decorators';
import { IUseCase } from '../../../../shared/application/ports/use-case';
import { GameId, LevelId, ProgressMode, UserId } from '../../../../shared/domain';
import { LevelResult, PlayerProgress } from '../../domain';
import { GameCatalog } from '../ports/game-catalog';
import { LevelCatalog } from '../ports/level-catalog';
import { ProgressRepository } from '../ports/progress-repository';
import { GameProgressOutput, toGameProgressOutput } from './progress-output';

export interface GetProgressInput extends AuthorizedInput {
  readonly gameId?: string;
}

export interface GetProgressOutput {
  readonly progress: readonly GameProgressOutput[];
}

export class GetProgressUseCase implements IUseCase<GetProgressInput, GetProgressOutput> {
  constructor(
    private readonly gameCatalog: GameCatalog,
    private readonly levelCatalog: LevelCatalog,
    private readonly progressRepository: ProgressRepository,
  ) {}

  public async execute(input: GetProgressInput): Promise<GetProgressOutput> {
    if (!input.actor) {
      throw new UnauthorizedError();
    }

    const userId = UserId.create(input.actor.userId);

    if (input.gameId !== undefined) {
      const gameId = GameId.create(input.gameId, 'gameId');
      const game = await this.gameCatalog.findById(gameId);
      const levelsOfGame: ReadonlySet<LevelId> = game.mode.isLevelBased()
        ? await this.levelCatalog.findLevelIdsOfGame(gameId)
        : new Set<LevelId>();
      const progress = await this.progressRepository.findForGame(
        userId,
        gameId,
        game.mode,
        levelsOfGame,
      );

      if (progress.isEmpty()) {
        return { progress: [] };
      }

      return { progress: [toGameProgressOutput(progress)] };
    }

    const stored = await this.progressRepository.findAllStoredByUser(userId);
    const items: PlayerProgress[] = stored.endlessProgress.filter((entry) => !entry.isEmpty());

    if (stored.levelResults.length > 0) {
      const gameIdsByLevel = await this.levelCatalog.findGameIdsByLevelIds(
        stored.levelResults.map((result) => result.levelId),
      );
      const grouped = new Map<string, { gameId: GameId; results: LevelResult[] }>();

      for (const result of stored.levelResults) {
        const gameId = gameIdsByLevel.get(result.levelId.value);
        if (!gameId) {
          continue;
        }
        const existingGroup = grouped.get(gameId.value);
        if (existingGroup) {
          existingGroup.results.push(result);
        } else {
          grouped.set(gameId.value, { gameId, results: [result] });
        }
      }

      for (const group of grouped.values()) {
        items.push(
          PlayerProgress.restore({
            userId,
            gameId: group.gameId,
            mode: ProgressMode.LEVELS,
            endlessResult: null,
            levelResults: group.results,
          }),
        );
      }
    }

    items.sort((a, b) => a.gameId.value.localeCompare(b.gameId.value));
    return {
      progress: items.map((entry) => toGameProgressOutput(entry)),
    };
  }
}
