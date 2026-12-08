import { DomainErrorDetail, ValidationError } from '../../../../shared/domain';

const ALLOWED_QUERY_PARAMS: ReadonlySet<string> = new Set(['limit', 'offset']);
const INTEGER_STRING_PATTERN = /^-?\d+$/;

function hasOwn(record: Record<string, unknown>, key: string): boolean {
  return Object.prototype.hasOwnProperty.call(record, key);
}

function parseIntegerQueryParam(
  rawQuery: Record<string, unknown>,
  field: 'limit' | 'offset',
  details: DomainErrorDetail[],
): number | undefined {
  if (!hasOwn(rawQuery, field) || rawQuery[field] === undefined) {
    return undefined;
  }

  const raw = rawQuery[field];
  if (typeof raw !== 'string') {
    details.push({ field, issue: 'Must be a single integer value' });
    return undefined;
  }

  if (!INTEGER_STRING_PATTERN.test(raw)) {
    details.push({ field, issue: 'Must be an integer' });
    return undefined;
  }

  const parsed = Number(raw);
  if (!Number.isSafeInteger(parsed)) {
    details.push({ field, issue: 'Must be a valid integer' });
    return undefined;
  }

  return parsed;
}

export interface ParsedLeaderboardQuery {
  readonly limit?: number;
  readonly offset?: number;
}

export function parseLeaderboardQuery(rawQuery: Record<string, unknown>): ParsedLeaderboardQuery {
  const details: DomainErrorDetail[] = [];

  for (const key of Object.keys(rawQuery)) {
    if (!ALLOWED_QUERY_PARAMS.has(key)) {
      details.push({
        field: key,
        issue: 'Unknown query parameter is not allowed',
      });
    }
  }

  const limit = parseIntegerQueryParam(rawQuery, 'limit', details);
  const offset = parseIntegerQueryParam(rawQuery, 'offset', details);

  if (details.length > 0) {
    throw new ValidationError('Invalid leaderboard query', details);
  }

  return {
    ...(limit !== undefined ? { limit } : {}),
    ...(offset !== undefined ? { offset } : {}),
  };
}
