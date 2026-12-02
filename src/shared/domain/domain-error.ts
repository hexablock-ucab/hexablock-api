export interface DomainErrorDetail {
  readonly field: string;
  readonly issue: string;
}

export abstract class DomainError extends Error {
  public readonly code: string;
  public readonly details: readonly DomainErrorDetail[];

  protected constructor(code: string, message: string, details: readonly DomainErrorDetail[] = []) {
    super(message);
    this.name = new.target.name;
    this.code = code;
    this.details = details;
  }
}
