import { DomainError } from '../../domain/domain-error';

export class ServiceUnavailableError extends DomainError {
  constructor(message = 'Database connection unavailable') {
    super('SERVICE_UNAVAILABLE', message);
  }
}

export interface DatabaseHealthCheck {
  isHealthy(): Promise<boolean>;
}
