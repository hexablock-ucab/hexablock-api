import { DomainError } from '../../domain/domain-error';

export class UnauthorizedError extends DomainError {
  constructor(message = 'Authentication is required') {
    super('UNAUTHORIZED', message);
  }
}

export class ForbiddenError extends DomainError {
  constructor(message = 'You do not have permission to perform this action') {
    super('FORBIDDEN', message);
  }
}

export class UnexpectedError extends DomainError {
  constructor(message = 'An unexpected error occurred') {
    super('INTERNAL_ERROR', message);
  }
}
