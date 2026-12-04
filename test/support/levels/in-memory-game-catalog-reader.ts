import { GameId } from '../../../src/shared/domain';
import { GameCatalogReader } from '../../../src/modules/levels/application';
import { Game } from '../../../src/modules/levels/domain';

export class InMemoryGameCatalogReader implements GameCatalogReader {
  private readonly games = new Map<string, Game>();

  constructor(initialGames: readonly Game[] = []) {
    for (const game of initialGames) {
      this.games.set(game.gameId.value, game);
    }
  }

  public seed(game: Game): void {
    this.games.set(game.gameId.value, game);
  }

  public findById(gameId: GameId): Promise<Game | null> {
    return Promise.resolve(this.games.get(gameId.value) ?? null);
  }
}
