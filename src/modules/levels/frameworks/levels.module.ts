import { Module } from '@nestjs/common';
import { decorateUseCase } from '../../../shared/application/decorators';
import { Clock } from '../../../shared/application/ports/clock';
import { UseCaseLogger } from '../../../shared/application/ports/use-case-logger';
import { PrismaService } from '../../../shared/frameworks/database/prisma.service';
import { SharedModule } from '../../../shared/frameworks/shared.module';
import {
  isTransientDatabaseError,
  translateDatabaseError,
} from '../../../shared/interface-adapters/database/prisma-error-policy';
import { CLOCK, USE_CASE_LOGGER } from '../../../shared/interface-adapters/tokens';
import { AccountsModule } from '../../accounts/frameworks';
import {
  CreateLevelUseCase,
  FindGameUseCase,
  FindGamesOfLevelsUseCase,
  FindLevelIdsOfGameUseCase,
  GameCatalogReader,
  LevelDocumentChecker,
  LevelRepository,
  ListLevelsUseCase,
  UpdateLevelUseCase,
  IListLevelsUseCase,
  ICreateLevelUseCase,
  IUpdateLevelUseCase,
  IFindGameUseCase,
  IFindGamesOfLevelsUseCase,
  IFindLevelIdsOfGameUseCase,
} from '../application';
import { HexaFitLevelValidator, HexaSortLevelValidator, LevelValidatorRegistry } from '../domain';
import { LevelsController } from '../interface-adapters/controllers/levels.controller';
import { LevelDocumentSchema } from '../interface-adapters/validation/level-document-schema';
import { PrismaGameCatalogReader } from '../interface-adapters/repositories/prisma-game-catalog-reader';
import { PrismaLevelRepository } from '../interface-adapters/repositories/prisma-level-repository';
import {
  CREATE_LEVEL_USE_CASE,
  FIND_GAME_USE_CASE,
  FIND_GAMES_OF_LEVELS_USE_CASE,
  FIND_LEVEL_IDS_OF_GAME_USE_CASE,
  GAME_CATALOG_READER,
  LEVEL_DOCUMENT_CHECKER,
  LEVEL_REPOSITORY,
  LEVEL_VALIDATOR_REGISTRY,
  LIST_LEVELS_USE_CASE,
  UPDATE_LEVEL_USE_CASE,
} from '../interface-adapters/tokens';

@Module({
  imports: [SharedModule, AccountsModule],
  controllers: [LevelsController],
  providers: [
    {
      provide: GAME_CATALOG_READER,
      useFactory: (prisma: PrismaService) => new PrismaGameCatalogReader(prisma),
      inject: [PrismaService],
    },
    {
      provide: LEVEL_REPOSITORY,
      useFactory: (prisma: PrismaService) => new PrismaLevelRepository(prisma),
      inject: [PrismaService],
    },
    {
      provide: LEVEL_VALIDATOR_REGISTRY,
      useFactory: () =>
        new LevelValidatorRegistry([new HexaFitLevelValidator(), new HexaSortLevelValidator()]),
    },
    {
      provide: LEVEL_DOCUMENT_CHECKER,
      useFactory: (): LevelDocumentChecker => new LevelDocumentSchema(),
    },
    {
      provide: LIST_LEVELS_USE_CASE,
      useFactory: (
        gameCatalogReader: GameCatalogReader,
        levelRepository: LevelRepository,
        clock: Clock,
        logger: UseCaseLogger,
      ): IListLevelsUseCase =>
        decorateUseCase(new ListLevelsUseCase(gameCatalogReader, levelRepository, clock), {
          useCaseName: 'ListLevelsUseCase',
          logger,
          clock,
          resilience: {
            maxAttempts: 2,
            isRetryable: isTransientDatabaseError,
            translateError: translateDatabaseError,
          },
          extractMetadata: (input) => ({
            gameId: input.gameId,
            updatedAfter: input.updatedAfter,
          }),
        }),
      inject: [GAME_CATALOG_READER, LEVEL_REPOSITORY, CLOCK, USE_CASE_LOGGER],
    },
    {
      provide: CREATE_LEVEL_USE_CASE,
      useFactory: (
        gameCatalogReader: GameCatalogReader,
        levelRepository: LevelRepository,
        validatorRegistry: LevelValidatorRegistry,
        documentChecker: LevelDocumentChecker,
        clock: Clock,
        logger: UseCaseLogger,
      ): ICreateLevelUseCase =>
        decorateUseCase(
          new CreateLevelUseCase(
            gameCatalogReader,
            levelRepository,
            validatorRegistry,
            documentChecker,
            clock,
          ),
          {
            useCaseName: 'CreateLevelUseCase',
            logger,
            clock,
            authorization: { allowedRoles: ['ADMIN'] },
            resilience: {
              maxAttempts: 1,
              translateError: translateDatabaseError,
            },
            extractMetadata: (input) => ({
              // Logging runs before authorization, so the actor may still be missing.
              actorId: input.actor?.userId,
              actorRole: input.actor?.role,
            }),
          },
        ),
      inject: [
        GAME_CATALOG_READER,
        LEVEL_REPOSITORY,
        LEVEL_VALIDATOR_REGISTRY,
        LEVEL_DOCUMENT_CHECKER,
        CLOCK,
        USE_CASE_LOGGER,
      ],
    },
    {
      provide: UPDATE_LEVEL_USE_CASE,
      useFactory: (
        levelRepository: LevelRepository,
        validatorRegistry: LevelValidatorRegistry,
        documentChecker: LevelDocumentChecker,
        clock: Clock,
        logger: UseCaseLogger,
      ): IUpdateLevelUseCase =>
        decorateUseCase(
          new UpdateLevelUseCase(levelRepository, validatorRegistry, documentChecker, clock),
          {
            useCaseName: 'UpdateLevelUseCase',
            logger,
            clock,
            authorization: { allowedRoles: ['ADMIN'] },
            resilience: {
              maxAttempts: 1,
              translateError: translateDatabaseError,
            },
            extractMetadata: (input) => ({
              levelId: input.levelId,
              // Logging runs before authorization, so the actor may still be missing.
              actorId: input.actor?.userId,
              actorRole: input.actor?.role,
            }),
          },
        ),
      inject: [
        LEVEL_REPOSITORY,
        LEVEL_VALIDATOR_REGISTRY,
        LEVEL_DOCUMENT_CHECKER,
        CLOCK,
        USE_CASE_LOGGER,
      ],
    },
    {
      provide: FIND_GAME_USE_CASE,
      useFactory: (
        gameCatalogReader: GameCatalogReader,
        clock: Clock,
        logger: UseCaseLogger,
      ): IFindGameUseCase =>
        decorateUseCase(new FindGameUseCase(gameCatalogReader), {
          useCaseName: 'FindGameUseCase',
          logger,
          clock,
          resilience: {
            maxAttempts: 2,
            isRetryable: isTransientDatabaseError,
            translateError: translateDatabaseError,
          },
          extractMetadata: (input) => ({
            gameId: input.gameId.value,
          }),
        }),
      inject: [GAME_CATALOG_READER, CLOCK, USE_CASE_LOGGER],
    },
    {
      provide: FIND_LEVEL_IDS_OF_GAME_USE_CASE,
      useFactory: (
        gameCatalogReader: GameCatalogReader,
        levelRepository: LevelRepository,
        clock: Clock,
        logger: UseCaseLogger,
      ): IFindLevelIdsOfGameUseCase =>
        decorateUseCase(new FindLevelIdsOfGameUseCase(gameCatalogReader, levelRepository), {
          useCaseName: 'FindLevelIdsOfGameUseCase',
          logger,
          clock,
          resilience: {
            maxAttempts: 2,
            isRetryable: isTransientDatabaseError,
            translateError: translateDatabaseError,
          },
          extractMetadata: (input) => ({
            gameId: input.gameId.value,
          }),
        }),
      inject: [GAME_CATALOG_READER, LEVEL_REPOSITORY, CLOCK, USE_CASE_LOGGER],
    },
    {
      provide: FIND_GAMES_OF_LEVELS_USE_CASE,
      useFactory: (
        levelRepository: LevelRepository,
        clock: Clock,
        logger: UseCaseLogger,
      ): IFindGamesOfLevelsUseCase =>
        decorateUseCase(new FindGamesOfLevelsUseCase(levelRepository), {
          useCaseName: 'FindGamesOfLevelsUseCase',
          logger,
          clock,
          resilience: {
            maxAttempts: 2,
            isRetryable: isTransientDatabaseError,
            translateError: translateDatabaseError,
          },
        }),
      inject: [LEVEL_REPOSITORY, CLOCK, USE_CASE_LOGGER],
    },
  ],
  exports: [
    LIST_LEVELS_USE_CASE,
    CREATE_LEVEL_USE_CASE,
    UPDATE_LEVEL_USE_CASE,
    FIND_GAME_USE_CASE,
    FIND_LEVEL_IDS_OF_GAME_USE_CASE,
    FIND_GAMES_OF_LEVELS_USE_CASE,
  ],
})
export class LevelsModule {}
