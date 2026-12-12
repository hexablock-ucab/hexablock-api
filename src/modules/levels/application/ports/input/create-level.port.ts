import { AuthenticatedInput } from '../../../../../shared/application/decorators';
import { IUseCase } from '../../../../../shared/application/ports/use-case';
import { LevelDocumentObject } from '../../../domain';

export interface CreateLevelInput extends AuthenticatedInput {
  /** The body as received; the use case checks it against the level schema. */
  readonly document: unknown;
}

/** Input port of the CreateLevel use case: what controllers and other modules depend on. */
export interface ICreateLevelUseCase extends IUseCase<CreateLevelInput, LevelDocumentObject> {
  execute(input: CreateLevelInput): Promise<LevelDocumentObject>;
}
