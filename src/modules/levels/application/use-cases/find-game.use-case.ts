import { GameNotFoundError } from '../../domain';
import { GameCatalogReader } from '../ports/game-catalog-reader';
import { FindGameInput, FindGameOutput, IFindGameUseCase } from '../ports/input/find-game.port';

export class FindGameUseCase implements IFindGameUseCase {
  constructor(private readonly gameCatalogReader: GameCatalogReader) {}

  public async execute(input: FindGameInput): Promise<FindGameOutput> {
    const game = await this.gameCatalogReader.findById(input.gameId);
    if (!game) {
      throw new GameNotFoundError(input.gameId.value);
    }

    return {
      gameId: game.gameId,
      name: game.name.value,
      mode: game.mode,
      statsConfig: game.statsConfig,
    };
  }
}
