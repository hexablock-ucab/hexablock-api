import { IUseCase } from '../../../../../shared/application/ports/use-case';
import { AuthOutput } from '../../use-cases/auth-output';

export interface SignInInput {
  readonly email: string;
  readonly password: string;
}

/** Input port of the SignIn use case: what controllers and other modules depend on. */
export interface ISignInUseCase extends IUseCase<SignInInput, AuthOutput> {
  execute(input: SignInInput): Promise<AuthOutput>;
}
