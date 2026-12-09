import { IUseCase } from '../../../../../shared/application/ports/use-case';
import { GameId, LevelId } from '../../../../../shared/domain';

/** No filter: the catalog holds a few dozen levels, so every pair is returned. */
export type FindGamesOfLevelsInput = Record<string, never>;

/** The variant one level belongs to. */
export interface GameOfLevel {
  readonly levelId: LevelId;
  readonly gameId: GameId;
}

/** Input port of the FindGamesOfLevels use case: what controllers and other modules depend on. */
export interface IFindGamesOfLevelsUseCase extends IUseCase<
  FindGamesOfLevelsInput,
  readonly GameOfLevel[]
> {
  execute(input: FindGamesOfLevelsInput): Promise<readonly GameOfLevel[]>;
}
