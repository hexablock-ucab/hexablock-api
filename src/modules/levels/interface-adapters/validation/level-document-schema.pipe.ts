import { Injectable, PipeTransform } from '@nestjs/common';
import { LevelDocumentObject } from '../../domain';
import { LevelDocumentSchema } from './level-document-schema';

/** Checks the body of `POST /levels` and `PUT /levels/{levelId}` against the level schema. */
@Injectable()
export class LevelDocumentSchemaPipe implements PipeTransform<unknown, LevelDocumentObject> {
  private readonly schema = new LevelDocumentSchema();

  public transform(body: unknown): LevelDocumentObject {
    return this.schema.validate(body);
  }
}
