import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { DomainError } from '../../../src/shared/domain';
import { LevelDocumentSchema } from '../../../src/modules/levels/interface-adapters/validation/level-document-schema';

const REPO_ROOT = path.resolve(__dirname, '..', '..', '..');

function jsonFilesOf(dirPath: string): readonly string[] {
  if (!existsSync(dirPath)) {
    return [];
  }
  return readdirSync(dirPath)
    .filter((name) => name.endsWith('.json'))
    .sort()
    .map((name) => path.join(dirPath, name));
}

export class LevelDocumentSchemaTestApi {
  private readonly schema = new LevelDocumentSchema();
  private body: unknown;
  private accepted: unknown;
  private thrownError: unknown;
  private checkedFiles = 0;

  public static create(): LevelDocumentSchemaTestApi {
    return new LevelDocumentSchemaTestApi();
  }

  public givenBody(body: unknown): this {
    this.body = body;
    return this;
  }

  public whenValidating(): void {
    try {
      this.accepted = this.schema.validate(this.body);
    } catch (error: unknown) {
      this.thrownError = error;
    }
  }

  public whenValidatingEveryBundledLevelAndExample(): void {
    const levelsRoot = path.join(REPO_ROOT, 'levels');
    const variantDirs = readdirSync(levelsRoot)
      .map((entry) => path.join(levelsRoot, entry))
      .filter((entry) => statSync(entry).isDirectory());
    const files = [
      ...jsonFilesOf(path.join(REPO_ROOT, 'docs', 'schemas', 'examples')),
      ...variantDirs.flatMap(jsonFilesOf),
    ];
    try {
      for (const file of files) {
        this.schema.validate(JSON.parse(readFileSync(file, 'utf8')));
        this.checkedFiles += 1;
      }
    } catch (error: unknown) {
      this.thrownError = error;
    }
  }

  public thenAccepted(): void {
    expect(this.thrownError).toBeUndefined();
    expect(this.accepted).toEqual(this.body);
  }

  public thenEveryFileWasAccepted(minimumCount: number): void {
    expect(this.thrownError).toBeUndefined();
    expect(this.checkedFiles).toBeGreaterThanOrEqual(minimumCount);
  }

  public thenRejectedAt(field: string): void {
    expect(this.thrownError).toBeInstanceOf(DomainError);
    const error = this.thrownError as DomainError;
    expect(error.code()).toBe('VALIDATION_ERROR');
    expect(error.details().map((detail) => detail.field)).toContain(field);
  }

  public thenRejectedAtEvery(fields: readonly string[]): void {
    expect(this.thrownError).toBeInstanceOf(DomainError);
    const reported = (this.thrownError as DomainError).details().map((detail) => detail.field);
    expect(reported).toEqual(expect.arrayContaining([...fields]));
  }
}
