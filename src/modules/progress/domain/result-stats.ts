import { StatEntriesInput, ValidationError, VariantStatsConfig } from '../../../shared/domain';

const STAT_KEY_PATTERN = /^[a-z][a-zA-Z0-9_]{0,31}$/;

function isReadonlyMap(entries: StatEntriesInput): entries is ReadonlyMap<string, number> {
  return entries instanceof Map;
}

function toPairs(entries: StatEntriesInput): readonly (readonly [string, number])[] {
  if (isReadonlyMap(entries)) {
    return Array.from(entries.entries());
  }
  return Object.entries(entries);
}

export class ResultStats {
  private readonly values: ReadonlyMap<string, number>;

  private constructor(values: ReadonlyMap<string, number>) {
    this.values = values;
  }

  public static create(
    entries: StatEntriesInput,
    statsConfig: VariantStatsConfig,
    fieldPrefix = 'stats',
  ): ResultStats {
    statsConfig.validateStats(entries, fieldPrefix);

    const copied = new Map<string, number>();
    for (const [key, value] of toPairs(entries)) {
      copied.set(key, value);
    }

    return new ResultStats(copied);
  }

  public static restore(entries: StatEntriesInput, fieldPrefix = 'stats'): ResultStats {
    const pairs = toPairs(entries);
    if (pairs.length === 0) {
      throw new ValidationError('Invalid stats payload', [
        { field: fieldPrefix, issue: 'Must contain at least one stat' },
      ]);
    }

    const copied = new Map<string, number>();
    for (const [key, value] of pairs) {
      if (!STAT_KEY_PATTERN.test(key)) {
        throw new ValidationError('Invalid stats payload', [
          {
            field: `${fieldPrefix}.${key}`,
            issue: 'Stat key must match ^[a-z][a-zA-Z0-9_]{0,31}$',
          },
        ]);
      }

      if (typeof value !== 'number' || !Number.isInteger(value) || value < 0) {
        throw new ValidationError('Invalid stats payload', [
          {
            field: `${fieldPrefix}.${key}`,
            issue: 'Must be an integer greater than or equal to 0',
          },
        ]);
      }

      copied.set(key, value);
    }

    return new ResultStats(copied);
  }

  public get(key: string): number | undefined {
    return this.values.get(key);
  }

  public has(key: string): boolean {
    return this.values.has(key);
  }

  public get size(): number {
    return this.values.size;
  }

  public entries(): ReadonlyMap<string, number> {
    return new Map(this.values);
  }

  public toPlainObject(): Readonly<Record<string, number>> {
    const sortedKeys = Array.from(this.values.keys()).sort();
    const record: Record<string, number> = {};
    for (const key of sortedKeys) {
      record[key] = this.values.get(key) as number;
    }
    return record;
  }

  public equals(other: ResultStats): boolean {
    if (this.values.size !== other.values.size) {
      return false;
    }

    for (const [key, value] of this.values.entries()) {
      if (other.values.get(key) !== value) {
        return false;
      }
    }

    return true;
  }
}
