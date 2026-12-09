import {
  ActorExtractor,
  ActorRole,
  AuthenticatedActor,
  AuthenticatedInput,
  AuthorizingUseCaseDecorator,
  ForbiddenError,
  UnauthorizedError,
} from '../../src/shared/application/decorators';
import { IUseCase } from '../../src/shared/application/ports/use-case';
import { DomainError } from '../../src/shared/domain/domain-error';

export interface SampleAuthorizedCommand {
  readonly actor?: AuthenticatedActor | null;
  readonly resourceId: string;
}

export interface AuthenticatedCommand extends AuthenticatedInput {
  readonly resourceId: string;
}

export interface CustomActorCommand {
  readonly caller?: AuthenticatedActor | null;
  readonly resourceId: string;
}

class StubUseCase<TInput> implements IUseCase<TInput, string> {
  public executions = 0;

  constructor(private readonly result: string) {}

  public async execute(): Promise<string> {
    this.executions += 1;
    return Promise.resolve(this.result);
  }
}

export class AuthorizingUseCaseTestApi<TInput = SampleAuthorizedCommand> {
  private allowedRoles: readonly ActorRole[] = ['ADMIN'];
  private extractActor: ActorExtractor<TInput> | undefined;
  private stub = new StubUseCase<TInput>('ok-result');
  private output: string | undefined;
  private caughtError: unknown;

  public static create<T = SampleAuthorizedCommand>(): AuthorizingUseCaseTestApi<T> {
    return new AuthorizingUseCaseTestApi<T>();
  }

  public givenAllowedRoles(roles: readonly ActorRole[]): this {
    this.allowedRoles = roles;
    return this;
  }

  public givenCustomActorExtractor(extractor: ActorExtractor<TInput>): this {
    this.extractActor = extractor;
    return this;
  }

  public givenInnerReturns(value: string): this {
    this.stub = new StubUseCase<TInput>(value);
    return this;
  }

  public async whenExecutedWith(input: TInput): Promise<void> {
    const decorator = new AuthorizingUseCaseDecorator<TInput, string>(this.stub, {
      allowedRoles: this.allowedRoles,
      ...(this.extractActor ? { extractActor: this.extractActor } : {}),
    });

    try {
      this.output = await decorator.execute(input);
    } catch (error: unknown) {
      this.caughtError = error;
    }
  }

  // A caller that ignores the type, as a route without the guard would, sends no actor at all.
  public async whenExecutedWithoutActor(input: Omit<TInput, 'actor'>): Promise<void> {
    await this.whenExecutedWith(input as TInput);
  }

  public thenOutputIs(expected: string): void {
    expect(this.caughtError).toBeUndefined();
    expect(this.output).toBe(expected);
    expect(this.stub.executions).toBe(1);
  }

  public thenRejectedWithUnauthorized(): void {
    expect(this.output).toBeUndefined();
    expect(this.caughtError).toBeInstanceOf(DomainError);
    expect(this.caughtError).toBeInstanceOf(UnauthorizedError);
    expect((this.caughtError as DomainError).code()).toBe('UNAUTHORIZED');
    expect(this.stub.executions).toBe(0);
  }

  public thenRejectedWithForbidden(): void {
    expect(this.output).toBeUndefined();
    expect(this.caughtError).toBeInstanceOf(DomainError);
    expect(this.caughtError).toBeInstanceOf(ForbiddenError);
    expect((this.caughtError as DomainError).code()).toBe('FORBIDDEN');
    expect(this.stub.executions).toBe(0);
  }
}
