export interface DomainErrorDetail {
  readonly field: string;
  readonly issue: string;
}

export abstract class DomainError extends Error {
  private readonly errorCode: string;
  private readonly errorDetails: readonly DomainErrorDetail[];

  protected constructor(code: string, message: string, details: readonly DomainErrorDetail[] = []) {
    super(message);
    this.name = new.target.name;
    this.errorCode = code;
    this.errorDetails = details;
  }

  /** The stable error code clients branch on (FR-25). */
  public code(): string {
    return this.errorCode;
  }

  /** The fields that caused the error, empty when none applies. */
  public details(): readonly DomainErrorDetail[] {
    return this.errorDetails;
  }
}
