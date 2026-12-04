import { DomainError, DomainErrorDetail } from './domain-error';

export class ValidationError extends DomainError {
  constructor(message: string, details: readonly DomainErrorDetail[] = []) {
    super('VALIDATION_ERROR', message, details);
  }
}
