import { DomainError } from '../../../shared/domain';

export class LevelNotFoundError extends DomainError {
  constructor(levelId: string, field = 'levelId') {
    super('LEVEL_NOT_FOUND', `Level ${levelId} was not found`, [
      {
        field,
        issue: 'Unknown levelId',
      },
    ]);
  }
}
