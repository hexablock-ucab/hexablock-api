import { Clock } from '../../../../shared/application/ports/clock';
import { IUseCase } from '../../../../shared/application/ports/use-case';
import { DomainErrorDetail } from '../../../../shared/domain/domain-error';
import {
  AccountValidationError,
  EmailTakenError,
  UsernameTakenError,
} from '../../domain/account-errors';
import { Email } from '../../domain/email';
import { PlainPassword } from '../../domain/plain-password';
import { UserAccount } from '../../domain/user-account';
import { Username } from '../../domain/username';
import { IdGenerator } from '../ports/id-generator';
import { PasswordHasher } from '../ports/password-hasher';
import { TokenIssuer } from '../ports/token-issuer';
import { UserRepository } from '../ports/user-repository';
import { AuthOutput, buildAuthOutput } from './auth-output';

export interface RegisterInput {
  readonly email: string;
  readonly username: string;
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

export class RegisterUseCase implements IUseCase<RegisterInput, AuthOutput> {
  constructor(
    private readonly users: UserRepository,
    private readonly passwordHasher: PasswordHasher,
    private readonly tokenIssuer: TokenIssuer,
    private readonly idGenerator: IdGenerator,
    private readonly clock: Clock,
  ) {}

  public async execute(input: RegisterInput): Promise<AuthOutput> {
    const details: DomainErrorDetail[] = [];
    const email = parseValueObject(() => Email.create(input.email), details);
    const username = parseValueObject(() => Username.create(input.username), details);
    const plainPassword = parseValueObject(() => PlainPassword.create(input.password), details);

    if (details.length > 0 || !email || !username || !plainPassword) {
      throw new AccountValidationError('Invalid registration payload', details);
    }

    if (await this.users.existsByEmail(email)) {
      throw new EmailTakenError();
    }

    if (await this.users.existsByUsername(username)) {
      throw new UsernameTakenError();
    }

    const passwordHash = await this.passwordHasher.hash(plainPassword);
    const account = UserAccount.register({
      userId: this.idGenerator.nextUserId(),
      email,
      username,
      passwordHash,
      now: this.clock.now(),
    });

    await this.users.save(account);
    const token = await this.tokenIssuer.issue(account);

    return buildAuthOutput(account, token);
  }
}
