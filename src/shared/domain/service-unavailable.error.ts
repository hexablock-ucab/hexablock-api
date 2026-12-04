import { DomainError } from './domain-error';

export class ServiceUnavailableError extends DomainError {
  constructor(message = 'Database connection unavailable') {
    super('SERVICE_UNAVAILABLE', message);
  }
}
