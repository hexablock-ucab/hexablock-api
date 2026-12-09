import { ServiceUnavailableError } from '../../src/shared/application/ports/database-health-check';

export class ServiceUnavailableErrorTestApi {
  private error: ServiceUnavailableError | undefined;

  public static create(): ServiceUnavailableErrorTestApi {
    return new ServiceUnavailableErrorTestApi();
  }

  public whenCreatedWithDefaultMessage(): void {
    this.error = new ServiceUnavailableError();
  }

  public whenCreatedWithMessage(message: string): void {
    this.error = new ServiceUnavailableError(message);
  }

  public thenMatches(expectedCode: string, expectedMessage: string): void {
    expect(this.error).toBeInstanceOf(ServiceUnavailableError);
    expect(this.error?.code()).toBe(expectedCode);
    expect(this.error?.message).toBe(expectedMessage);
    expect(this.error?.details()).toEqual([]);
  }
}
