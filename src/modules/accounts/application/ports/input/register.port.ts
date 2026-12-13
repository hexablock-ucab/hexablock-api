import { IUseCase } from '../../../../../shared/application/ports/use-case';
import { AuthOutput } from '../../use-cases/auth-output';

export interface RegisterInput {
  readonly email: string;
  readonly username: string;
  readonly password: string;
}

/** Input port of the Register use case: what controllers and other modules depend on. */
export interface IRegisterUseCase extends IUseCase<RegisterInput, AuthOutput> {
  execute(input: RegisterInput): Promise<AuthOutput>;
}
