import { DomainError, GameId } from '../../../src/shared/domain';
import { GameCatalog, GameCatalogEntry } from '../../../src/modules/progress/application';

class UnknownGameError extends DomainError {
  constructor(gameId: string) {
    super('GAME_NOT_FOUND', `Variant ${gameId} was not found`, [
      { field: 'gameId', issue: 'Unknown variant identifier' },
    ]);
  }
}

export class InMemoryGameCatalog implements GameCatalog {
  private readonly entries = new Map<string, GameCatalogEntry>();

  constructor(initial: readonly GameCatalogEntry[] = []) {
    for (const entry of initial) {
      this.entries.set(entry.gameId.value, entry);
    }
  }

  public seed(entry: GameCatalogEntry): void {
    this.entries.set(entry.gameId.value, entry);
  }

  public findById(gameId: GameId): Promise<GameCatalogEntry> {
    const found = this.entries.get(gameId.value);
    if (!found) {
      return Promise.reject(new UnknownGameError(gameId.value));
    }
    return Promise.resolve(found);
  }
}
