import { PageRequest } from '../../../../shared/application/page-request';
import { ValidationError } from '../../../../shared/domain';

export class Rank {
  private readonly rankValue: number;

  private constructor(value: number) {
    this.rankValue = value;
  }

  public static create(value: number): Rank {
    if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 1) {
      throw new ValidationError('Invalid rank', [
        { field: 'rank', issue: 'Must be an integer greater than or equal to 1' },
      ]);
    }

    return new Rank(value);
  }

  public static at(page: PageRequest, index: number): Rank {
    if (typeof index !== 'number' || !Number.isSafeInteger(index) || index < 0) {
      throw new ValidationError('Invalid page index', [
        { field: 'index', issue: 'Must be an integer greater than or equal to 0' },
      ]);
    }

    return Rank.create(page.offset + index + 1);
  }

  public get value(): number {
    return this.rankValue;
  }

  public equals(other: Rank): boolean {
    return this.rankValue === other.rankValue;
  }
}
