import { AuthenticatedInput } from '../../../../../shared/application/decorators';
import { IUseCase } from '../../../../../shared/application/ports/use-case';
import { GameProgressOutput } from '../../use-cases/progress-output';

export interface SyncLevelItemInput {
  readonly levelId: string;
  readonly stats: Readonly<Record<string, number>>;
  readonly achievedAt: string;
}

/**
 * What a sync carries, one of three shapes of the contract (SyncProgressRequest):
 * nothing (read only), an endless result, or completed levels.
 */
export type SyncProgressBody =
  | {
      readonly gameId: string;
      readonly stats?: never;
      readonly achievedAt?: never;
      readonly levels?: never;
    }
  | {
      readonly gameId: string;
      readonly stats: Readonly<Record<string, number>>;
      readonly achievedAt: string;
      readonly levels?: never;
    }
  | {
      readonly gameId: string;
      readonly stats?: never;
      readonly achievedAt?: never;
      readonly levels: readonly SyncLevelItemInput[];
    };

export type SyncProgressInput = AuthenticatedInput & SyncProgressBody;

/** Input port of the SyncProgress use case: what controllers and other modules depend on. */
export interface ISyncProgressUseCase extends IUseCase<SyncProgressInput, GameProgressOutput> {
  execute(input: SyncProgressInput): Promise<GameProgressOutput>;
}
