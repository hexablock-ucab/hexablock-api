import { GameId, LevelId, UserId } from '../../../../shared/domain';
import { GameCatalog } from '../ports/game-catalog';
import { LevelCatalog } from '../ports/level-catalog';
import { ProgressRepository } from '../ports/progress-repository';
import {
  GetProgressInput,
  GetProgressOutput,
  IGetProgressUseCase,
} from '../ports/input/get-progress.port';
import { toGameProgressOutput } from './progress-output';

export class GetProgressUseCase implements IGetProgressUseCase {
  constructor(
    private readonly gameCatalog: GameCatalog,
    private readonly levelCatalog: LevelCatalog,
    private readonly progressRepository: ProgressRepository,
  ) {}

  public async execute(input: GetProgressInput): Promise<GetProgressOutput> {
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

    const gameOfLevel = await this.levelCatalog.findGameOfEveryLevel();
    const stored = await this.progressRepository.findAllForUser(userId, gameOfLevel);
    const items = [...stored].sort((a, b) => a.gameId.value.localeCompare(b.gameId.value));
    return {
      progress: items.map((entry) => toGameProgressOutput(entry)),
    };
  }
}
