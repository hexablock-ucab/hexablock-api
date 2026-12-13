import { LevelDocumentObject } from '../../domain';

/**
 * Output port: checks that a level document received from outside follows the format of
 * `level.schema.json` (FR-23). It throws `LevelValidationError` that lists every violation.
 */
export interface LevelDocumentChecker {
  check(raw: unknown): LevelDocumentObject;
}
