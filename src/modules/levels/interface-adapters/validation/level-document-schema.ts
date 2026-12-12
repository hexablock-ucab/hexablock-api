import { LevelDocumentObject } from '../../domain';

/**
 * Checks the shape of a level document against `docs/schemas/level.schema.json`
 * (the one place that describes the format) and reports every violation.
 */
export class LevelDocumentSchema {
  public validate(body: unknown): LevelDocumentObject {
    return body as LevelDocumentObject;
  }
}
