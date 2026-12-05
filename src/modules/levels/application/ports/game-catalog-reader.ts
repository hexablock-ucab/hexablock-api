import { GameId } from '../../../../shared/domain';
import { Game } from '../../domain';

export interface GameCatalogReader {
  findById(gameId: GameId): Promise<Game | null>;
}
