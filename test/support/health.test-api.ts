import { HealthService } from '../../src/shared/application/services/health.service';
import { DomainError } from '../../src/shared/domain/domain-error';
import { HealthStatus, InvalidHealthStatusError } from '../../src/shared/domain/health-status';
import { HealthMother } from './health.mother';

export class HealthTestApi {
  private readonly service = new HealthService();
  private result: HealthStatus | undefined;
  private error: unknown;

  public static create(): HealthTestApi {
    return new HealthTestApi();
  }

  public givenRunningService(): this {
    return this;
  }

  public async whenHealthIsChecked(): Promise<void> {
    try {
      this.result = await this.service.execute();
    } catch (err) {
      this.error = err;
    }
  }

  public whenStatusIsParsedFrom(rawStatus: string): void {
    try {
      this.result = HealthMother.fromRawStatus(rawStatus);
    } catch (err) {
      this.error = err;
    }
  }

  public thenStatusIsOk(): void {
    expect(this.error).toBeUndefined();
    expect(this.result).toBeDefined();
    expect(this.result?.value).toBe('ok');
    expect(this.result?.equals(HealthMother.healthy())).toBe(true);
  }

  public thenValidationErrorIsRaisedWithCode(expectedCode: string): void {
    expect(this.result).toBeUndefined();
    expect(this.error).toBeInstanceOf(DomainError);
    expect(this.error).toBeInstanceOf(InvalidHealthStatusError);
    const domainError = this.error as DomainError;
    expect(domainError.code).toBe(expectedCode);
    expect(domainError.details).toEqual([{ field: 'status', issue: 'Must be "ok"' }]);
  }
}
