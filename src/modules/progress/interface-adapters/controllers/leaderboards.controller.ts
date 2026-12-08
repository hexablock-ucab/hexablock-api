import { Controller, Get, Inject, Param, Query } from '@nestjs/common';
import { IUseCase } from '../../../../shared/application/ports/use-case';
import { PaginatedResponse } from '../../../../shared/interface-adapters/http/response-envelope.interceptor';
import {
  GetGlobalLeaderboardInput,
  GetGlobalLeaderboardOutput,
  GetLevelLeaderboardInput,
  GetLevelLeaderboardOutput,
  GlobalLeaderboardDataOutput,
  LevelLeaderboardDataOutput,
} from '../../application';
import { parseLeaderboardQuery } from '../dto/leaderboard.dto';
import { GET_GLOBAL_LEADERBOARD_USE_CASE, GET_LEVEL_LEADERBOARD_USE_CASE } from '../tokens';

@Controller('leaderboards')
export class LeaderboardsController {
  constructor(
    @Inject(GET_GLOBAL_LEADERBOARD_USE_CASE)
    private readonly getGlobalLeaderboardUseCase: IUseCase<
      GetGlobalLeaderboardInput,
      GetGlobalLeaderboardOutput
    >,
    @Inject(GET_LEVEL_LEADERBOARD_USE_CASE)
    private readonly getLevelLeaderboardUseCase: IUseCase<
      GetLevelLeaderboardInput,
      GetLevelLeaderboardOutput
    >,
  ) {}

  @Get(':gameId')
  public async getGlobalLeaderboard(
    @Param('gameId') gameId: string,
    @Query() rawQuery: Record<string, unknown>,
  ): Promise<PaginatedResponse<GlobalLeaderboardDataOutput>> {
    const { limit, offset } = parseLeaderboardQuery(rawQuery);
    const result = await this.getGlobalLeaderboardUseCase.execute({
      gameId,
      limit,
      offset,
    });
    return new PaginatedResponse(result.data, result.pagination);
  }

  @Get(':gameId/levels/:levelId')
  public async getLevelLeaderboard(
    @Param('gameId') gameId: string,
    @Param('levelId') levelId: string,
    @Query() rawQuery: Record<string, unknown>,
  ): Promise<PaginatedResponse<LevelLeaderboardDataOutput>> {
    const { limit, offset } = parseLeaderboardQuery(rawQuery);
    const result = await this.getLevelLeaderboardUseCase.execute({
      gameId,
      levelId,
      limit,
      offset,
    });
    return new PaginatedResponse(result.data, result.pagination);
  }
}
