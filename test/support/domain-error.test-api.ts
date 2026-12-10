import { DomainError, DomainErrorDetail } from '../../src/shared/domain/domain-error';

class SampleDomainError extends DomainError {
  constructor(code: string, message: string, details?: readonly DomainErrorDetail[]) {
    super(code, message, details);
  }
}

export class DomainErrorTestApi {
  private error: DomainError | undefined;

  public static create(): DomainErrorTestApi {
    return new DomainErrorTestApi();
  }

  public whenCreatedWith(
    code: string,
    message: string,
    details?: readonly DomainErrorDetail[],
  ): void {
    this.error = new SampleDomainError(code, message, details);
  }

  public thenMatches(
    expectedCode: string,
    expectedMessage: string,
    expectedDetails: readonly DomainErrorDetail[],
  ): void {
    expect(this.error).toBeInstanceOf(Error);
    expect(this.error).toBeInstanceOf(DomainError);
    expect(this.error?.name).toBe('SampleDomainError');
    expect(this.error?.code()).toBe(expectedCode);
    expect(this.error?.message).toBe(expectedMessage);
    expect(this.error?.details()).toEqual(expectedDetails);
  }
}
