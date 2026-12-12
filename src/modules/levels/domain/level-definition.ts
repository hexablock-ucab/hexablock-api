import { GameId, LevelId, Timestamp } from '../../../shared/domain';
import { LevelValidationError, LevelVersionNotGreaterError } from './errors';
import { LevelDocument } from './level-document';
import { LevelNumber } from './level-number';
import { LevelVersion } from './level-version';
import { LevelSchemaValidator } from './validators/level-schema-validator';

export interface RestoreLevelDefinitionProps {
  readonly levelId: LevelId;
  readonly gameId: GameId;
  readonly number: LevelNumber;
  readonly version: LevelVersion;
  readonly document: LevelDocument;
  /** The value that must be unique among the levels of a variant, or null when none must be. */
  readonly uniquePayloadKey: string | null;
  readonly updatedAt: Timestamp;
}

export class LevelDefinition {
  private readonly levelIdValue: LevelId;
  private readonly gameIdValue: GameId;
  private readonly numberValue: LevelNumber;
  private readonly versionValue: LevelVersion;
  private readonly documentValue: LevelDocument;
  private readonly uniquePayloadKeyValue: string | null;
  private readonly updatedAtValue: Timestamp;

  private constructor(props: RestoreLevelDefinitionProps) {
    this.levelIdValue = props.levelId;
    this.gameIdValue = props.gameId;
    this.numberValue = props.number;
    this.versionValue = props.version;
    this.documentValue = props.document;
    this.uniquePayloadKeyValue = props.uniquePayloadKey;
    this.updatedAtValue = props.updatedAt;
  }

  public static create(
    document: LevelDocument,
    validator: LevelSchemaValidator,
    now: Timestamp,
  ): LevelDefinition {
    validator.validate(document);

    return new LevelDefinition({
      levelId: document.levelId,
      gameId: document.gameId,
      number: document.number,
      version: document.version,
      document,
      uniquePayloadKey: validator.uniquePayloadKey(document),
      updatedAt: now,
    });
  }

  public static restore(props: RestoreLevelDefinitionProps): LevelDefinition {
    return new LevelDefinition(props);
  }

  public get levelId(): LevelId {
    return this.levelIdValue;
  }

  public get gameId(): GameId {
    return this.gameIdValue;
  }

  public get number(): LevelNumber {
    return this.numberValue;
  }

  public get version(): LevelVersion {
    return this.versionValue;
  }

  public get document(): LevelDocument {
    return this.documentValue;
  }

  public get uniquePayloadKey(): string | null {
    return this.uniquePayloadKeyValue;
  }

  public get updatedAt(): Timestamp {
    return this.updatedAtValue;
  }

  public revise(
    newDocument: LevelDocument,
    validator: LevelSchemaValidator,
    now: Timestamp,
  ): LevelDefinition {
    if (!newDocument.levelId.equals(this.levelIdValue)) {
      throw new LevelValidationError('Invalid level update request', [
        { field: 'levelId', issue: 'Body levelId must match path parameter levelId' },
      ]);
    }

    if (!newDocument.gameId.equals(this.gameIdValue)) {
      throw new LevelValidationError('Invalid level update request', [
        { field: 'gameId', issue: 'Cannot change gameId of an existing level' },
      ]);
    }

    if (!newDocument.number.equals(this.numberValue)) {
      throw new LevelValidationError('Invalid level update request', [
        { field: 'number', issue: 'Cannot change number of an existing level' },
      ]);
    }

    if (!newDocument.version.isGreaterThan(this.versionValue)) {
      throw new LevelVersionNotGreaterError(this.versionValue.value, newDocument.version.value);
    }

    validator.validate(newDocument);

    return new LevelDefinition({
      levelId: this.levelIdValue,
      gameId: this.gameIdValue,
      number: this.numberValue,
      version: newDocument.version,
      document: newDocument,
      uniquePayloadKey: validator.uniquePayloadKey(newDocument),
      updatedAt: now,
    });
  }

  public equals(other: LevelDefinition): boolean {
    return this.levelIdValue.equals(other.levelIdValue);
  }
}
