import { AuthenticatedInput } from '../../../../../shared/application/decorators';
import { IUseCase } from '../../../../../shared/application/ports/use-case';
import { GameProgressOutput } from '../../use-cases/progress-output';

export interface GetProgressInput extends AuthenticatedInput {
  readonly gameId?: string;
}

export interface GetProgressOutput {
  readonly progress: readonly GameProgressOutput[];
}

/** Input port of the GetProgress use case: what controllers and other modules depend on. */
export interface IGetProgressUseCase extends IUseCase<GetProgressInput, GetProgressOutput> {
  execute(input: GetProgressInput): Promise<GetProgressOutput>;
}
