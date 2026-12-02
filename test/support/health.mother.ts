import { HealthStatus } from '../../src/shared/domain/health-status';

export class HealthMother {
  public static healthy(): HealthStatus {
    return HealthStatus.ok();
  }

  public static fromRawStatus(rawStatus: string): HealthStatus {
    return HealthStatus.from(rawStatus);
  }
}
