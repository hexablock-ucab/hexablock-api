import { IUseCase } from '../ports/use-case';
import { ForbiddenError, UnauthorizedError } from './use-case-errors';

export type ActorRole = 'PLAYER' | 'ADMIN';

export interface AuthenticatedActor<TRole extends string = ActorRole> {
  readonly userId: string;
  readonly role: TRole;
}

/**
 * Input of a use case behind the authorization aspect. The aspect is the only
 * place that rejects a call without an actor, so the use case can rely on it.
 */
export interface AuthenticatedInput<TRole extends string = ActorRole> {
  readonly actor: AuthenticatedActor<TRole>;
}

export type ActorExtractor<TInput, TRole extends string = ActorRole> = (
  input: TInput,
) => AuthenticatedActor<TRole> | null | undefined;

export interface AuthorizingUseCaseOptions<TInput, TRole extends string = ActorRole> {
  readonly allowedRoles: readonly TRole[];
  readonly extractActor?: ActorExtractor<TInput, TRole>;
}

function defaultExtractActor<TInput, TRole extends string>(
  input: TInput,
): AuthenticatedActor<TRole> | null | undefined {
  if (typeof input !== 'object' || input === null || !('actor' in input)) {
    return undefined;
  }

  const candidate = (input as { readonly actor?: unknown }).actor;
  if (candidate === null || candidate === undefined || typeof candidate !== 'object') {
    return undefined;
  }

  if (
    'userId' in candidate &&
    'role' in candidate &&
    typeof candidate.userId === 'string' &&
    typeof candidate.role === 'string'
  ) {
    return {
      userId: candidate.userId,
      role: candidate.role as TRole,
    };
  }

  return undefined;
}

export class AuthorizingUseCaseDecorator<
  TInput,
  TOutput,
  TRole extends string = ActorRole,
> implements IUseCase<TInput, TOutput> {
  private readonly allowedRoles: ReadonlySet<TRole>;
  private readonly extractActor: ActorExtractor<TInput, TRole>;

  constructor(
    private readonly inner: IUseCase<TInput, TOutput>,
    options: AuthorizingUseCaseOptions<TInput, TRole>,
  ) {
    this.allowedRoles = new Set(options.allowedRoles);
    this.extractActor = options.extractActor ?? defaultExtractActor;
  }

  public async execute(input: TInput): Promise<TOutput> {
    const actor = this.extractActor(input);
    if (!actor || actor.userId.trim().length === 0 || actor.role.trim().length === 0) {
      throw new UnauthorizedError();
    }

    if (!this.allowedRoles.has(actor.role)) {
      throw new ForbiddenError();
    }

    return this.inner.execute(input);
  }
}
