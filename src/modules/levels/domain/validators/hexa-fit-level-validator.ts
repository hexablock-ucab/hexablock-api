import { GameId } from '../../../../shared/domain';
import { LevelValidationError } from '../errors';
import { BoardCoordinate, CellListBoardShape, LevelDocument } from '../level-document';
import { LevelSchemaValidator, validateCommonLevelRules } from './level-schema-validator';
import { coordinateKey, GridTopology, hasHole, isConnected, normalizeShape } from './topology';

interface Piece {
  readonly cells: readonly BoardCoordinate[];
}

interface Placement {
  readonly at: BoardCoordinate;
  readonly rotation: number;
}

/** The part of a Hexa Fit payload these rules read; `level.schema.json` guarantees its shape. */
interface HexaFitPayload {
  readonly pieces: readonly Piece[];
  readonly par: { readonly moves: number };
  readonly solution?: readonly Placement[];
}

/** L2 for the coordinates of the pieces and the solution (the board is checked in the common rules). */
function assertPieceCoordinates(payload: HexaFitPayload, topology: GridTopology): void {
  payload.pieces.forEach((piece, pieceIndex) => {
    piece.cells.forEach((cell, cellIndex) => {
      if (!topology.validCoordinate(cell)) {
        throw new LevelValidationError('Invalid level definition', [
          {
            field: `payload.pieces[${pieceIndex}].cells[${cellIndex}]`,
            issue: `L2: coordinate is not valid in topology "${topology.name()}"`,
          },
        ]);
      }
    });
  });
  (payload.solution ?? []).forEach((placement, index) => {
    if (!topology.validCoordinate(placement.at)) {
      throw new LevelValidationError('Invalid level definition', [
        {
          field: `payload.solution[${index}].at`,
          issue: `L2: placement coordinate is not valid in topology "${topology.name()}"`,
        },
      ]);
    }
  });
}

/** The rules of Hexa Fit the JSON Schema cannot express: L2 for pieces, F1 to F5 and FIT-2. */
export class HexaFitLevelValidator implements LevelSchemaValidator {
  private readonly id = GameId.create('hexa-fit');

  public gameId(): GameId {
    return this.id;
  }

  public validate(document: LevelDocument): void {
    const topology = validateCommonLevelRules(document, this.id);

    // The schema makes a Hexa Fit board a list of cells, so the shape is trusted here.
    const figure = (document.board.shape as CellListBoardShape).cells;
    const { pieces, par, solution } = document.payload as unknown as HexaFitPayload;
    assertPieceCoordinates({ pieces, par, solution }, topology);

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
    pieces: readonly Piece[],
    solution: readonly Placement[],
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
