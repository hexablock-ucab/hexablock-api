import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  Post,
  Put,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { AuthenticatedActor } from '../../../../shared/application/decorators';
import { IUseCase } from '../../../../shared/application/ports/use-case';
import { JwtAuthGuard } from '../../../accounts';
import {
  CreateLevelInput,
  ListLevelsInput,
  ListLevelsOutput,
  UpdateLevelInput,
} from '../../application';
import { LevelDocumentObject } from '../../domain';
import { CREATE_LEVEL_USE_CASE, LIST_LEVELS_USE_CASE, UPDATE_LEVEL_USE_CASE } from '../tokens';

export interface RequestWithActor {
  readonly user?: AuthenticatedActor | null;
}

@Controller('levels')
export class LevelsController {
  constructor(
    @Inject(LIST_LEVELS_USE_CASE)
    private readonly listLevelsUseCase: IUseCase<ListLevelsInput, ListLevelsOutput>,
    @Inject(CREATE_LEVEL_USE_CASE)
    private readonly createLevelUseCase: IUseCase<CreateLevelInput, LevelDocumentObject>,
    @Inject(UPDATE_LEVEL_USE_CASE)
    private readonly updateLevelUseCase: IUseCase<UpdateLevelInput, LevelDocumentObject>,
  ) {}

  @Get()
  public async listLevels(
    @Query('gameId') gameId?: string,
    @Query('updatedAfter') updatedAfter?: string,
  ): Promise<ListLevelsOutput> {
    return this.listLevelsUseCase.execute({ gameId, updatedAfter });
  }

  @Post()
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.CREATED)
  public async createLevel(
    @Body() body: unknown,
    @Req() request: RequestWithActor,
  ): Promise<LevelDocumentObject> {
    return this.createLevelUseCase.execute({
      actor: request.user ?? null,
      document: body,
    });
  }

  @Put(':levelId')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.OK)
  public async updateLevel(
    @Param('levelId') levelId: string,
    @Body() body: unknown,
    @Req() request: RequestWithActor,
  ): Promise<LevelDocumentObject> {
    return this.updateLevelUseCase.execute({
      actor: request.user ?? null,
      levelId,
      document: body,
    });
  }
}
