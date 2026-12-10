import { AuthenticatedInput } from '../../../../../shared/application/decorators';
import { IUseCase } from '../../../../../shared/application/ports/use-case';
import { GameProgressOutput } from '../../use-cases/progress-output';

export interface SyncLevelItemInput {
  readonly levelId: string;
  readonly stats: Readonly<Record<string, number>>;
  readonly achievedAt: string;
}

export interface SyncProgressInput extends AuthenticatedInput {
  readonly gameId: string;
  readonly hasStatsField: boolean;
  readonly hasAchievedAtField: boolean;
  readonly hasLevelsField?: boolean;
  readonly stats?: Readonly<Record<string, number>>;
  readonly achievedAt?: string;
  readonly levels?: readonly SyncLevelItemInput[];
}

/** Input port of the SyncProgress use case: what controllers and other modules depend on. */
export interface ISyncProgressUseCase extends IUseCase<SyncProgressInput, GameProgressOutput> {
  execute(input: SyncProgressInput): Promise<GameProgressOutput>;
}
