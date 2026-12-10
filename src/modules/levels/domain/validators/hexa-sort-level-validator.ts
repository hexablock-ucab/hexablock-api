import { GameId } from '../../../../shared/domain';
import { LevelValidationError } from '../errors';
import { LevelDocument } from '../level-document';
import { LevelSchemaValidator, validateCommonLevelRules } from './level-schema-validator';

const ALLOWED_PAYLOAD_KEYS = new Set(['goal', 'tray', 'moveThresholds']);
const ALLOWED_TRAY_KEYS = new Set(['seed', 'colors', 'stackSize']);
const ALLOWED_STACK_SIZE_KEYS = new Set(['min', 'max']);
const ALLOWED_COLORS = new Set(['red', 'orange', 'yellow', 'green', 'cyan', 'violet']);
const MAX_SEED = 4_294_967_295;
const MAX_STACK_SIZE = 9;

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

export class HexaSortLevelValidator implements LevelSchemaValidator {
  private readonly id = GameId.create('hexa-sort');

  public gameId(): GameId {
    return this.id;
  }

  public validate(document: LevelDocument): void {
    validateCommonLevelRules(document, this.id);

    const payload = document.payload as Record<string, unknown>;
    assertOnlyAllowedKeys(payload, ALLOWED_PAYLOAD_KEYS, 'payload');

    const goal = payload.goal;
    if (typeof goal !== 'number' || !Number.isInteger(goal) || goal < 1) {
      throw new LevelValidationError('Invalid level definition', [
        { field: 'payload.goal', issue: 'Must be an integer greater than or equal to 1' },
      ]);
    }

    if (!isPlainObject(payload.tray)) {
      throw new LevelValidationError('Invalid level definition', [
        { field: 'payload.tray', issue: 'Must be an object' },
      ]);
    }
    const tray = payload.tray;
    assertOnlyAllowedKeys(tray, ALLOWED_TRAY_KEYS, 'payload.tray');

    const seed = tray.seed;
    if (typeof seed !== 'number' || !Number.isInteger(seed) || seed < 0 || seed > MAX_SEED) {
      throw new LevelValidationError('Invalid level definition', [
        { field: 'payload.tray.seed', issue: `Must be an integer between 0 and ${MAX_SEED}` },
      ]);
    }

    if (!Array.isArray(tray.colors) || tray.colors.length < 2) {
      throw new LevelValidationError('Invalid level definition', [
        { field: 'payload.tray.colors', issue: 'Must contain at least 2 unique colors' },
      ]);
    }
    const seenColors = new Set<string>();
    for (let index = 0; index < tray.colors.length; index += 1) {
      const color: unknown = tray.colors[index];
      if (typeof color !== 'string' || !ALLOWED_COLORS.has(color)) {
        throw new LevelValidationError('Invalid level definition', [
          {
            field: `payload.tray.colors[${index}]`,
            issue: 'Must be one of red, orange, yellow, green, cyan, violet',
          },
        ]);
      }
      if (seenColors.has(color)) {
        throw new LevelValidationError('Invalid level definition', [
          {
            field: `payload.tray.colors[${index}]`,
            issue: `Duplicate color "${color}" is not allowed`,
          },
        ]);
      }
      seenColors.add(color);
    }

    if (!isPlainObject(tray.stackSize)) {
      throw new LevelValidationError('Invalid level definition', [
        { field: 'payload.tray.stackSize', issue: 'Must be an object with min and max' },
      ]);
    }
    const stackSize = tray.stackSize;
    assertOnlyAllowedKeys(stackSize, ALLOWED_STACK_SIZE_KEYS, 'payload.tray.stackSize');

    const min = stackSize.min;
    const max = stackSize.max;
    if (typeof min !== 'number' || !Number.isInteger(min) || min < 1) {
      throw new LevelValidationError('Invalid level definition', [
        {
          field: 'payload.tray.stackSize.min',
          issue: 'Must be an integer greater than or equal to 1',
        },
      ]);
    }
    if (typeof max !== 'number' || !Number.isInteger(max) || max < 1 || max > MAX_STACK_SIZE) {
      throw new LevelValidationError('Invalid level definition', [
        {
          field: 'payload.tray.stackSize.max',
          issue: `Must be an integer between 1 and ${MAX_STACK_SIZE}`,
        },
      ]);
    }
    if (min > max) {
      throw new LevelValidationError('Invalid level definition', [
        {
          field: 'payload.tray.stackSize',
          issue: 'S1: stackSize.min must be less than or equal to stackSize.max',
        },
      ]);
    }

    const moveThresholds = payload.moveThresholds;
    if (
      !Array.isArray(moveThresholds) ||
      moveThresholds.length !== 2 ||
      moveThresholds.some(
        (value) => typeof value !== 'number' || !Number.isInteger(value) || value < 1,
      )
    ) {
      throw new LevelValidationError('Invalid level definition', [
        {
          field: 'payload.moveThresholds',
          issue: 'Must be an array of two positive integers',
        },
      ]);
    }
    const [firstThreshold, secondThreshold] = moveThresholds as [number, number];
    if (!(firstThreshold > secondThreshold)) {
      throw new LevelValidationError('Invalid level definition', [
        {
          field: 'payload.moveThresholds',
          issue: 'S2: moveThresholds must be strictly descending (first > second)',
        },
      ]);
    }
  }

  public uniquePayloadKey(document: LevelDocument): string | null {
    const tray = document.payload.tray;
    if (!isPlainObject(tray)) {
      return null;
    }
    const seed = tray.seed;
    if (typeof seed !== 'number' || !Number.isInteger(seed)) {
      return null;
    }
    return `seed:${seed}`;
  }
}
