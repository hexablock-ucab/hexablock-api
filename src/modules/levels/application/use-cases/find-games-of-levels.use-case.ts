import { LevelRepository } from '../ports/level-repository';
import { GameOfLevel, IFindGamesOfLevelsUseCase } from '../ports/input/find-games-of-levels.port';

export class FindGamesOfLevelsUseCase implements IFindGamesOfLevelsUseCase {
  constructor(private readonly levelRepository: LevelRepository) {}

  public execute(): Promise<readonly GameOfLevel[]> {
    return this.levelRepository.findGameOfEachLevel();
  }
}
