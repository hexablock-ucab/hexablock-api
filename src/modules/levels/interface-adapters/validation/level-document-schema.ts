import Ajv2020, { ErrorObject, ValidateFunction } from 'ajv/dist/2020';
import addFormats from 'ajv-formats';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { DomainErrorDetail } from '../../../../shared/domain';
import { LevelDocumentChecker } from '../../application';
import { LevelDocumentObject, LevelValidationError } from '../../domain';

const SCHEMA_RELATIVE_PATH = 'docs/schemas/level.schema.json';

function locateSchemaFile(): string {
  const fromCwd = path.resolve(process.cwd(), SCHEMA_RELATIVE_PATH);
  if (existsSync(fromCwd)) {
    return fromCwd;
  }
  return path.resolve(__dirname, '../../../../../', SCHEMA_RELATIVE_PATH);
}

/** `/board/shape/cells/1/0` becomes `board.shape.cells[1][0]`. */
function toField(instancePath: string): string {
  return instancePath
    .split('/')
    .filter((segment) => segment.length > 0)
    .map((segment) => segment.replace(/~1/g, '/').replace(/~0/g, '~'))
    .reduce(
      (field, segment) =>
        /^\d+$/.test(segment) ? `${field}[${segment}]` : field ? `${field}.${segment}` : segment,
      '',
    );
}

function join(parent: string, child: string): string {
  return parent ? `${parent}.${child}` : child;
}

function branchOf(
  error: ErrorObject,
): { readonly oneOfPath: string; readonly index: number } | null {
  const match = /^(.*)\/oneOf\/(\d+)\//.exec(error.schemaPath);
  return match ? { oneOfPath: match[1], index: Number(match[2]) } : null;
}

/**
 * Checks the shape of a level document against `docs/schemas/level.schema.json`, the one place
 * that describes the format (FR-23, ADR-0004), and reports every violation with its field.
 * The rules the schema cannot express (L1, L2, F1–F5, S1, S2) stay in the level validators.
 */
export class LevelDocumentSchema implements LevelDocumentChecker {
  private readonly validateSchema: ValidateFunction;

  constructor(schemaFile: string = locateSchemaFile()) {
    const ajv = new Ajv2020({ allErrors: true, strict: true, strictTypes: false });
    addFormats(ajv);
    this.validateSchema = ajv.compile(JSON.parse(readFileSync(schemaFile, 'utf8')) as object);
  }

  /** Throws a `LevelValidationError` that lists every violation. */
  public check(body: unknown): LevelDocumentObject {
    const violations = this.violationsOf(body);
    if (violations.length > 0) {
      throw new LevelValidationError('Invalid level definition', violations);
    }
    return body as LevelDocumentObject;
  }

  public violationsOf(body: unknown): readonly DomainErrorDetail[] {
    if (typeof body !== 'object' || body === null || Array.isArray(body)) {
      return [{ field: 'body', issue: 'Level definition must be a JSON object' }];
    }
    if (this.validateSchema(body)) {
      return [];
    }

    const seen = new Set<string>();
    const details: DomainErrorDetail[] = [];
    for (const error of LevelDocumentSchema.relevant(this.validateSchema.errors ?? [])) {
      const detail = LevelDocumentSchema.describe(error);
      const key = `${detail.field}\u0000${detail.issue}`;
      if (!seen.has(key)) {
        seen.add(key);
        details.push(detail);
      }
    }
    return details;
  }

  /**
   * `if` only routes to the rules of a variant, and a `oneOf` reports every branch, so keep the
   * errors of the branch the document tried to match (the one whose `kind` is right).
   */
  private static relevant(errors: readonly ErrorObject[]): readonly ErrorObject[] {
    const withoutRouting = errors.filter((error) => error.keyword !== 'if');
    const oneOfPaths = new Set(
      withoutRouting
        .filter((e) => e.keyword === 'oneOf')
        .map((e) => e.schemaPath.replace(/\/oneOf$/, '')),
    );
    if (oneOfPaths.size === 0) {
      return withoutRouting;
    }

    const kept: ErrorObject[] = [];
    for (const oneOfPath of oneOfPaths) {
      const branches = withoutRouting.filter((e) => branchOf(e)?.oneOfPath === oneOfPath);
      const indexes = [...new Set(branches.map((e) => branchOf(e)?.index ?? -1))];
      const matching = indexes.filter(
        (index) =>
          !branches.some(
            (e) =>
              branchOf(e)?.index === index &&
              e.keyword === 'const' &&
              e.instancePath.endsWith('/kind'),
          ),
      );
      if (matching.length === 0) {
        const mismatch = branches.find((e) => e.keyword === 'const');
        if (mismatch) {
          kept.push({
            ...mismatch,
            keyword: 'enum',
            params: { allowedValues: ['regular', 'cells'] },
          });
        }
      } else {
        kept.push(...branches.filter((e) => matching.includes(branchOf(e)?.index ?? -1)));
      }
    }

    return [
      ...withoutRouting.filter((e) => e.keyword !== 'oneOf' && branchOf(e) === null),
      ...kept,
    ];
  }

  private static describe(error: ErrorObject): DomainErrorDetail {
    const base = toField(error.instancePath);
    const params = error.params as Record<string, unknown>;

    switch (error.keyword) {
      case 'required':
        return { field: join(base, String(params.missingProperty)), issue: 'Is required' };
      case 'additionalProperties':
        return {
          field: join(base, String(params.additionalProperty)),
          issue: `Unknown property "${String(params.additionalProperty)}" is not allowed`,
        };
      case 'uniqueItems':
        return {
          field: `${base}[${Math.max(Number(params.i), Number(params.j))}]`,
          issue: `Duplicate item, identical to item ${Math.min(Number(params.i), Number(params.j))}`,
        };
      case 'enum':
        return {
          field: base,
          issue: `Must be one of ${(params.allowedValues as readonly unknown[]).join(', ')}`,
        };
      default:
        return { field: base || 'body', issue: error.message ?? 'Is not valid' };
    }
  }
}
