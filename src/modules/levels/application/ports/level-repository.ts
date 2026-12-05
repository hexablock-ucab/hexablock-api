import { GameId, LevelId, Timestamp } from '../../../../shared/domain';
import { LevelDefinition } from '../../domain';

export interface ListLevelsFilter {
  readonly gameId?: GameId;
  readonly updatedAfter?: Timestamp;
}

export interface LevelRepository {
  findById(levelId: LevelId): Promise<LevelDefinition | null>;
  findByGameId(gameId: GameId): Promise<readonly LevelDefinition[]>;
  findAll(filter: ListLevelsFilter): Promise<readonly LevelDefinition[]>;
  create(level: LevelDefinition): Promise<void>;
  update(level: LevelDefinition): Promise<void>;
}
