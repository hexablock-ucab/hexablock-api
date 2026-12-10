import { IUseCase } from '../../../../../shared/application/ports/use-case';
import { GetGlobalLeaderboardOutput } from '../../use-cases/leaderboard-output';

export interface GetGlobalLeaderboardInput {
  readonly gameId: string;
  readonly limit?: number;
  readonly offset?: number;
}

/** Input port of the GetGlobalLeaderboard use case: what controllers and other modules depend on. */
export interface IGetGlobalLeaderboardUseCase extends IUseCase<
  GetGlobalLeaderboardInput,
  GetGlobalLeaderboardOutput
> {
  execute(input: GetGlobalLeaderboardInput): Promise<GetGlobalLeaderboardOutput>;
}
