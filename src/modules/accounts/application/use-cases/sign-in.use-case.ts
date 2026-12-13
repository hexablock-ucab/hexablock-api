import { DomainErrorDetail } from '../../../../shared/domain/domain-error';
import { AccountValidationError, InvalidCredentialsError } from '../../domain/account-errors';
import { Email } from '../../domain/email';
import { PlainPassword } from '../../domain/plain-password';
import { PasswordHasher } from '../ports/password-hasher';
import { TokenIssuer } from '../ports/token-issuer';
import { UserRepository } from '../ports/user-repository';
import { ISignInUseCase, SignInInput } from '../ports/input/sign-in.port';
import { AuthOutput, buildAuthOutput } from './auth-output';
import { parseValueObject } from './parse-value-object';

export class SignInUseCase implements ISignInUseCase {
  constructor(
    private readonly users: UserRepository,
    private readonly passwordHasher: PasswordHasher,
    private readonly tokenIssuer: TokenIssuer,
  ) {}

  public async execute(input: SignInInput): Promise<AuthOutput> {
    const details: DomainErrorDetail[] = [];
    const email = parseValueObject(() => Email.create(input.email), details);
    const plainPassword = parseValueObject(() => PlainPassword.create(input.password), details);

    if (details.length > 0 || !email || !plainPassword) {
      throw new AccountValidationError('Request validation failed', details);
    }

    const account = await this.users.findByEmail(email);
    if (!account) {
      await this.passwordHasher.verifyAgainstDecoy(plainPassword);
      throw new InvalidCredentialsError();
    }

    const matches = await this.passwordHasher.verify(plainPassword, account.passwordHash);
    if (!matches) {
      throw new InvalidCredentialsError();
    }

    const token = await this.tokenIssuer.issue(account);

    return buildAuthOutput(account, token);
  }
}
