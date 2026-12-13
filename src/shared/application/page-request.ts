import { DomainErrorDetail, ValidationError } from '../domain';

export interface PageRequestInput {
  readonly limit?: number;
  readonly offset?: number;
}

export class PageRequest {
  private static readonly DEFAULT_LIMIT = 50;
  private static readonly MIN_LIMIT = 1;
  private static readonly MAX_LIMIT = 100;
  private static readonly DEFAULT_OFFSET = 0;
  private static readonly MIN_OFFSET = 0;

  private readonly limitValue: number;
  private readonly offsetValue: number;

  private constructor(limit: number, offset: number) {
    this.limitValue = limit;
    this.offsetValue = offset;
  }

  public static default(): PageRequest {
    return new PageRequest(PageRequest.DEFAULT_LIMIT, PageRequest.DEFAULT_OFFSET);
  }

  public static create(input?: PageRequestInput): PageRequest {
    const limit = input?.limit ?? PageRequest.DEFAULT_LIMIT;
    const offset = input?.offset ?? PageRequest.DEFAULT_OFFSET;
    const details: DomainErrorDetail[] = [];

    if (
      typeof limit !== 'number' ||
      !Number.isSafeInteger(limit) ||
      limit < PageRequest.MIN_LIMIT ||
      limit > PageRequest.MAX_LIMIT
    ) {
      details.push({
        field: 'limit',
        issue: `Must be an integer between ${PageRequest.MIN_LIMIT} and ${PageRequest.MAX_LIMIT}`,
      });
    }

    if (
      typeof offset !== 'number' ||
      !Number.isSafeInteger(offset) ||
      offset < PageRequest.MIN_OFFSET
    ) {
      details.push({
        field: 'offset',
        issue: `Must be an integer greater than or equal to ${PageRequest.MIN_OFFSET}`,
      });
    }

    if (details.length > 0) {
      throw new ValidationError('Invalid pagination parameters', details);
    }

    return new PageRequest(limit, offset);
  }

  public get limit(): number {
    return this.limitValue;
  }

  public get offset(): number {
    return this.offsetValue;
  }

  public equals(other: PageRequest): boolean {
    return this.limitValue === other.limitValue && this.offsetValue === other.offsetValue;
  }
}
