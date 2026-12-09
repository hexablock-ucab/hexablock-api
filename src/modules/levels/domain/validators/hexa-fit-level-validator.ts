import { GameId } from '../../../../shared/domain';
import { LevelValidationError } from '../errors';
import { BoardCoordinate, LevelDocument } from '../level-document';
import { LevelSchemaValidator, validateCommonLevelRules } from './level-schema-validator';
import { coordinateKey, GridTopology, hasHole, isConnected, normalizeShape } from './topology';

interface ParsedPiece {
  readonly cells: readonly BoardCoordinate[];
}

interface ParsedPar {
  readonly moves: number;
  readonly seconds: number;
}

interface ParsedSolutionPlacement {
  readonly at: BoardCoordinate;
  readonly rotation: number;
}

const ALLOWED_PAYLOAD_KEYS = new Set(['pieces', 'par', 'solution']);
const ALLOWED_PIECE_KEYS = new Set(['cells']);
const ALLOWED_PAR_KEYS = new Set(['moves', 'seconds']);
const ALLOWED_SOLUTION_KEYS = new Set(['at', 'rotation']);

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function assertOnlyAllowedKeys(
  record: Record<string, unknown>,
  allowed: ReadonlySet<string>,
  prefix: string,
): void {
  for (const key of Object.keys(record)) {
    if (!allowed.has(key)) {
      throw new LevelValidationError('Invalid level definition', [
        { field: `${prefix}.${key}`, issue: `Unknown property "${key}" is not allowed` },
      ]);
    }
  }
}

function parseCoordinates(
  raw: unknown,
  field: string,
  topology: GridTopology,
): readonly BoardCoordinate[] {
  if (!Array.isArray(raw) || raw.length === 0) {
    throw new LevelValidationError('Invalid level definition', [
      { field, issue: 'Must be a non-empty array of unique coordinates' },
    ]);
  }

  const seen = new Set<string>();
  const coords: BoardCoordinate[] = [];
  for (let index = 0; index < raw.length; index += 1) {
    const candidate: unknown = raw[index];
    if (
      !Array.isArray(candidate) ||
      candidate.some((v) => typeof v !== 'number' || !Number.isInteger(v))
    ) {
      throw new LevelValidationError('Invalid level definition', [
        { field: `${field}[${index}]`, issue: 'Coordinate must be an array of integers' },
      ]);
    }

    const tuple = candidate as number[];
    if (!topology.validCoordinate(tuple)) {
      throw new LevelValidationError('Invalid level definition', [
        {
          field: `${field}[${index}]`,
          issue: `L2: coordinate is not valid in topology "${topology.name()}"`,
        },
      ]);
    }

    const key = coordinateKey(tuple);
    if (seen.has(key)) {
      throw new LevelValidationError('Invalid level definition', [
        { field: `${field}[${index}]`, issue: `Duplicate coordinate [${key}]` },
      ]);
    }

    seen.add(key);
    coords.push(tuple);
  }

  return coords;
}

function parsePieces(raw: unknown, topology: GridTopology): readonly ParsedPiece[] {
  if (!Array.isArray(raw) || raw.length === 0) {
    throw new LevelValidationError('Invalid level definition', [
      { field: 'payload.pieces', issue: 'Must be a non-empty array of pieces' },
    ]);
  }

  const pieces: ParsedPiece[] = [];
  for (let index = 0; index < raw.length; index += 1) {
    const item: unknown = raw[index];
    const field = `payload.pieces[${index}]`;
    if (!isPlainObject(item)) {
      throw new LevelValidationError('Invalid level definition', [
        { field, issue: 'Piece must be an object with cells' },
      ]);
    }

    assertOnlyAllowedKeys(item, ALLOWED_PIECE_KEYS, field);
    const cells = parseCoordinates(item.cells, `${field}.cells`, topology);
    pieces.push({ cells });
  }

  return pieces;
}

function parsePar(raw: unknown): ParsedPar {
  if (!isPlainObject(raw)) {
    throw new LevelValidationError('Invalid level definition', [
      { field: 'payload.par', issue: 'Must be an object with moves and seconds' },
    ]);
  }

  assertOnlyAllowedKeys(raw, ALLOWED_PAR_KEYS, 'payload.par');

  const moves = raw.moves;
  if (typeof moves !== 'number' || !Number.isInteger(moves) || moves < 1) {
    throw new LevelValidationError('Invalid level definition', [
      { field: 'payload.par.moves', issue: 'Must be an integer greater than or equal to 1' },
    ]);
  }

  const seconds = raw.seconds;
  if (typeof seconds !== 'number' || !Number.isInteger(seconds) || seconds < 1) {
    throw new LevelValidationError('Invalid level definition', [
      { field: 'payload.par.seconds', issue: 'Must be an integer greater than or equal to 1' },
    ]);
  }

  return { moves, seconds };
}

function parseSolution(
  raw: unknown,
  topology: GridTopology,
): readonly ParsedSolutionPlacement[] | undefined {
  if (raw === undefined) {
    return undefined;
  }

  if (!Array.isArray(raw) || raw.length === 0) {
    throw new LevelValidationError('Invalid level definition', [
      { field: 'payload.solution', issue: 'Must be a non-empty array when provided' },
    ]);
  }

  const placements: ParsedSolutionPlacement[] = [];
  for (let index = 0; index < raw.length; index += 1) {
    const item: unknown = raw[index];
    const field = `payload.solution[${index}]`;
    if (!isPlainObject(item)) {
      throw new LevelValidationError('Invalid level definition', [
        { field, issue: 'Placement must be an object with at and rotation' },
      ]);
    }

    assertOnlyAllowedKeys(item, ALLOWED_SOLUTION_KEYS, field);

    const at = item.at;
    if (
      !Array.isArray(at) ||
      at.some((v) => typeof v !== 'number' || !Number.isInteger(v)) ||
      !topology.validCoordinate(at as number[])
    ) {
      throw new LevelValidationError('Invalid level definition', [
        {
          field: `${field}.at`,
          issue: `L2: placement coordinate is not valid in topology "${topology.name()}"`,
        },
      ]);
    }

    const rotation = item.rotation;
    if (typeof rotation !== 'number' || !Number.isInteger(rotation) || rotation < 0) {
      throw new LevelValidationError('Invalid level definition', [
        { field: `${field}.rotation`, issue: 'Must be an integer greater than or equal to 0' },
      ]);
    }

    placements.push({ at: at as number[], rotation });
  }

  return placements;
}

export class HexaFitLevelValidator implements LevelSchemaValidator {
  private readonly id = GameId.create('hexa-fit');

  public gameId(): GameId {
    return this.id;
  }

  public validate(document: LevelDocument): void {
    const topology = validateCommonLevelRules(document, this.id);

    if (document.board.shape.kind !== 'cells') {
      throw new LevelValidationError('Invalid level definition', [
        {
          field: 'board.shape.kind',
          issue: 'Hexa Fit levels require board.shape.kind to be "cells"',
        },
      ]);
    }

    const figure = document.board.shape.cells;
    const payload = document.payload as Record<string, unknown>;
    assertOnlyAllowedKeys(payload, ALLOWED_PAYLOAD_KEYS, 'payload');

    const pieces = parsePieces(payload.pieces, topology);
    const par = parsePar(payload.par);
    const solution = parseSolution(payload.solution, topology);

    if (!isConnected(topology, figure)) {
      throw new LevelValidationError('Invalid level definition', [
        { field: 'board.shape.cells', issue: 'F1: the figure is not connected (FIT-1)' },
      ]);
    }

    if (hasHole(topology, figure)) {
      throw new LevelValidationError('Invalid level definition', [
        { field: 'board.shape.cells', issue: 'F1: the figure has a hole (FIT-1)' },
      ]);
    }

    for (let index = 0; index < pieces.length; index += 1) {
      if (!isConnected(topology, pieces[index].cells)) {
        throw new LevelValidationError('Invalid level definition', [
          {
            field: `payload.pieces[${index}].cells`,
            issue: `F2: piece ${index} is not connected (FIT-2)`,
          },
        ]);
      }
    }

    const totalPieceArea = pieces.reduce((sum, piece) => sum + piece.cells.length, 0);
    if (totalPieceArea !== figure.length) {
      throw new LevelValidationError('Invalid level definition', [
        {
          field: 'payload.pieces',
          issue: `F3: pieces cover ${totalPieceArea} cells, figure has ${figure.length} cells`,
        },
      ]);
    }

    if (par.moves < pieces.length) {
      throw new LevelValidationError('Invalid level definition', [
        {
          field: 'payload.par.moves',
          issue: `F4: par.moves (${par.moves}) is lower than the number of pieces (${pieces.length})`,
        },
      ]);
    }

    if (solution !== undefined) {
      this.validateSolution(topology, figure, pieces, solution);
    }
  }

  public uniquePayloadKey(): string | null {
    return null;
  }

  private validateSolution(
    topology: GridTopology,
    figure: readonly BoardCoordinate[],
    pieces: readonly ParsedPiece[],
    solution: readonly ParsedSolutionPlacement[],
  ): void {
    if (solution.length !== pieces.length) {
      throw new LevelValidationError('Invalid level definition', [
        {
          field: 'payload.solution',
          issue: 'F5: solution must have one placement per piece',
        },
      ]);
    }

    const figureSet = new Set(figure.map(coordinateKey));
    const covered = new Map<string, number>();

    for (let index = 0; index < solution.length; index += 1) {
      const placement = solution[index];
      const piece = pieces[index];
      const steps = placement.rotation % topology.rotationCount();

      for (const cell of piece.cells) {
        let rotated = cell;
        for (let step = 0; step < steps; step += 1) {
          rotated = topology.rotate(rotated);
        }
        const placed = rotated.map((value, axis) => value + placement.at[axis]);
        const key = coordinateKey(placed);
        covered.set(key, (covered.get(key) ?? 0) + 1);
      }
    }

    for (const count of covered.values()) {
      if (count > 1) {
        throw new LevelValidationError('Invalid level definition', [
          { field: 'payload.solution', issue: 'F5: solution overlaps pieces' },
        ]);
      }
    }

    for (const key of covered.keys()) {
      if (!figureSet.has(key)) {
        throw new LevelValidationError('Invalid level definition', [
          { field: 'payload.solution', issue: 'F5: solution places a piece outside the figure' },
        ]);
      }
    }

    if (covered.size !== figureSet.size) {
      throw new LevelValidationError('Invalid level definition', [
        { field: 'payload.solution', issue: 'F5: solution leaves uncovered gaps in the figure' },
      ]);
    }

    // FIT-2 (PR #24): non-symmetric pieces must not arrive in the tray already in their solved orientation.
    for (let index = 0; index < pieces.length; index += 1) {
      const piece = pieces[index];
      const turns: (readonly BoardCoordinate[])[] = [piece.cells];
      for (let step = 1; step < topology.rotationCount(); step += 1) {
        turns.push(turns[step - 1].map((cell) => topology.rotate(cell)));
      }
      const uniqueShapes = new Set(turns.map(normalizeShape));
      const isSymmetric = uniqueShapes.size === 1;
      const solvedTurn = turns[solution[index].rotation % topology.rotationCount()];
      if (!isSymmetric && normalizeShape(piece.cells) === normalizeShape(solvedTurn)) {
        throw new LevelValidationError('Invalid level definition', [
          {
            field: `payload.pieces[${index}]`,
            issue: `Piece ${index} reaches the tray already turned to its solved orientation (FIT-2)`,
          },
        ]);
      }
    }
  }
}
