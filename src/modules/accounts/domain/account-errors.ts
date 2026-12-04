import { DomainError, DomainErrorDetail } from '../../../shared/domain/domain-error';

export class AccountValidationError extends DomainError {
  constructor(message: string, details: readonly DomainErrorDetail[]) {
    super('VALIDATION_ERROR', message, details);
  }
}

export class EmailTakenError extends DomainError {
  constructor() {
    super('EMAIL_TAKEN', 'An account with this email already exists', [
      { field: 'email', issue: 'Email is already registered' },
    ]);
  }
}

export class UsernameTakenError extends DomainError {
  constructor() {
    super('USERNAME_TAKEN', 'This username is already taken', [
      { field: 'username', issue: 'Username is already registered' },
    ]);
  }
}

export class InvalidCredentialsError extends DomainError {
  constructor() {
    super('INVALID_CREDENTIALS', 'Invalid email or password', []);
  }
}
