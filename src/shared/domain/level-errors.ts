import { DomainError } from './domain-error';

// Errors about levels that both levels and progress raise: one name per concept (AGENTS.md §4).

export class GameHasNoLevelsError extends DomainError {
  constructor(gameId: string) {
    super('GAME_HAS_NO_LEVELS', `Variant ${gameId} does not have levels`, [
      { field: 'gameId', issue: 'Variant uses ENDLESS progress mode' },
    ]);
  }
}

export class LevelNotFoundError extends DomainError {
  constructor(levelId: string, field = 'levelId') {
    super('LEVEL_NOT_FOUND', `Level ${levelId} was not found`, [
      { field, issue: 'Unknown level identifier' },
    ]);
  }
}
