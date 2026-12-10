import { GameId } from '../../../../shared/domain';
import { IFindGameUseCase } from '../../../levels';
import { GameCatalog, GameCatalogEntry } from '../../application';

export class LevelsGameCatalogAdapter implements GameCatalog {
  constructor(private readonly findGameUseCase: IFindGameUseCase) {}

  public async findById(gameId: GameId): Promise<GameCatalogEntry> {
    const game = await this.findGameUseCase.execute({ gameId });
    return {
      gameId: game.gameId,
      mode: game.mode,
      statsConfig: game.statsConfig,
    };
  }
}
