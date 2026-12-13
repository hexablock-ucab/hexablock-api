import { IUseCase } from '../../../../../shared/application/ports/use-case';
import { GetLevelLeaderboardOutput } from '../../use-cases/leaderboard-output';

export interface GetLevelLeaderboardInput {
  readonly gameId: string;
  readonly levelId: string;
  readonly limit?: number;
  readonly offset?: number;
}

/** Input port of the GetLevelLeaderboard use case: what controllers and other modules depend on. */
export interface IGetLevelLeaderboardUseCase extends IUseCase<
  GetLevelLeaderboardInput,
  GetLevelLeaderboardOutput
> {
  execute(input: GetLevelLeaderboardInput): Promise<GetLevelLeaderboardOutput>;
}
