import { IUseCase } from '../../../../../shared/application/ports/use-case';
import { GameId, ProgressMode, VariantStatsConfig } from '../../../../../shared/domain';

export interface FindGameInput {
  readonly gameId: GameId;
}

export interface FindGameOutput {
  readonly gameId: GameId;
  readonly name: string;
  readonly mode: ProgressMode;
  readonly statsConfig: VariantStatsConfig;
}

/** Input port of the FindGame use case: what controllers and other modules depend on. */
export interface IFindGameUseCase extends IUseCase<FindGameInput, FindGameOutput> {
  execute(input: FindGameInput): Promise<FindGameOutput>;
}
