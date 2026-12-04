import { Clock } from '../ports/clock';
import { IUseCase } from '../ports/use-case';
import { UseCaseLogger } from '../ports/use-case-logger';
import {
  ActorRole,
  AuthorizingUseCaseDecorator,
  AuthorizingUseCaseOptions,
} from './authorizing-use-case.decorator';
import { LoggingUseCaseDecorator, MetadataExtractor } from './logging-use-case.decorator';
import { ResilientUseCaseDecorator, ResilientUseCaseOptions } from './resilient-use-case.decorator';

export interface DecorateUseCaseOptions<TInput, TRole extends string = ActorRole> {
  readonly useCaseName: string;
  readonly logger: UseCaseLogger;
  readonly clock: Clock;
  readonly authorization?: AuthorizingUseCaseOptions<TInput, TRole>;
  readonly resilience?: ResilientUseCaseOptions;
  readonly extractMetadata?: MetadataExtractor<TInput>;
}

/**
 * Wraps a use case in a fixed aspect order:
 * Logging -> Exception translation & retry -> Authorization -> UseCase.
 */
export function decorateUseCase<TInput, TOutput, TRole extends string = ActorRole>(
  useCase: IUseCase<TInput, TOutput>,
  options: DecorateUseCaseOptions<TInput, TRole>,
): IUseCase<TInput, TOutput> {
  let decorated: IUseCase<TInput, TOutput> = useCase;

  if (options.authorization) {
    decorated = new AuthorizingUseCaseDecorator(decorated, options.authorization);
  }

  decorated = new ResilientUseCaseDecorator(decorated, options.resilience);

  return new LoggingUseCaseDecorator(decorated, {
    useCaseName: options.useCaseName,
    logger: options.logger,
    clock: options.clock,
    extractMetadata: options.extractMetadata,
  });
}
