import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { LevelDocumentSchema } from '../../../src/modules/levels/interface-adapters/validation/level-document-schema';
import { DomainError, GameId, Timestamp } from '../../../src/shared/domain';
import {
  Game,
  GameName,
  HexaFitLevelValidator,
  HexaSortLevelValidator,
  LevelDefinition,
  LevelDocument,
  LevelDocumentObject,
  LevelNumber,
  LevelSchemaValidator,
  LevelValidatorRegistry,
  LevelVersion,
} from '../../../src/modules/levels/domain';

const REPO_ROOT = path.resolve(__dirname, '..', '..', '..');

function collectJsonFiles(dirPath: string): readonly string[] {
  if (!existsSync(dirPath)) {
    return [];
  }
  return readdirSync(dirPath)
    .filter((name) => name.endsWith('.json'))
    .sort()
    .map((name) => path.join(dirPath, name));
}

export class LevelDomainTestApi {
  private registry = new LevelValidatorRegistry([
    new HexaFitLevelValidator(),
    new HexaSortLevelValidator(),
  ]);
  private readonly schema = new LevelDocumentSchema();
  private existingDefinition: LevelDefinition | undefined;
  private result: unknown;
  private thrownError: unknown;
  private batchPassedCount = 0;
  private batchRejectedCount = 0;

  public static create(): LevelDomainTestApi {
    return new LevelDomainTestApi();
  }

  public givenExistingDefinition(definition: LevelDefinition): this {
    this.existingDefinition = definition;
    return this;
  }

  public givenValidators(validators: readonly LevelSchemaValidator[]): this {
    this.registry = new LevelValidatorRegistry(validators);
    return this;
  }

  public whenCreatingGameName(value: string): void {
    this.capture(() => GameName.create(value));
  }

  public whenCreatingLevelNumber(value: number): void {
    this.capture(() => LevelNumber.create(value));
  }

  public whenCreatingLevelVersion(value: number): void {
    this.capture(() => LevelVersion.create(value));
  }

  public whenCreatingDocument(raw: LevelDocumentObject): void {
    this.capture(() => LevelDocument.create(raw));
  }

  public whenCreatingDefinition(
    raw: LevelDocumentObject,
    nowIso = '2026-12-03T12:00:00.000Z',
  ): void {
    this.capture(() => {
      const document = LevelDocument.create(raw);
      const validator = this.registry.validatorFor(document.gameId);
      return LevelDefinition.create(document, validator, Timestamp.fromIsoString(nowIso));
    });
  }

  public whenRevisingDefinition(
    raw: LevelDocumentObject,
    nowIso = '2026-12-03T13:00:00.000Z',
  ): void {
    this.capture(() => {
      if (!this.existingDefinition) {
        throw new Error('Existing LevelDefinition must be set before revising');
      }
      const document = LevelDocument.create(raw);
      const validator = this.registry.validatorFor(this.existingDefinition.gameId);
      return this.existingDefinition.revise(document, validator, Timestamp.fromIsoString(nowIso));
    });
  }

  public whenValidatingWith(validator: LevelSchemaValidator, raw: LevelDocumentObject): void {
    this.capture(() => {
      const document = LevelDocument.create(raw);
      validator.validate(document);
      return validator.uniquePayloadKey(document);
    });
  }

  public whenLookingUpValidator(gameId: string): void {
    this.capture(() => this.registry.validatorFor(GameId.create(gameId)));
  }

  public whenRegisteringDuplicateValidators(): void {
    this.capture(
      () => new LevelValidatorRegistry([new HexaFitLevelValidator(), new HexaFitLevelValidator()]),
    );
  }

  public whenValidatingAllBundledLevelsAndExamples(): void {
    this.batchPassedCount = 0;
    this.thrownError = undefined;
    const levelsRoot = path.join(REPO_ROOT, 'levels');
    const variantDirs = readdirSync(levelsRoot)
      .map((entry) => path.join(levelsRoot, entry))
      .filter((entry) => statSync(entry).isDirectory());
    const files = [
      ...collectJsonFiles(path.join(REPO_ROOT, 'docs', 'schemas', 'examples')),
      ...variantDirs.flatMap(collectJsonFiles),
    ];

    try {
      for (const file of files) {
        const parsed: unknown = JSON.parse(readFileSync(file, 'utf8'));
        const document = LevelDocument.create(parsed as LevelDocumentObject);
        const validator = this.registry.validatorFor(document.gameId);
        LevelDefinition.create(
          document,
          validator,
          Timestamp.fromIsoString('2026-12-03T12:00:00.000Z'),
        );
        this.batchPassedCount += 1;
      }
    } catch (error: unknown) {
      this.thrownError = error;
    }
  }

  public whenValidatingAllInvalidLevelFixtures(): void {
    this.batchRejectedCount = 0;
    this.thrownError = undefined;
    const fixtureFiles = collectJsonFiles(
      path.join(REPO_ROOT, 'tool', 'fixtures', 'invalid-levels'),
    );

    for (const file of fixtureFiles) {
      let parsed: unknown;
      try {
        parsed = JSON.parse(readFileSync(file, 'utf8'));
      } catch {
        continue;
      }

      try {
        // The schema adapter checks the shape and the domain the rest, as the endpoint does.
        this.schema.validate(parsed);
        const document = LevelDocument.create(parsed as LevelDocumentObject);
        const validator = this.registry.validatorFor(document.gameId);
        LevelDefinition.create(
          document,
          validator,
          Timestamp.fromIsoString('2026-12-03T12:00:00.000Z'),
        );
        this.thrownError = new Error(`Invalid fixture was accepted: ${file}`);
        return;
      } catch (error: unknown) {
        if (!(error instanceof DomainError) || error.code() !== 'VALIDATION_ERROR') {
          this.thrownError = error;
          return;
        }
        this.batchRejectedCount += 1;
      }
    }
  }

  public thenAllBundledFilesPassed(minimumCount: number): void {
    expect(this.thrownError).toBeUndefined();
    expect(this.batchPassedCount).toBeGreaterThanOrEqual(minimumCount);
  }

  public thenAllInvalidFixturesWereRejected(minimumCount: number): void {
    expect(this.thrownError).toBeUndefined();
    expect(this.batchRejectedCount).toBeGreaterThanOrEqual(minimumCount);
  }

  public thenSucceeded(): void {
    expect(this.thrownError).toBeUndefined();
  }

  public thenGameNameIs(expected: string): void {
    expect(this.thrownError).toBeUndefined();
    const name = this.result as GameName;
    expect(name.value).toBe(expected);
    expect(name.toString()).toBe(expected);
    expect(name.equals(GameName.restore(expected))).toBe(true);
  }

  public thenLevelNumberIs(expected: number, expectedPadded: string): void {
    expect(this.thrownError).toBeUndefined();
    const num = this.result as LevelNumber;
    expect(num.value).toBe(expected);
    expect(num.toPaddedString()).toBe(expectedPadded);
    expect(num.toString()).toBe(String(expected));
    expect(num.equals(LevelNumber.restore(expected))).toBe(true);
  }

  public thenLevelVersionIs(expected: number): void {
    expect(this.thrownError).toBeUndefined();
    const version = this.result as LevelVersion;
    expect(version.value).toBe(expected);
    expect(version.toString()).toBe(String(expected));
    expect(version.equals(LevelVersion.restore(expected))).toBe(true);
    expect(LevelVersion.create(expected + 1).isGreaterThan(version)).toBe(true);
    expect(version.isGreaterThan(version)).toBe(false);
  }

  public thenDocumentMatches(expectedLevelId: string, expectedVersion: number): void {
    expect(this.thrownError).toBeUndefined();
    const doc = this.result as LevelDocument;
    expect(doc.formatVersion).toBe(1);
    expect(doc.levelId.value).toBe(expectedLevelId);
    expect(doc.version.value).toBe(expectedVersion);
    expect(doc.difficulty).toBeGreaterThanOrEqual(1);
    expect(doc.equals(LevelDocument.restore(doc.toPlainObject()))).toBe(true);
  }

  public thenDefinitionHasIdentityAndVersion(
    expectedLevelId: string,
    expectedVersion: number,
    expectedUpdatedAtIso: string,
  ): void {
    expect(this.thrownError).toBeUndefined();
    const definition = this.result as LevelDefinition;
    expect(definition.levelId.value).toBe(expectedLevelId);
    expect(definition.version.value).toBe(expectedVersion);
    expect(definition.updatedAt.toIsoString()).toBe(expectedUpdatedAtIso);
    expect(definition.equals(definition)).toBe(true);
  }

  public thenGamePropertiesHold(game: Game, expectedHasLevels: boolean): void {
    expect(game.hasLevels()).toBe(expectedHasLevels);
    expect(game.equals(game)).toBe(true);
    expect(game.name.value.length).toBeGreaterThan(0);
    expect(game.statsConfig.rankingOrder.length).toBeGreaterThan(0);
  }

  public thenUniquePayloadKeyIs(expectedKey: string | null): void {
    expect(this.thrownError).toBeUndefined();
    expect(this.result).toBe(expectedKey);
  }

  public thenValidatorRegisteredFor(gameId: string): void {
    expect(this.thrownError).toBeUndefined();
    expect(this.registry.has(GameId.create(gameId))).toBe(true);
    const validator = this.result as LevelSchemaValidator;
    expect(validator.gameId().value).toBe(gameId);
  }

  public thenFailedWithCode(expectedCode: string, expectedField?: string): void {
    expect(this.thrownError).toBeInstanceOf(DomainError);
    const error = this.thrownError as DomainError;
    expect(error.code()).toBe(expectedCode);
    if (expectedField !== undefined) {
      expect(error.details().some((detail) => detail.field === expectedField)).toBe(true);
    }
  }

  public thenFailedWithErrorMessage(substring: string): void {
    expect(this.thrownError).toBeInstanceOf(Error);
    expect((this.thrownError as Error).message).toContain(substring);
  }

  private capture(action: () => unknown): void {
    this.result = undefined;
    this.thrownError = undefined;
    try {
      this.result = action();
    } catch (error: unknown) {
      this.thrownError = error;
    }
  }
}
