import { AuthenticatedInput } from '../../../../../shared/application/decorators';
import { IUseCase } from '../../../../../shared/application/ports/use-case';
import { LevelDocumentObject } from '../../../domain';

export interface CreateLevelInput extends AuthenticatedInput {
  readonly document: LevelDocumentObject;
}

/** Input port of the CreateLevel use case: what controllers and other modules depend on. */
export interface ICreateLevelUseCase extends IUseCase<CreateLevelInput, LevelDocumentObject> {
  execute(input: CreateLevelInput): Promise<LevelDocumentObject>;
}
