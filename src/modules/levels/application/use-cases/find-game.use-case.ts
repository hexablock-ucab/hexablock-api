import { IUseCase } from '../../../../shared/application/ports/use-case';
import { GameId, ProgressMode, VariantStatsConfig } from '../../../../shared/domain';
import { GameNotFoundError } from '../../domain';
import { GameCatalogReader } from '../ports/game-catalog-reader';

export interface FindGameInput {
  readonly gameId: GameId;
}

export interface FindGameOutput {
  readonly gameId: GameId;
  readonly name: string;
  readonly mode: ProgressMode;
  readonly statsConfig: VariantStatsConfig;
}

export class FindGameUseCase implements IUseCase<FindGameInput, FindGameOutput> {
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
