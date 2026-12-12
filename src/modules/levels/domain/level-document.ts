import { GameId, LevelId } from '../../../shared/domain';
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

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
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

  /**
   * Builds a document whose shape the boundary already checked against `level.schema.json`
   * (FR-23): the identifiers are value objects and validate themselves, and the rest is trusted.
   */
  public static create(raw: LevelDocumentObject): LevelDocument {
    return new LevelDocument({
      formatVersion: raw.formatVersion,
      gameId: GameId.create(raw.gameId, 'gameId'),
      levelId: LevelId.create(raw.levelId, 'levelId'),
      number: LevelNumber.create(raw.number, 'number'),
      version: LevelVersion.create(raw.version, 'version'),
      difficulty: raw.difficulty,
      board: deepFreeze(deepCloneJson(raw.board)) as LevelBoard,
      payload: deepFreeze(deepCloneJson(raw.payload)) as Readonly<Record<string, unknown>>,
    });
  }

  public static restore(raw: LevelDocumentObject): LevelDocument {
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
