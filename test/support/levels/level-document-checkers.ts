import { LevelDocumentChecker } from '../../../src/modules/levels/application';
import { LevelDocumentObject, LevelValidationError } from '../../../src/modules/levels/domain';

/** Accepts every document: the schema has its own tests (output-port fake). */
export class AcceptingLevelDocumentChecker implements LevelDocumentChecker {
  public check(raw: unknown): LevelDocumentObject {
    return raw as LevelDocumentObject;
  }
}

/** Rejects every document with a violation on `difficulty`. */
export class RejectingLevelDocumentChecker implements LevelDocumentChecker {
  public check(): LevelDocumentObject {
    throw new LevelValidationError('Invalid level definition', [
      { field: 'difficulty', issue: 'Must be an integer between 1 and 5' },
    ]);
  }
}
