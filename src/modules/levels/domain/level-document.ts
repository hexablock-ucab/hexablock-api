import { GameId, LevelId } from '../../../shared/domain';
import { LevelValidationError } from './errors';
import { LevelNumber } from './level-number';
import { LevelVersion } from './level-version';

export type BoardCoordinate = readonly number[];

export interface RegularBoardShape {
  readonly kind: 'regular';
  readonly radius: number;
}

export interface CellListBoardShape {
  readonly kind: 'cells';
  readonly cells: readonly BoardCoordinate[];
}

export type LevelBoardShape = RegularBoardShape | CellListBoardShape;

export interface LevelBoard {
  readonly topology: string;
  readonly shape: LevelBoardShape;
}

export interface LevelDocumentObject {
  readonly formatVersion: number;
  readonly gameId: string;
  readonly levelId: string;
  readonly number: number;
  readonly version: number;
  readonly difficulty: number;
  readonly board: LevelBoard;
  readonly payload: Readonly<Record<string, unknown>>;
}

const ALLOWED_TOP_LEVEL_KEYS = new Set([
  'formatVersion',
  'gameId',
  'levelId',
  'number',
  'version',
  'difficulty',
  'board',
  'payload',
]);
const ALLOWED_BOARD_KEYS = new Set(['topology', 'shape']);
const ALLOWED_REGULAR_SHAPE_KEYS = new Set(['kind', 'radius']);
const ALLOWED_CELLS_SHAPE_KEYS = new Set(['kind', 'cells']);
const SUPPORTED_FORMAT_VERSION = 1;
const MIN_DIFFICULTY = 1;
const MAX_DIFFICULTY = 5;

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function rejectUnknownKeys(
  record: Record<string, unknown>,
  allowed: ReadonlySet<string>,
  prefix: string,
): void {
  for (const key of Object.keys(record)) {
    if (!allowed.has(key)) {
      const field = prefix ? `${prefix}.${key}` : key;
      throw new LevelValidationError('Invalid level definition', [
        { field, issue: `Unknown property "${key}" is not allowed` },
      ]);
    }
  }
}

function parseCoordinateList(raw: unknown, field: string): readonly BoardCoordinate[] {
  if (!Array.isArray(raw) || raw.length === 0) {
    throw new LevelValidationError('Invalid level definition', [
      { field, issue: 'Must be a non-empty array of integer coordinates' },
    ]);
  }

  const seen = new Set<string>();
  const coords: BoardCoordinate[] = [];
  for (let index = 0; index < raw.length; index += 1) {
    const candidate: unknown = raw[index];
    if (
      !Array.isArray(candidate) ||
      candidate.length === 0 ||
      candidate.some((v) => typeof v !== 'number' || !Number.isInteger(v))
    ) {
      throw new LevelValidationError('Invalid level definition', [
        {
          field: `${field}[${index}]`,
          issue: 'Coordinate must be a non-empty array of integers',
        },
      ]);
    }

    const tuple = candidate as number[];
    const key = tuple.join(',');
    if (seen.has(key)) {
      throw new LevelValidationError('Invalid level definition', [
        {
          field: `${field}[${index}]`,
          issue: `Duplicate coordinate [${key}]`,
        },
      ]);
    }
    seen.add(key);
    coords.push(Object.freeze([...tuple]));
  }

  return Object.freeze(coords);
}

function parseBoard(raw: unknown): LevelBoard {
  if (!isPlainObject(raw)) {
    throw new LevelValidationError('Invalid level definition', [
      { field: 'board', issue: 'Must be an object' },
    ]);
  }

  rejectUnknownKeys(raw, ALLOWED_BOARD_KEYS, 'board');

  if (typeof raw.topology !== 'string' || raw.topology.trim().length === 0) {
    throw new LevelValidationError('Invalid level definition', [
      { field: 'board.topology', issue: 'Must be a non-empty topology string' },
    ]);
  }

  if (!isPlainObject(raw.shape)) {
    throw new LevelValidationError('Invalid level definition', [
      { field: 'board.shape', issue: 'Must be an object' },
    ]);
  }

  const kind = raw.shape.kind;
  if (kind === 'regular') {
    rejectUnknownKeys(raw.shape, ALLOWED_REGULAR_SHAPE_KEYS, 'board.shape');
    const radius = raw.shape.radius;
    if (typeof radius !== 'number' || !Number.isInteger(radius) || radius < 1) {
      throw new LevelValidationError('Invalid level definition', [
        { field: 'board.shape.radius', issue: 'Must be an integer greater than or equal to 1' },
      ]);
    }
    return Object.freeze({
      topology: raw.topology,
      shape: Object.freeze({ kind: 'regular' as const, radius }),
    });
  }

  if (kind === 'cells') {
    rejectUnknownKeys(raw.shape, ALLOWED_CELLS_SHAPE_KEYS, 'board.shape');
    const cells = parseCoordinateList(raw.shape.cells, 'board.shape.cells');
    return Object.freeze({
      topology: raw.topology,
      shape: Object.freeze({ kind: 'cells' as const, cells }),
    });
  }

  throw new LevelValidationError('Invalid level definition', [
    { field: 'board.shape.kind', issue: 'Must be either "regular" or "cells"' },
  ]);
}

function deepCloneJson(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map((item) => deepCloneJson(item));
  }
  if (isPlainObject(value)) {
    const clone: Record<string, unknown> = {};
    for (const [key, nested] of Object.entries(value)) {
      clone[key] = deepCloneJson(nested);
    }
    return clone;
  }
  return value;
}

function deepFreeze<T>(value: T): T {
  if (Array.isArray(value)) {
    for (const item of value) {
      deepFreeze(item);
    }
    return Object.freeze(value);
  }
  if (isPlainObject(value)) {
    for (const nested of Object.values(value)) {
      deepFreeze(nested);
    }
    return Object.freeze(value);
  }
  return value;
}

function canonicalizeJson(value: unknown): string {
  if (Array.isArray(value)) {
    return `[${value.map((item) => canonicalizeJson(item)).join(',')}]`;
  }
  if (isPlainObject(value)) {
    const keys = Object.keys(value).sort();
    const parts = keys.map((key) => `${JSON.stringify(key)}:${canonicalizeJson(value[key])}`);
    return `{${parts.join(',')}}`;
  }
  return JSON.stringify(value);
}

export class LevelDocument {
  private readonly formatVersionValue: number;
  private readonly gameIdValue: GameId;
  private readonly levelIdValue: LevelId;
  private readonly numberValue: LevelNumber;
  private readonly versionValue: LevelVersion;
  private readonly difficultyValue: number;
  private readonly boardValue: LevelBoard;
  private readonly payloadValue: Readonly<Record<string, unknown>>;
  private readonly rawDocument: LevelDocumentObject;

  private constructor(params: {
    formatVersion: number;
    gameId: GameId;
    levelId: LevelId;
    number: LevelNumber;
    version: LevelVersion;
    difficulty: number;
    board: LevelBoard;
    payload: Readonly<Record<string, unknown>>;
  }) {
    this.formatVersionValue = params.formatVersion;
    this.gameIdValue = params.gameId;
    this.levelIdValue = params.levelId;
    this.numberValue = params.number;
    this.versionValue = params.version;
    this.difficultyValue = params.difficulty;
    this.boardValue = params.board;
    this.payloadValue = params.payload;
    this.rawDocument = deepFreeze({
      formatVersion: params.formatVersion,
      gameId: params.gameId.value,
      levelId: params.levelId.value,
      number: params.number.value,
      version: params.version.value,
      difficulty: params.difficulty,
      board: params.board,
      payload: params.payload,
    });
  }

  public static create(raw: unknown): LevelDocument {
    if (!isPlainObject(raw)) {
      throw new LevelValidationError('Invalid level definition', [
        { field: 'body', issue: 'Level definition must be a JSON object' },
      ]);
    }

    rejectUnknownKeys(raw, ALLOWED_TOP_LEVEL_KEYS, '');

    if (raw.formatVersion !== SUPPORTED_FORMAT_VERSION) {
      throw new LevelValidationError('Invalid level definition', [
        { field: 'formatVersion', issue: `Must be ${SUPPORTED_FORMAT_VERSION}` },
      ]);
    }

    const gameId = GameId.create(raw.gameId as string, 'gameId');
    const levelId = LevelId.create(raw.levelId as string, 'levelId');
    const number = LevelNumber.create(raw.number as number, 'number');
    const version = LevelVersion.create(raw.version as number, 'version');

    const difficulty = raw.difficulty;
    if (
      typeof difficulty !== 'number' ||
      !Number.isInteger(difficulty) ||
      difficulty < MIN_DIFFICULTY ||
      difficulty > MAX_DIFFICULTY
    ) {
      throw new LevelValidationError('Invalid level definition', [
        {
          field: 'difficulty',
          issue: `Must be an integer between ${MIN_DIFFICULTY} and ${MAX_DIFFICULTY}`,
        },
      ]);
    }

    const board = parseBoard(raw.board);

    if (!isPlainObject(raw.payload)) {
      throw new LevelValidationError('Invalid level definition', [
        { field: 'payload', issue: 'Must be an object' },
      ]);
    }

    const frozenPayload = deepFreeze(deepCloneJson(raw.payload)) as Readonly<
      Record<string, unknown>
    >;

    return new LevelDocument({
      formatVersion: SUPPORTED_FORMAT_VERSION,
      gameId,
      levelId,
      number,
      version,
      difficulty,
      board,
      payload: frozenPayload,
    });
  }

  public static restore(raw: unknown): LevelDocument {
    return LevelDocument.create(raw);
  }

  public get formatVersion(): number {
    return this.formatVersionValue;
  }

  public get gameId(): GameId {
    return this.gameIdValue;
  }

  public get levelId(): LevelId {
    return this.levelIdValue;
  }

  public get number(): LevelNumber {
    return this.numberValue;
  }

  public get version(): LevelVersion {
    return this.versionValue;
  }

  public get difficulty(): number {
    return this.difficultyValue;
  }

  public get board(): LevelBoard {
    return this.boardValue;
  }

  public get payload(): Readonly<Record<string, unknown>> {
    return this.payloadValue;
  }

  public toPlainObject(): LevelDocumentObject {
    return deepCloneJson(this.rawDocument) as LevelDocumentObject;
  }

  public equals(other: LevelDocument): boolean {
    return canonicalizeJson(this.rawDocument) === canonicalizeJson(other.rawDocument);
  }
}
