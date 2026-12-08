import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Put,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { IUseCase } from '../../../../shared/application/ports/use-case';
import { AuthenticatedRequest, JwtAuthGuard } from '../../../accounts';
import {
  GameProgressOutput,
  GetProgressInput,
  GetProgressOutput,
  SyncProgressInput,
} from '../../application';
import { parseGetProgressQuery, parseSyncProgressRequest } from '../dto/progress.dto';
import { GET_PROGRESS_USE_CASE, SYNC_PROGRESS_USE_CASE } from '../tokens';

@Controller('progress')
@UseGuards(JwtAuthGuard)
export class ProgressController {
  constructor(
    @Inject(GET_PROGRESS_USE_CASE)
    private readonly getProgressUseCase: IUseCase<GetProgressInput, GetProgressOutput>,
    @Inject(SYNC_PROGRESS_USE_CASE)
    private readonly syncProgressUseCase: IUseCase<SyncProgressInput, GameProgressOutput>,
  ) {}

  @Get()
  public async getProgress(
    @Query() rawQuery: Record<string, unknown>,
    @Req() request: AuthenticatedRequest,
  ): Promise<GetProgressOutput> {
    const { gameId } = parseGetProgressQuery(rawQuery);
    return this.getProgressUseCase.execute({
      actor: request.user ?? null,
      gameId,
    });
  }

  @Put('sync')
  @HttpCode(HttpStatus.OK)
  public async syncProgress(
    @Body() body: unknown,
    @Req() request: AuthenticatedRequest,
  ): Promise<GameProgressOutput> {
    const parsed = parseSyncProgressRequest(body);
    return this.syncProgressUseCase.execute({
      actor: request.user ?? null,
      ...parsed,
    });
  }
}
