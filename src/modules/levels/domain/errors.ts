import { DomainError, DomainErrorDetail, ValidationError } from '../../../shared/domain';

export class GameNotFoundError extends DomainError {
  constructor(gameId: string) {
    super('GAME_NOT_FOUND', `Variant ${gameId} was not found`, [
      { field: 'gameId', issue: 'Unknown variant identifier' },
    ]);
  }
}

export class GameHasNoLevelsError extends DomainError {
  constructor(gameId: string) {
    super('GAME_HAS_NO_LEVELS', `Variant ${gameId} does not have levels`, [
      { field: 'gameId', issue: 'Variant uses ENDLESS progress mode' },
    ]);
  }
}

export class LevelNotFoundError extends DomainError {
  constructor(levelId: string) {
    super('LEVEL_NOT_FOUND', `Level ${levelId} was not found`, [
      { field: 'levelId', issue: 'Unknown level identifier' },
    ]);
  }
}

export class LevelAlreadyExistsError extends DomainError {
  constructor(message: string, details: readonly DomainErrorDetail[]) {
    super('LEVEL_ALREADY_EXISTS', message, details);
  }

  public static forLevelId(levelId: string): LevelAlreadyExistsError {
    return new LevelAlreadyExistsError(`Level ${levelId} already exists`, [
      { field: 'levelId', issue: 'Duplicate level identifier' },
    ]);
  }

  public static forGameAndNumber(gameId: string, number: number): LevelAlreadyExistsError {
    return new LevelAlreadyExistsError(`Level ${number} for variant ${gameId} already exists`, [
      { field: 'number', issue: `Duplicate level number ${number} for variant ${gameId}` },
    ]);
  }
}

export class LevelVersionNotGreaterError extends DomainError {
  constructor(currentVersion: number, receivedVersion: number) {
    super(
      'LEVEL_VERSION_NOT_GREATER',
      `Level version must be greater than stored version ${currentVersion}`,
      [
        {
          field: 'version',
          issue: `Received version ${receivedVersion}, must be strictly greater than ${currentVersion}`,
        },
      ],
    );
  }
}

export class LevelValidationError extends ValidationError {
  constructor(message: string, details: readonly DomainErrorDetail[] = []) {
    super(message, details);
  }
}
