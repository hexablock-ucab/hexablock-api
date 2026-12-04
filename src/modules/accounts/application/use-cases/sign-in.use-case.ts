import { IUseCase } from '../../../../shared/application/ports/use-case';
import { DomainErrorDetail } from '../../../../shared/domain/domain-error';
import { AccountValidationError, InvalidCredentialsError } from '../../domain/account-errors';
import { Email } from '../../domain/email';
import { PlainPassword } from '../../domain/plain-password';
import { PasswordHasher } from '../ports/password-hasher';
import { TokenIssuer } from '../ports/token-issuer';
import { UserRepository } from '../ports/user-repository';
import { AuthOutput, buildAuthOutput } from './auth-output';

export interface SignInInput {
  readonly email: string;
  readonly password: string;
}

function parseValueObject<T>(factory: () => T, details: DomainErrorDetail[]): T | undefined {
  try {
    return factory();
  } catch (error: unknown) {
    if (error instanceof AccountValidationError) {
      details.push(...error.details);
      return undefined;
    }
    throw error;
  }
}

export class SignInUseCase implements IUseCase<SignInInput, AuthOutput> {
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
