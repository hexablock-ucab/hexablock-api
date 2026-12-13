import { IUseCase } from '../../../../../shared/application/ports/use-case';
import { GameId, LevelId } from '../../../../../shared/domain';

export interface FindLevelIdsOfGameInput {
  readonly gameId: GameId;
}

/** Input port of the FindLevelIdsOfGame use case: what controllers and other modules depend on. */
export interface IFindLevelIdsOfGameUseCase extends IUseCase<
  FindLevelIdsOfGameInput,
  readonly LevelId[]
> {
  execute(input: FindLevelIdsOfGameInput): Promise<readonly LevelId[]>;
}
