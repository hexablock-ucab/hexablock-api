import { PageRequest, PageRequestInput } from '../../src/shared/application/page-request';
import { DomainError } from '../../src/shared/domain';

export class PageRequestTestApi {
  private result: PageRequest | undefined;
  private error: unknown;

  public whenCreated(input?: PageRequestInput): this {
    this.result = undefined;
    this.error = undefined;
    try {
      this.result = PageRequest.create(input);
    } catch (err) {
      this.error = err;
    }
    return this;
  }

  public whenDefaultCreated(): this {
    this.result = PageRequest.default();
    this.error = undefined;
    return this;
  }

  public thenHasLimitAndOffset(expectedLimit: number, expectedOffset: number): void {
    expect(this.error).toBeUndefined();
    expect(this.result?.limit).toBe(expectedLimit);
    expect(this.result?.offset).toBe(expectedOffset);
  }

  public thenEquals(other: PageRequest): void {
    expect(this.result?.equals(other)).toBe(true);
  }

  public thenDoesNotEqual(other: PageRequest): void {
    expect(this.result?.equals(other)).toBe(false);
  }

  public thenFailedWithValidationError(expectedFields: readonly string[]): void {
    expect(this.result).toBeUndefined();
    expect(this.error).toBeInstanceOf(DomainError);
    const domainError = this.error as DomainError;
    expect(domainError.code()).toBe('VALIDATION_ERROR');
    for (const field of expectedFields) {
      expect(domainError.details().some((detail) => detail.field === field)).toBe(true);
    }
  }
}
