import {
  HealthController,
  HealthResponseDto,
  ReadinessResponseDto,
} from '../../src/shared/interface-adapters/controllers/health.controller';
import { ServiceUnavailableError } from '../../src/shared/application/ports/database-health-check';
import { FakeDatabaseHealthCheck } from './fake-database-health-check';

export class HealthControllerTestApi {
  private readonly probe = new FakeDatabaseHealthCheck(true);
  private readonly controller = new HealthController(this.probe);
  private healthResult: HealthResponseDto | undefined;
  private readinessResult: ReadinessResponseDto | undefined;
  private capturedError: unknown;

  public static create(): HealthControllerTestApi {
    return new HealthControllerTestApi();
  }

  public givenDatabaseIsHealthy(): this {
    this.probe.setHealthy(true);
    return this;
  }

  public givenDatabaseIsUnhealthy(): this {
    this.probe.setHealthy(false);
    return this;
  }

  public whenLivenessIsChecked(): void {
    this.healthResult = this.controller.getHealth();
  }

  public async whenReadinessIsChecked(): Promise<void> {
    this.readinessResult = undefined;
    this.capturedError = undefined;
    try {
      this.readinessResult = await this.controller.getReadiness();
    } catch (error: unknown) {
      this.capturedError = error;
    }
  }

  public thenLivenessIsOk(): void {
    expect(this.healthResult).toEqual({ status: 'ok' });
  }

  public thenReadinessIsReady(): void {
    expect(this.capturedError).toBeUndefined();
    expect(this.readinessResult).toEqual({ status: 'ready', database: 'up' });
  }

  public thenServiceUnavailableErrorWasThrown(): void {
    expect(this.readinessResult).toBeUndefined();
    expect(this.capturedError).toBeInstanceOf(ServiceUnavailableError);
    expect((this.capturedError as ServiceUnavailableError).code()).toBe('SERVICE_UNAVAILABLE');
  }
}
