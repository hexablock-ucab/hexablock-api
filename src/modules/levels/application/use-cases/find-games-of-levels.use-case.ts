import { GameOfLevel, IFindGamesOfLevelsUseCase } from '../ports/input/find-games-of-levels.port';

export class FindGamesOfLevelsUseCase implements IFindGamesOfLevelsUseCase {
  public execute(): Promise<readonly GameOfLevel[]> {
    return Promise.resolve([]);
  }
}
