import { Timestamp } from './timestamp';
import { ValidationError } from './validation-error';

const STAT_KEY_PATTERN = /^[a-z][a-zA-Z0-9_]{0,31}$/;
const LEVELS_COMPLETED_KEY = 'levelsCompleted';
// Signed 32-bit PostgreSQL `integer` max; prevents `(stats->>'<key>')::integer` cast overflow (NFR-06c).
const MAX_STAT_VALUE = 2_147_483_647;

export type RankingDirection = 'ASC' | 'DESC';

export interface StatRule {
  readonly required: boolean;
  readonly min: number;
  readonly max?: number;
}

export interface RankingCriterion {
  readonly key: string;
  readonly direction: RankingDirection;
}

export interface VariantStatsConfigProps {
  readonly allowedStats: Readonly<Record<string, StatRule>>;
  readonly rankingOrder: readonly RankingCriterion[];
  readonly mergeTieBreakers: readonly RankingCriterion[];
  readonly globalRankingOrder?: readonly RankingCriterion[];
}

export type StatEntriesInput = ReadonlyMap<string, number> | Readonly<Record<string, number>>;

export interface ComparableStatResult {
  readonly stats: StatEntriesInput;
  readonly achievedAt: Timestamp;
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isRankingDirection(value: unknown): value is RankingDirection {
  return value === 'ASC' || value === 'DESC';
}

function isReadonlyMap(stats: StatEntriesInput): stats is ReadonlyMap<string, number> {
  return stats instanceof Map;
}

function readStatValue(stats: StatEntriesInput, key: string): number | undefined {
  if (isReadonlyMap(stats)) {
    return stats.get(key);
  }
  return Object.prototype.hasOwnProperty.call(stats, key) ? stats[key] : undefined;
}

function toStatEntries(stats: StatEntriesInput): readonly (readonly [string, number])[] {
  if (isReadonlyMap(stats)) {
    return Array.from(stats.entries());
  }
  return Object.entries(stats);
}

function validateCriterionList(
  raw: unknown,
  field: string,
  allowedKeys: ReadonlySet<string>,
  allowEmpty: boolean,
  allowLevelsCompleted: boolean,
): readonly RankingCriterion[] {
  if (!Array.isArray(raw)) {
    throw new ValidationError('Invalid stats configuration', [
      { field, issue: 'Must be an array of ranking criteria' },
    ]);
  }

  if (!allowEmpty && raw.length === 0) {
    throw new ValidationError('Invalid stats configuration', [
      { field, issue: 'Must contain at least one ranking criterion' },
    ]);
  }

  const criteria: RankingCriterion[] = [];
  for (let index = 0; index < raw.length; index += 1) {
    const item: unknown = raw[index];
    const itemField = `${field}[${index}]`;
    if (!isPlainRecord(item)) {
      throw new ValidationError('Invalid stats configuration', [
        { field: itemField, issue: 'Must be an object with key and direction' },
      ]);
    }

    const key = item.key;
    const direction = item.direction;

    if (typeof key !== 'string' || !STAT_KEY_PATTERN.test(key)) {
      throw new ValidationError('Invalid stats configuration', [
        {
          field: `${itemField}.key`,
          issue: 'Must match ^[a-z][a-zA-Z0-9_]{0,31}$',
        },
      ]);
    }

    const isKnownKey =
      allowedKeys.has(key) || (allowLevelsCompleted && key === LEVELS_COMPLETED_KEY);
    if (!isKnownKey) {
      throw new ValidationError('Invalid stats configuration', [
        {
          field: `${itemField}.key`,
          issue: `Stat key "${key}" is not declared in allowedStats`,
        },
      ]);
    }

    if (!isRankingDirection(direction)) {
      throw new ValidationError('Invalid stats configuration', [
        {
          field: `${itemField}.direction`,
          issue: 'Must be ASC or DESC',
        },
      ]);
    }

    criteria.push(Object.freeze({ key, direction }));
  }

  return Object.freeze(criteria);
}

export class VariantStatsConfig {
  private readonly allowedStatsMap: ReadonlyMap<string, StatRule>;
  private readonly rankingCriteria: readonly RankingCriterion[];
  private readonly mergeTieBreakerCriteria: readonly RankingCriterion[];
  private readonly globalRankingCriteria: readonly RankingCriterion[] | undefined;

  private constructor(
    allowedStatsMap: ReadonlyMap<string, StatRule>,
    rankingCriteria: readonly RankingCriterion[],
    mergeTieBreakerCriteria: readonly RankingCriterion[],
    globalRankingCriteria: readonly RankingCriterion[] | undefined,
  ) {
    this.allowedStatsMap = allowedStatsMap;
    this.rankingCriteria = rankingCriteria;
    this.mergeTieBreakerCriteria = mergeTieBreakerCriteria;
    this.globalRankingCriteria = globalRankingCriteria;
  }

  public static create(raw: unknown): VariantStatsConfig {
    if (!isPlainRecord(raw)) {
      throw new ValidationError('Invalid stats configuration', [
        { field: 'statsConfig', issue: 'Must be an object' },
      ]);
    }

    if (!isPlainRecord(raw.allowedStats)) {
      throw new ValidationError('Invalid stats configuration', [
        {
          field: 'statsConfig.allowedStats',
          issue: 'Must be an object mapping stat keys to rules',
        },
      ]);
    }

    const statEntries = Object.entries(raw.allowedStats);
    if (statEntries.length === 0) {
      throw new ValidationError('Invalid stats configuration', [
        { field: 'statsConfig.allowedStats', issue: 'Must declare at least one stat' },
      ]);
    }

    const allowedStatsMap = new Map<string, StatRule>();
    for (const [key, rawRule] of statEntries) {
      if (!STAT_KEY_PATTERN.test(key) || key === LEVELS_COMPLETED_KEY) {
        throw new ValidationError('Invalid stats configuration', [
          {
            field: `statsConfig.allowedStats.${key}`,
            issue: 'Stat key must match ^[a-z][a-zA-Z0-9_]{0,31}$ and cannot be levelsCompleted',
          },
        ]);
      }

      if (!isPlainRecord(rawRule)) {
        throw new ValidationError('Invalid stats configuration', [
          {
            field: `statsConfig.allowedStats.${key}`,
            issue: 'Stat rule must be an object',
          },
        ]);
      }

      const { required, min, max } = rawRule;
      if (typeof required !== 'boolean') {
        throw new ValidationError('Invalid stats configuration', [
          {
            field: `statsConfig.allowedStats.${key}.required`,
            issue: 'Must be a boolean',
          },
        ]);
      }

      if (typeof min !== 'number' || !Number.isInteger(min) || min < 0) {
        throw new ValidationError('Invalid stats configuration', [
          {
            field: `statsConfig.allowedStats.${key}.min`,
            issue: 'Must be an integer greater than or equal to 0',
          },
        ]);
      }

      if (max !== undefined && (typeof max !== 'number' || !Number.isInteger(max) || max < min)) {
        throw new ValidationError('Invalid stats configuration', [
          {
            field: `statsConfig.allowedStats.${key}.max`,
            issue: 'Must be an integer greater than or equal to min',
          },
        ]);
      }

      const rule: StatRule =
        max === undefined
          ? Object.freeze({ required, min })
          : Object.freeze({ required, min, max });
      allowedStatsMap.set(key, rule);
    }

    const allowedKeys = new Set(allowedStatsMap.keys());
    const rankingOrder = validateCriterionList(
      raw.rankingOrder,
      'statsConfig.rankingOrder',
      allowedKeys,
      false,
      false,
    );
    const mergeTieBreakers = validateCriterionList(
      raw.mergeTieBreakers,
      'statsConfig.mergeTieBreakers',
      allowedKeys,
      true,
      false,
    );
    const globalRankingOrder =
      raw.globalRankingOrder === undefined
        ? undefined
        : validateCriterionList(
            raw.globalRankingOrder,
            'statsConfig.globalRankingOrder',
            allowedKeys,
            false,
            true,
          );

    return new VariantStatsConfig(
      allowedStatsMap,
      rankingOrder,
      mergeTieBreakers,
      globalRankingOrder,
    );
  }

  public static restore(raw: unknown): VariantStatsConfig {
    return VariantStatsConfig.create(raw);
  }

  public get allowedStats(): ReadonlyMap<string, StatRule> {
    return new Map(this.allowedStatsMap);
  }

  public get rankingOrder(): readonly RankingCriterion[] {
    return this.rankingCriteria;
  }

  public get mergeTieBreakers(): readonly RankingCriterion[] {
    return this.mergeTieBreakerCriteria;
  }

  public get globalRankingOrder(): readonly RankingCriterion[] | undefined {
    return this.globalRankingCriteria;
  }

  public validateStats(entries: StatEntriesInput, fieldPrefix = 'stats'): void {
    const pairs = toStatEntries(entries);
    if (pairs.length === 0) {
      throw new ValidationError('Invalid stats payload', [
        { field: fieldPrefix, issue: 'Must contain at least one stat' },
      ]);
    }

    const presentKeys = new Set<string>();
    for (const [key, value] of pairs) {
      const rule = this.allowedStatsMap.get(key);
      if (!rule) {
        throw new ValidationError('Invalid stats payload', [
          {
            field: `${fieldPrefix}.${key}`,
            issue: `Stat "${key}" is not allowed for this variant`,
          },
        ]);
      }

      if (typeof value !== 'number' || !Number.isInteger(value)) {
        throw new ValidationError('Invalid stats payload', [
          {
            field: `${fieldPrefix}.${key}`,
            issue: 'Must be an integer',
          },
        ]);
      }

      if (value < rule.min) {
        throw new ValidationError('Invalid stats payload', [
          {
            field: `${fieldPrefix}.${key}`,
            issue: `Must be greater than or equal to ${rule.min}`,
          },
        ]);
      }

      const upperBound =
        rule.max !== undefined ? Math.min(rule.max, MAX_STAT_VALUE) : MAX_STAT_VALUE;
      if (value > upperBound) {
        throw new ValidationError('Invalid stats payload', [
          {
            field: `${fieldPrefix}.${key}`,
            issue: `Must be less than or equal to ${upperBound}`,
          },
        ]);
      }

      presentKeys.add(key);
    }

    for (const [key, rule] of this.allowedStatsMap.entries()) {
      if (rule.required && !presentKeys.has(key)) {
        throw new ValidationError('Invalid stats payload', [
          {
            field: `${fieldPrefix}.${key}`,
            issue: `Missing required stat "${key}"`,
          },
        ]);
      }
    }
  }

  /**
   * Compares two results according to rankingOrder, achievedAt ASC, and optional mergeTieBreakers.
   * Returns a negative number when `a` ranks ahead of (is better than) `b`,
   * a positive number when `b` ranks ahead of `a`, and 0 when tied.
   */
  public compare(
    a: ComparableStatResult,
    b: ComparableStatResult,
    includeMergeTieBreakers = false,
  ): number {
    const primaryDelta = this.compareByCriteria(a.stats, b.stats, this.rankingCriteria);
    if (primaryDelta !== 0) {
      return primaryDelta;
    }

    if (a.achievedAt.isBefore(b.achievedAt)) {
      return -1;
    }
    if (a.achievedAt.isAfter(b.achievedAt)) {
      return 1;
    }

    if (includeMergeTieBreakers) {
      return this.compareByCriteria(a.stats, b.stats, this.mergeTieBreakerCriteria);
    }

    return 0;
  }

  public equals(other: VariantStatsConfig): boolean {
    return JSON.stringify(this.toPlainObject()) === JSON.stringify(other.toPlainObject());
  }

  public toPlainObject(): VariantStatsConfigProps {
    const sortedKeys = Array.from(this.allowedStatsMap.keys()).sort();
    const allowedStats: Record<string, StatRule> = {};
    for (const key of sortedKeys) {
      const rule = this.allowedStatsMap.get(key) as StatRule;
      allowedStats[key] =
        rule.max === undefined
          ? { required: rule.required, min: rule.min }
          : { required: rule.required, min: rule.min, max: rule.max };
    }

    return {
      allowedStats,
      rankingOrder: this.rankingCriteria.map((criterion) => ({ ...criterion })),
      mergeTieBreakers: this.mergeTieBreakerCriteria.map((criterion) => ({ ...criterion })),
      ...(this.globalRankingCriteria !== undefined
        ? { globalRankingOrder: this.globalRankingCriteria.map((criterion) => ({ ...criterion })) }
        : {}),
    };
  }

  private compareByCriteria(
    statsA: StatEntriesInput,
    statsB: StatEntriesInput,
    criteria: readonly RankingCriterion[],
  ): number {
    for (const criterion of criteria) {
      const valueA = readStatValue(statsA, criterion.key);
      const valueB = readStatValue(statsB, criterion.key);

      if (valueA === undefined && valueB === undefined) {
        continue;
      }
      if (valueA === undefined) {
        return 1;
      }
      if (valueB === undefined) {
        return -1;
      }
      if (valueA !== valueB) {
        return criterion.direction === 'DESC' ? valueB - valueA : valueA - valueB;
      }
    }

    return 0;
  }
}
