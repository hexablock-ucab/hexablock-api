import { HealthStatus } from '../../domain/health-status';
import { CheckHealthUseCase } from '../ports/check-health.use-case';

export class HealthService implements CheckHealthUseCase {
  public execute(): Promise<HealthStatus> {
    return Promise.resolve(HealthStatus.ok());
  }
}
