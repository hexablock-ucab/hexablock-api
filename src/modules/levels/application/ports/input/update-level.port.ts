import { AuthenticatedInput } from '../../../../../shared/application/decorators';
import { IUseCase } from '../../../../../shared/application/ports/use-case';
import { LevelDocumentObject } from '../../../domain';

export interface UpdateLevelInput extends AuthenticatedInput {
  readonly levelId: string;
  readonly document: LevelDocumentObject;
}

/** Input port of the UpdateLevel use case: what controllers and other modules depend on. */
export interface IUpdateLevelUseCase extends IUseCase<UpdateLevelInput, LevelDocumentObject> {
  execute(input: UpdateLevelInput): Promise<LevelDocumentObject>;
}
