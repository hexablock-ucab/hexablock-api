import { GameId } from '../../../../shared/domain';
import { LevelValidationError } from '../errors';
import { LevelDocument } from '../level-document';
import { LevelSchemaValidator, validateCommonLevelRules } from './level-schema-validator';

/** The part of a Hexa Sort payload these rules read; `level.schema.json` guarantees its shape. */
interface HexaSortPayload {
  readonly tray: {
    readonly seed: number;
    readonly stackSize: { readonly min: number; readonly max: number };
  };
  readonly moveThresholds: readonly [number, number];
}

/** The rules of Hexa Sort the JSON Schema cannot express: S1 and S2 (docs/level-format.md). */
export class HexaSortLevelValidator implements LevelSchemaValidator {
  private readonly id = GameId.create('hexa-sort');

  public gameId(): GameId {
    return this.id;
  }

  public validate(document: LevelDocument): void {
    validateCommonLevelRules(document, this.id);

    const { tray, moveThresholds } = document.payload as unknown as HexaSortPayload;

    if (tray.stackSize.min > tray.stackSize.max) {
      throw new LevelValidationError('Invalid level definition', [
        {
          field: 'payload.tray.stackSize',
          issue: 'S1: stackSize.min must be less than or equal to stackSize.max',
        },
      ]);
    }

    if (!(moveThresholds[0] > moveThresholds[1])) {
      throw new LevelValidationError('Invalid level definition', [
        {
          field: 'payload.moveThresholds',
          issue: 'S2: moveThresholds must be strictly descending (first > second)',
        },
      ]);
    }
  }

  public uniquePayloadKey(document: LevelDocument): string {
    const { tray } = document.payload as unknown as HexaSortPayload;
    return `seed:${tray.seed}`;
  }
}
