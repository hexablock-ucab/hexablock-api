import { DomainError } from '../../../src/shared/domain/domain-error';
import { UserId } from '../../../src/shared/domain/user-id';

export class UserIdTestApi {
  private created: UserId | undefined;
  private other: UserId | undefined;
  private thrownError: unknown;

  public static create(): UserIdTestApi {
    return new UserIdTestApi();
  }

  public givenAnotherUserId(raw: string): this {
    this.other = UserId.create(raw);
    return this;
  }

  public whenCreatedFrom(raw: string): void {
    try {
      this.created = UserId.create(raw);
    } catch (error: unknown) {
      this.thrownError = error;
    }
  }

  public thenValueIs(expected: string): void {
    expect(this.thrownError).toBeUndefined();
    expect(this.created?.value).toBe(expected);
    expect(this.created?.toString()).toBe(expected);
  }

  public thenEqualsOtherIs(expected: boolean): void {
    expect(this.created).toBeDefined();
    expect(this.other).toBeDefined();
    expect(this.created?.equals(this.other!)).toBe(expected);
  }

  public thenComparisonWithOtherIs(expected: -1 | 0 | 1): void {
    expect(this.created).toBeDefined();
    expect(this.other).toBeDefined();
    expect(this.created?.compareTo(this.other!)).toBe(expected);
  }

  public thenValidationErrorWasThrownForField(field: string): void {
    expect(this.thrownError).toBeInstanceOf(DomainError);
    const domainError = this.thrownError as DomainError;
    expect(domainError.code()).toBe('VALIDATION_ERROR');
    expect(domainError.details().some((detail) => detail.field === field)).toBe(true);
  }
}
