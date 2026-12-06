import { Module } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { decorateUseCase } from '../../../shared/application/decorators';
import { Clock } from '../../../shared/application/ports/clock';
import { ServiceUnavailableError } from '../../../shared/application/ports/database-health-check';
import { IUseCase } from '../../../shared/application/ports/use-case';
import { UseCaseLogger } from '../../../shared/application/ports/use-case-logger';
import { DomainError, LevelId } from '../../../shared/domain';
import { PrismaService } from '../../../shared/frameworks/database/prisma.service';
import { SharedModule } from '../../../shared/frameworks/shared.module';
import { CLOCK, USE_CASE_LOGGER } from '../../../shared/interface-adapters/tokens';
import { AccountsModule } from '../../accounts';
import {
  FIND_GAME_USE_CASE,
  FIND_LEVEL_IDS_OF_GAME_USE_CASE,
  FindGameInput,
  FindGameOutput,
  FindLevelIdsOfGameInput,
  LIST_LEVELS_USE_CASE,
  LevelsModule,
  ListLevelsInput,
  ListLevelsOutput,
} from '../../levels';
import {
  GameCatalog,
  GetProgressUseCase,
  LevelCatalog,
  ProgressRepository,
  SyncProgressUseCase,
} from '../application';
import { LevelsGameCatalogAdapter } from '../interface-adapters/adapters/levels-game-catalog.adapter';
import { LevelsLevelCatalogAdapter } from '../interface-adapters/adapters/levels-level-catalog.adapter';
import { ProgressController } from '../interface-adapters/controllers/progress.controller';
import { PrismaProgressRepository } from '../interface-adapters/repositories/prisma-progress.repository';
import {
  GAME_CATALOG,
  GET_PROGRESS_USE_CASE,
  LEVEL_CATALOG,
  PROGRESS_REPOSITORY,
  SYNC_PROGRESS_USE_CASE,
} from '../interface-adapters/tokens';

const TRANSIENT_PRISMA_CODES = new Set(['P1001', 'P1002', 'P1008', 'P1017', 'P2034']);

function isTransientDatabaseError(error: unknown): boolean {
  if (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    TRANSIENT_PRISMA_CODES.has(error.code)
  ) {
    return true;
  }
  return error instanceof Prisma.PrismaClientInitializationError;
}

function translateDatabaseError(error: unknown): DomainError | null {
  if (isTransientDatabaseError(error)) {
    return new ServiceUnavailableError();
  }
  return null;
}

@Module({
  imports: [SharedModule, AccountsModule, LevelsModule],
  controllers: [ProgressController],
  providers: [
    {
      provide: GAME_CATALOG,
      useFactory: (findGameUseCase: IUseCase<FindGameInput, FindGameOutput>) =>
        new LevelsGameCatalogAdapter(findGameUseCase),
      inject: [FIND_GAME_USE_CASE],
    },
    {
      provide: LEVEL_CATALOG,
      useFactory: (
        findLevelIdsOfGameUseCase: IUseCase<FindLevelIdsOfGameInput, readonly LevelId[]>,
        listLevelsUseCase: IUseCase<ListLevelsInput, ListLevelsOutput>,
      ) => new LevelsLevelCatalogAdapter(findLevelIdsOfGameUseCase, listLevelsUseCase),
      inject: [FIND_LEVEL_IDS_OF_GAME_USE_CASE, LIST_LEVELS_USE_CASE],
    },
    {
      provide: PROGRESS_REPOSITORY,
      useFactory: (prisma: PrismaService) => new PrismaProgressRepository(prisma),
      inject: [PrismaService],
    },
    {
      provide: GET_PROGRESS_USE_CASE,
      useFactory: (
        gameCatalog: GameCatalog,
        levelCatalog: LevelCatalog,
        progressRepository: ProgressRepository,
        clock: Clock,
        logger: UseCaseLogger,
      ) =>
        decorateUseCase(new GetProgressUseCase(gameCatalog, levelCatalog, progressRepository), {
          useCaseName: 'GetProgressUseCase',
          logger,
          clock,
          authorization: { allowedRoles: ['PLAYER', 'ADMIN'] },
          resilience: {
            maxAttempts: 2,
            isRetryable: isTransientDatabaseError,
            translateError: translateDatabaseError,
          },
          extractMetadata: (input) => ({
            actorId: input.actor?.userId,
            actorRole: input.actor?.role,
            gameId: input.gameId,
          }),
        }),
      inject: [GAME_CATALOG, LEVEL_CATALOG, PROGRESS_REPOSITORY, CLOCK, USE_CASE_LOGGER],
    },
    {
      provide: SYNC_PROGRESS_USE_CASE,
      useFactory: (
        gameCatalog: GameCatalog,
        levelCatalog: LevelCatalog,
        progressRepository: ProgressRepository,
        clock: Clock,
        logger: UseCaseLogger,
      ) =>
        decorateUseCase(
          new SyncProgressUseCase(gameCatalog, levelCatalog, progressRepository, clock),
          {
            useCaseName: 'SyncProgressUseCase',
            logger,
            clock,
            authorization: { allowedRoles: ['PLAYER', 'ADMIN'] },
            resilience: {
              maxAttempts: 2,
              isRetryable: isTransientDatabaseError,
              translateError: translateDatabaseError,
            },
            extractMetadata: (input) => ({
              actorId: input.actor?.userId,
              actorRole: input.actor?.role,
              gameId: input.gameId,
            }),
          },
        ),
      inject: [GAME_CATALOG, LEVEL_CATALOG, PROGRESS_REPOSITORY, CLOCK, USE_CASE_LOGGER],
    },
  ],
  exports: [GET_PROGRESS_USE_CASE, SYNC_PROGRESS_USE_CASE],
})
export class ProgressModule {}
