import { DomainErrorDetail, ValidationError } from '../../../../shared/domain';
import { SyncLevelItemInput, SyncProgressBody } from '../../application';

const SYNC_ALLOWED_FIELDS: ReadonlySet<string> = new Set([
  'gameId',
  'stats',
  'achievedAt',
  'levels',
]);

const LEVEL_ITEM_ALLOWED_FIELDS: ReadonlySet<string> = new Set(['levelId', 'stats', 'achievedAt']);

const GET_PROGRESS_ALLOWED_QUERY_PARAMS: ReadonlySet<string> = new Set(['gameId']);

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function hasOwn(record: Record<string, unknown>, key: string): boolean {
  return Object.prototype.hasOwnProperty.call(record, key);
}

function collectUnknownKeys(
  record: Record<string, unknown>,
  allowed: ReadonlySet<string>,
  prefix = '',
): DomainErrorDetail[] {
  const details: DomainErrorDetail[] = [];
  for (const key of Object.keys(record)) {
    if (!allowed.has(key)) {
      details.push({
        field: prefix.length > 0 ? `${prefix}.${key}` : key,
        issue: 'Unknown property is not allowed',
      });
    }
  }
  return details;
}

function parseStatsRecord(
  raw: unknown,
  fieldPrefix: string,
  details: DomainErrorDetail[],
): Readonly<Record<string, number>> | undefined {
  if (!isPlainObject(raw)) {
    details.push({
      field: fieldPrefix,
      issue: 'Must be an object mapping stat keys to integers',
    });
    return undefined;
  }

  const result: Record<string, number> = {};
  for (const [key, value] of Object.entries(raw)) {
    if (typeof value !== 'number' || !Number.isInteger(value)) {
      details.push({
        field: `${fieldPrefix}.${key}`,
        issue: 'Must be an integer',
      });
      continue;
    }
    result[key] = value;
  }

  return result;
}

export type ParsedSyncProgressBody = SyncProgressBody;

export function parseGetProgressQuery(rawQuery: Record<string, unknown>): {
  readonly gameId?: string;
} {
  const details = collectUnknownKeys(rawQuery, GET_PROGRESS_ALLOWED_QUERY_PARAMS);

  let gameId: string | undefined;
  if (hasOwn(rawQuery, 'gameId') && rawQuery.gameId !== undefined) {
    if (typeof rawQuery.gameId !== 'string') {
      details.push({ field: 'gameId', issue: 'Must be a single string' });
    } else {
      gameId = rawQuery.gameId;
    }
  }

  if (details.length > 0) {
    throw new ValidationError('Invalid progress query', details);
  }

  return { gameId };
}

export function parseSyncProgressRequest(body: unknown): ParsedSyncProgressBody {
  const errorMessage = 'Invalid progress payload';
  if (!isPlainObject(body)) {
    throw new ValidationError(errorMessage, [
      { field: 'body', issue: 'Request body must be a JSON object' },
    ]);
  }

  const details = collectUnknownKeys(body, SYNC_ALLOWED_FIELDS);

  let gameId = '';
  if (typeof body.gameId !== 'string') {
    details.push({ field: 'gameId', issue: 'Must be a string' });
  } else {
    gameId = body.gameId;
  }

  const hasStatsField = hasOwn(body, 'stats') && body.stats !== undefined;
  const hasAchievedAtField = hasOwn(body, 'achievedAt') && body.achievedAt !== undefined;
  const hasLevelsField = hasOwn(body, 'levels') && body.levels !== undefined;

  let stats: Readonly<Record<string, number>> | undefined;
  if (hasStatsField) {
    stats = parseStatsRecord(body.stats, 'stats', details);
  }

  let achievedAt: string | undefined;
  if (hasAchievedAtField) {
    if (typeof body.achievedAt !== 'string') {
      details.push({ field: 'achievedAt', issue: 'Must be an ISO-8601 date-time string' });
    } else {
      achievedAt = body.achievedAt;
    }
  }

  let levels: SyncLevelItemInput[] | undefined;
  if (hasLevelsField) {
    if (!Array.isArray(body.levels)) {
      details.push({ field: 'levels', issue: 'Must be an array of level progress items' });
    } else {
      levels = [];
      for (let index = 0; index < body.levels.length; index += 1) {
        const rawItem: unknown = body.levels[index];
        const prefix = `levels[${index}]`;
        if (!isPlainObject(rawItem)) {
          details.push({ field: prefix, issue: 'Must be an object' });
          continue;
        }

        details.push(...collectUnknownKeys(rawItem, LEVEL_ITEM_ALLOWED_FIELDS, prefix));

        let itemLevelId = '';
        if (typeof rawItem.levelId !== 'string') {
          details.push({ field: `${prefix}.levelId`, issue: 'Must be a string' });
        } else {
          itemLevelId = rawItem.levelId;
        }

        const itemStats = parseStatsRecord(rawItem.stats, `${prefix}.stats`, details);

        let itemAchievedAt = '';
        if (typeof rawItem.achievedAt !== 'string') {
          details.push({
            field: `${prefix}.achievedAt`,
            issue: 'Must be an ISO-8601 date-time string',
          });
        } else {
          itemAchievedAt = rawItem.achievedAt;
        }

        if (itemStats !== undefined) {
          levels.push({
            levelId: itemLevelId,
            stats: itemStats,
            achievedAt: itemAchievedAt,
          });
        }
      }
    }
  }

  // The shape of SyncProgressRequest: stats and achievedAt go together (dependentRequired),
  // and an endless result and levels never travel in the same body.
  if (hasStatsField !== hasAchievedAtField) {
    details.push({
      field: hasStatsField ? 'achievedAt' : 'stats',
      issue: 'stats and achievedAt must be provided together',
    });
  }
  if (hasLevelsField && (hasStatsField || hasAchievedAtField)) {
    details.push({ field: 'levels', issue: 'levels cannot be sent with stats and achievedAt' });
  }

  if (details.length > 0) {
    throw new ValidationError(errorMessage, details);
  }

  if (levels !== undefined) {
    return { gameId, levels };
  }
  if (stats !== undefined && achievedAt !== undefined) {
    return { gameId, stats, achievedAt };
  }
  return { gameId };
}
