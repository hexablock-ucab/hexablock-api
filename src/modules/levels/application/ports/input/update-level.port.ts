import { AuthenticatedInput } from '../../../../../shared/application/decorators';
import { IUseCase } from '../../../../../shared/application/ports/use-case';
import { LevelDocumentObject } from '../../../domain';

export interface UpdateLevelInput extends AuthenticatedInput {
  readonly levelId: string;
  /** The body as received; the use case checks it against the level schema. */
  readonly document: unknown;
}

/** Input port of the UpdateLevel use case: what controllers and other modules depend on. */
export interface IUpdateLevelUseCase extends IUseCase<UpdateLevelInput, LevelDocumentObject> {
  execute(input: UpdateLevelInput): Promise<LevelDocumentObject>;
}
