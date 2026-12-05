import { IUseCase } from '../../../../shared/application/ports/use-case';
import { GameId, LevelId } from '../../../../shared/domain';
import { GameHasNoLevelsError, GameNotFoundError } from '../../domain';
import { GameCatalogReader } from '../ports/game-catalog-reader';
import { LevelRepository } from '../ports/level-repository';

export interface FindLevelIdsOfGameInput {
  readonly gameId: GameId;
}

export class FindLevelIdsOfGameUseCase implements IUseCase<
  FindLevelIdsOfGameInput,
  readonly LevelId[]
> {
  constructor(
    private readonly gameCatalogReader: GameCatalogReader,
    private readonly levelRepository: LevelRepository,
  ) {}

  public async execute(input: FindLevelIdsOfGameInput): Promise<readonly LevelId[]> {
    const game = await this.gameCatalogReader.findById(input.gameId);
    if (!game) {
      throw new GameNotFoundError(input.gameId.value);
    }
    if (!game.hasLevels()) {
      throw new GameHasNoLevelsError(input.gameId.value);
    }

    const levels = await this.levelRepository.findByGameId(input.gameId);
    return levels.map((level) => level.levelId);
  }
}
