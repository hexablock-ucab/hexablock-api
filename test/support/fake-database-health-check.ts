import { DatabaseHealthCheck } from '../../src/shared/application/ports/database-health-check';

export class FakeDatabaseHealthCheck implements DatabaseHealthCheck {
  constructor(private healthy: boolean) {}

  public setHealthy(healthy: boolean): void {
    this.healthy = healthy;
  }

  public isHealthy(): Promise<boolean> {
    return Promise.resolve(this.healthy);
  }
}
