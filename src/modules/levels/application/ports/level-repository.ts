import { GameId, LevelId, Timestamp } from '../../../../shared/domain';
import { LevelDefinition } from '../../domain';
import { GameOfLevel } from './input/find-games-of-levels.port';

export interface ListLevelsFilter {
  readonly gameId?: GameId;
  readonly updatedAfter?: Timestamp;
}

export interface LevelRepository {
  findById(levelId: LevelId): Promise<LevelDefinition | null>;
  findByGameId(gameId: GameId): Promise<readonly LevelDefinition[]>;
  findAll(filter: ListLevelsFilter): Promise<readonly LevelDefinition[]>;
  /** The variant of every stored level, ordered by level id, without reading the documents. */
  findGameOfEachLevel(): Promise<readonly GameOfLevel[]>;
  create(level: LevelDefinition): Promise<void>;
  update(level: LevelDefinition): Promise<void>;
}
