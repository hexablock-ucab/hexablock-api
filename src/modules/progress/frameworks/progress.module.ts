import { Module } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { decorateUseCase } from '../../../shared/application/decorators';
import { Clock } from '../../../shared/application/ports/clock';
import { ServiceUnavailableError } from '../../../shared/application/ports/database-health-check';
import { UseCaseLogger } from '../../../shared/application/ports/use-case-logger';
import { DomainError } from '../../../shared/domain';
import { PrismaService } from '../../../shared/frameworks/database/prisma.service';
import { SharedModule } from '../../../shared/frameworks/shared.module';
import { CLOCK, USE_CASE_LOGGER } from '../../../shared/interface-adapters/tokens';
import { IFindUsernamesUseCase } from '../../accounts';
import { AccountsModule, FIND_USERNAMES_USE_CASE } from '../../accounts/frameworks';
import {
  IFindGameUseCase,
  IFindGamesOfLevelsUseCase,
  IFindLevelIdsOfGameUseCase,
} from '../../levels';
import {
  FIND_GAME_USE_CASE,
  FIND_GAMES_OF_LEVELS_USE_CASE,
  FIND_LEVEL_IDS_OF_GAME_USE_CASE,
  LevelsModule,
} from '../../levels/frameworks';
import {
  GameCatalog,
  GetGlobalLeaderboardUseCase,
  GetLevelLeaderboardUseCase,
  GetProgressUseCase,
  LeaderboardQuery,
  LevelCatalog,
  ProgressRepository,
  SyncProgressUseCase,
  UsernameDirectory,
  IGetProgressUseCase,
  ISyncProgressUseCase,
  IGetGlobalLeaderboardUseCase,
  IGetLevelLeaderboardUseCase,
} from '../application';
import { AccountsUsernameDirectoryAdapter } from '../interface-adapters/adapters/accounts-username-directory.adapter';
import { LevelsGameCatalogAdapter } from '../interface-adapters/adapters/levels-game-catalog.adapter';
import { LevelsLevelCatalogAdapter } from '../interface-adapters/adapters/levels-level-catalog.adapter';
import { LeaderboardsController } from '../interface-adapters/controllers/leaderboards.controller';
import { ProgressController } from '../interface-adapters/controllers/progress.controller';
import { PrismaLeaderboardQuery } from '../interface-adapters/repositories/prisma-leaderboard.query';
import { PrismaProgressRepository } from '../interface-adapters/repositories/prisma-progress.repository';
import {
  GAME_CATALOG,
  GET_GLOBAL_LEADERBOARD_USE_CASE,
  GET_LEVEL_LEADERBOARD_USE_CASE,
  GET_PROGRESS_USE_CASE,
  LEADERBOARD_QUERY,
  LEVEL_CATALOG,
  PROGRESS_REPOSITORY,
  SYNC_PROGRESS_USE_CASE,
  USERNAME_DIRECTORY,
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
  controllers: [ProgressController, LeaderboardsController],
  providers: [
    {
      provide: GAME_CATALOG,
      useFactory: (findGameUseCase: IFindGameUseCase) =>
        new LevelsGameCatalogAdapter(findGameUseCase),
      inject: [FIND_GAME_USE_CASE],
    },
    {
      provide: LEVEL_CATALOG,
      useFactory: (
        findLevelIdsOfGameUseCase: IFindLevelIdsOfGameUseCase,
        findGamesOfLevelsUseCase: IFindGamesOfLevelsUseCase,
      ) => new LevelsLevelCatalogAdapter(findLevelIdsOfGameUseCase, findGamesOfLevelsUseCase),
      inject: [FIND_LEVEL_IDS_OF_GAME_USE_CASE, FIND_GAMES_OF_LEVELS_USE_CASE],
    },
    {
      provide: USERNAME_DIRECTORY,
      useFactory: (findUsernamesUseCase: IFindUsernamesUseCase) =>
        new AccountsUsernameDirectoryAdapter(findUsernamesUseCase),
      inject: [FIND_USERNAMES_USE_CASE],
    },
    {
      provide: PROGRESS_REPOSITORY,
      useFactory: (prisma: PrismaService) => new PrismaProgressRepository(prisma),
      inject: [PrismaService],
    },
    {
      provide: LEADERBOARD_QUERY,
      useFactory: (prisma: PrismaService) => new PrismaLeaderboardQuery(prisma),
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
      ): IGetProgressUseCase =>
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
            // Logging runs before authorization, so the actor may still be missing.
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
      ): ISyncProgressUseCase =>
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
              // Logging runs before authorization, so the actor may still be missing.
              actorId: input.actor?.userId,
              actorRole: input.actor?.role,
              gameId: input.gameId,
            }),
          },
        ),
      inject: [GAME_CATALOG, LEVEL_CATALOG, PROGRESS_REPOSITORY, CLOCK, USE_CASE_LOGGER],
    },
    {
      provide: GET_GLOBAL_LEADERBOARD_USE_CASE,
      useFactory: (
        gameCatalog: GameCatalog,
        levelCatalog: LevelCatalog,
        leaderboardQuery: LeaderboardQuery,
        usernameDirectory: UsernameDirectory,
        clock: Clock,
        logger: UseCaseLogger,
      ): IGetGlobalLeaderboardUseCase =>
        decorateUseCase(
          new GetGlobalLeaderboardUseCase(
            gameCatalog,
            levelCatalog,
            leaderboardQuery,
            usernameDirectory,
          ),
          {
            useCaseName: 'GetGlobalLeaderboardUseCase',
            logger,
            clock,
            resilience: {
              maxAttempts: 2,
              isRetryable: isTransientDatabaseError,
              translateError: translateDatabaseError,
            },
            extractMetadata: (input) => ({
              gameId: input.gameId,
              limit: input.limit,
              offset: input.offset,
            }),
          },
        ),
      inject: [
        GAME_CATALOG,
        LEVEL_CATALOG,
        LEADERBOARD_QUERY,
        USERNAME_DIRECTORY,
        CLOCK,
        USE_CASE_LOGGER,
      ],
    },
    {
      provide: GET_LEVEL_LEADERBOARD_USE_CASE,
      useFactory: (
        gameCatalog: GameCatalog,
        levelCatalog: LevelCatalog,
        leaderboardQuery: LeaderboardQuery,
        usernameDirectory: UsernameDirectory,
        clock: Clock,
        logger: UseCaseLogger,
      ): IGetLevelLeaderboardUseCase =>
        decorateUseCase(
          new GetLevelLeaderboardUseCase(
            gameCatalog,
            levelCatalog,
            leaderboardQuery,
            usernameDirectory,
          ),
          {
            useCaseName: 'GetLevelLeaderboardUseCase',
            logger,
            clock,
            resilience: {
              maxAttempts: 2,
              isRetryable: isTransientDatabaseError,
              translateError: translateDatabaseError,
            },
            extractMetadata: (input) => ({
              gameId: input.gameId,
              levelId: input.levelId,
              limit: input.limit,
              offset: input.offset,
            }),
          },
        ),
      inject: [
        GAME_CATALOG,
        LEVEL_CATALOG,
        LEADERBOARD_QUERY,
        USERNAME_DIRECTORY,
        CLOCK,
        USE_CASE_LOGGER,
      ],
    },
  ],
  exports: [
    GET_PROGRESS_USE_CASE,
    SYNC_PROGRESS_USE_CASE,
    GET_GLOBAL_LEADERBOARD_USE_CASE,
    GET_LEVEL_LEADERBOARD_USE_CASE,
  ],
})
export class ProgressModule {}
