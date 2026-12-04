import { GameId } from '../../../../shared/domain';
import { LevelValidationError } from '../errors';
import { LevelDocument } from '../level-document';
import { GridTopology, SUPPORTED_TOPOLOGIES } from './topology';

export interface LevelSchemaValidator {
  readonly gameId: GameId;
  validate(document: LevelDocument): void;
  uniquePayloadKey(document: LevelDocument): string | null;
}

export function validateCommonLevelRules(
  document: LevelDocument,
  expectedGameId: GameId,
): GridTopology {
  if (!document.gameId.equals(expectedGameId)) {
    throw new LevelValidationError('Invalid level definition', [
      {
        field: 'gameId',
        issue: `Expected gameId "${expectedGameId.value}", received "${document.gameId.value}"`,
      },
    ]);
  }

  const expectedLevelId = `${document.gameId.value}-${document.number.toPaddedString()}`;
  if (document.levelId.value !== expectedLevelId) {
    throw new LevelValidationError('Invalid level definition', [
      {
        field: 'levelId',
        issue: `L1: levelId must be "${expectedLevelId}" (gameId + 3-digit number)`,
      },
    ]);
  }

  const topology = SUPPORTED_TOPOLOGIES[document.board.topology];
  if (!topology) {
    throw new LevelValidationError('Invalid level definition', [
      {
        field: 'board.topology',
        issue: `Unsupported board topology "${document.board.topology}"`,
      },
    ]);
  }

  if (document.board.shape.kind === 'cells') {
    for (let index = 0; index < document.board.shape.cells.length; index += 1) {
      const cell = document.board.shape.cells[index];
      if (!topology.validCoordinate(cell)) {
        throw new LevelValidationError('Invalid level definition', [
          {
            field: `board.shape.cells[${index}]`,
            issue: `L2: coordinate is not valid in topology "${topology.name}"`,
          },
        ]);
      }
    }
  }

  return topology;
}
