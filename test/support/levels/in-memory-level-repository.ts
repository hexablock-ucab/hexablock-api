import { GameId, LevelId, LevelNotFoundError } from '../../../src/shared/domain';
import {
  GameOfLevel,
  LevelRepository,
  ListLevelsFilter,
} from '../../../src/modules/levels/application';
import {
  LevelAlreadyExistsError,
  LevelDefinition,
  LevelValidationError,
  LevelVersionNotGreaterError,
} from '../../../src/modules/levels/domain';

export class InMemoryLevelRepository implements LevelRepository {
  private readonly levelsById = new Map<string, LevelDefinition>();

  constructor(initialLevels: readonly LevelDefinition[] = []) {
    for (const level of initialLevels) {
      this.levelsById.set(level.levelId.value, level);
    }
  }

  public seed(level: LevelDefinition): void {
    this.levelsById.set(level.levelId.value, level);
  }

  public allStored(): readonly LevelDefinition[] {
    return Array.from(this.levelsById.values()).sort(
      (a, b) => a.gameId.value.localeCompare(b.gameId.value) || a.number.value - b.number.value,
    );
  }

  public findById(levelId: LevelId): Promise<LevelDefinition | null> {
    return Promise.resolve(this.levelsById.get(levelId.value) ?? null);
  }

  public findByGameId(gameId: GameId): Promise<readonly LevelDefinition[]> {
    const result = Array.from(this.levelsById.values())
      .filter((level) => level.gameId.equals(gameId))
      .sort((a, b) => a.number.value - b.number.value);
    return Promise.resolve(result);
  }

  public findGameOfEachLevel(): Promise<readonly GameOfLevel[]> {
    const pairs = Array.from(this.levelsById.values(), (level) => ({
      levelId: level.levelId,
      gameId: level.gameId,
    })).sort((a, b) => a.levelId.value.localeCompare(b.levelId.value));
    return Promise.resolve(pairs);
  }

  public findAll(filter: ListLevelsFilter): Promise<readonly LevelDefinition[]> {
    let result = Array.from(this.levelsById.values());
    if (filter.gameId !== undefined) {
      const targetGameId = filter.gameId;
      result = result.filter((level) => level.gameId.equals(targetGameId));
    }
    if (filter.updatedAfter !== undefined) {
      const cursor = filter.updatedAfter;
      result = result.filter((level) => !level.updatedAt.isBefore(cursor));
    }

    result.sort(
      (a, b) => a.gameId.value.localeCompare(b.gameId.value) || a.number.value - b.number.value,
    );
    return Promise.resolve(result);
  }

  public create(level: LevelDefinition): Promise<void> {
    if (this.levelsById.has(level.levelId.value)) {
      return Promise.reject(LevelAlreadyExistsError.forLevelId(level.levelId.value));
    }

    for (const stored of this.levelsById.values()) {
      if (stored.gameId.equals(level.gameId) && stored.number.equals(level.number)) {
        return Promise.reject(
          LevelAlreadyExistsError.forGameAndNumber(level.gameId.value, level.number.value),
        );
      }
    }

    const clash = this.levelHoldingKeyOf(level);
    if (clash) {
      return Promise.reject(InMemoryLevelRepository.duplicateKey(level, clash));
    }

    this.levelsById.set(level.levelId.value, level);
    return Promise.resolve();
  }

  public update(level: LevelDefinition): Promise<void> {
    const existing = this.levelsById.get(level.levelId.value);
    if (!existing) {
      return Promise.reject(new LevelNotFoundError(level.levelId.value));
    }

    if (!level.version.isGreaterThan(existing.version)) {
      return Promise.reject(
        new LevelVersionNotGreaterError(existing.version.value, level.version.value),
      );
    }

    const clash = this.levelHoldingKeyOf(level);
    if (clash) {
      return Promise.reject(InMemoryLevelRepository.duplicateKey(level, clash));
    }

    this.levelsById.set(level.levelId.value, level);
    return Promise.resolve();
  }

  /** Acts like the partial unique index of the database: one holder per key and variant. */
  private levelHoldingKeyOf(level: LevelDefinition): LevelDefinition | undefined {
    if (level.uniquePayloadKey === null) {
      return undefined;
    }
    return Array.from(this.levelsById.values()).find(
      (stored) =>
        stored.gameId.equals(level.gameId) &&
        !stored.levelId.equals(level.levelId) &&
        stored.uniquePayloadKey === level.uniquePayloadKey,
    );
  }

  private static duplicateKey(
    level: LevelDefinition,
    holder: LevelDefinition,
  ): LevelValidationError {
    return new LevelValidationError('Invalid level definition', [
      {
        field: 'payload',
        issue: `Duplicate unique payload key (${level.uniquePayloadKey ?? ''}) already used by level ${holder.levelId.value}`,
      },
    ]);
  }
}
