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
import { AuthenticatedRequest, JwtAuthGuard } from '../../../accounts';
import {
  ICreateLevelUseCase,
  IListLevelsUseCase,
  ListLevelsOutput,
  IUpdateLevelUseCase,
} from '../../application';
import { LevelDocumentObject } from '../../domain';
import { LevelDocumentSchemaPipe } from '../validation/level-document-schema.pipe';
import { CREATE_LEVEL_USE_CASE, LIST_LEVELS_USE_CASE, UPDATE_LEVEL_USE_CASE } from '../tokens';

@Controller('levels')
export class LevelsController {
  constructor(
    @Inject(LIST_LEVELS_USE_CASE)
    private readonly listLevelsUseCase: IListLevelsUseCase,
    @Inject(CREATE_LEVEL_USE_CASE)
    private readonly createLevelUseCase: ICreateLevelUseCase,
    @Inject(UPDATE_LEVEL_USE_CASE)
    private readonly updateLevelUseCase: IUpdateLevelUseCase,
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
    @Body(LevelDocumentSchemaPipe) body: LevelDocumentObject,
    @Req() request: AuthenticatedRequest,
  ): Promise<LevelDocumentObject> {
    return this.createLevelUseCase.execute({
      actor: request.user,
      document: body,
    });
  }

  @Put(':levelId')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.OK)
  public async updateLevel(
    @Param('levelId') levelId: string,
    @Body(LevelDocumentSchemaPipe) body: LevelDocumentObject,
    @Req() request: AuthenticatedRequest,
  ): Promise<LevelDocumentObject> {
    return this.updateLevelUseCase.execute({
      actor: request.user,
      levelId,
      document: body,
    });
  }
}
