import { Module } from '@nestjs/common';
import { ThrottlerModule } from '@nestjs/throttler';
import { decorateUseCase } from '../../../shared/application/decorators/decorate-use-case';
import { Clock } from '../../../shared/application/ports/clock';
import { UseCaseLogger } from '../../../shared/application/ports/use-case-logger';
import { PrismaService } from '../../../shared/frameworks/database/prisma.service';
import { SharedModule } from '../../../shared/frameworks/shared.module';
import { CLOCK, USE_CASE_LOGGER } from '../../../shared/interface-adapters/tokens';
import { IdGenerator } from '../application/ports/id-generator';
import { PasswordHasher } from '../application/ports/password-hasher';
import { TokenIssuer } from '../application/ports/token-issuer';
import { UserRepository } from '../application/ports/user-repository';
import { IFindUsernamesUseCase } from '../application/ports/input/find-usernames.port';
import { IRegisterUseCase } from '../application/ports/input/register.port';
import { ISignInUseCase } from '../application/ports/input/sign-in.port';
import { FindUsernamesUseCase } from '../application/use-cases/find-usernames.use-case';
import { RegisterUseCase } from '../application/use-cases/register.use-case';
import { SignInUseCase } from '../application/use-cases/sign-in.use-case';
import { AuthController } from '../interface-adapters/controllers/auth.controller';
import { JwtAuthGuard } from '../interface-adapters/guards/jwt-auth.guard';
import { PrismaUserRepository } from '../interface-adapters/repositories/prisma-user.repository';
import {
  FIND_USERNAMES_USE_CASE,
  ID_GENERATOR,
  JWT_CONFIG,
  PASSWORD_HASHER,
  REGISTER_USE_CASE,
  SIGN_IN_USE_CASE,
  TOKEN_ISSUER,
  TOKEN_VERIFIER,
  USER_REPOSITORY,
} from '../interface-adapters/tokens';
import { buildAuthThrottlerOptions } from './config/auth-throttler.options';
import { loadAuthRateLimitConfig } from './config/auth-rate-limit.config';
import { JwtConfig, loadJwtConfig } from './config/jwt.config';
import { Argon2PasswordHasher } from './security/argon2-password-hasher';
import { JwtTokenIssuer } from './security/jwt-token-issuer';
import { UuidIdGenerator } from './security/uuid-id-generator';

@Module({
  imports: [
    SharedModule,
    ThrottlerModule.forRootAsync({
      useFactory: () => buildAuthThrottlerOptions(loadAuthRateLimitConfig()),
    }),
  ],
  controllers: [AuthController],
  providers: [
    {
      provide: JWT_CONFIG,
      useFactory: () => loadJwtConfig(),
    },
    {
      provide: USER_REPOSITORY,
      useFactory: (prisma: PrismaService) => new PrismaUserRepository(prisma),
      inject: [PrismaService],
    },
    {
      provide: PASSWORD_HASHER,
      useFactory: () => new Argon2PasswordHasher(),
    },
    {
      provide: JwtTokenIssuer,
      useFactory: (config: JwtConfig, clock: Clock) => new JwtTokenIssuer(config, clock),
      inject: [JWT_CONFIG, CLOCK],
    },
    {
      provide: TOKEN_ISSUER,
      useExisting: JwtTokenIssuer,
    },
    {
      provide: TOKEN_VERIFIER,
      useExisting: JwtTokenIssuer,
    },
    {
      provide: ID_GENERATOR,
      useFactory: () => new UuidIdGenerator(),
    },
    {
      provide: REGISTER_USE_CASE,
      useFactory: (
        users: UserRepository,
        passwordHasher: PasswordHasher,
        tokenIssuer: TokenIssuer,
        idGenerator: IdGenerator,
        clock: Clock,
        logger: UseCaseLogger,
      ): IRegisterUseCase =>
        decorateUseCase(
          new RegisterUseCase(users, passwordHasher, tokenIssuer, idGenerator, clock),
          {
            useCaseName: 'RegisterUseCase',
            logger,
            clock,
            extractMetadata: (input) => ({
              email: input.email,
              username: input.username,
            }),
          },
        ),
      inject: [
        USER_REPOSITORY,
        PASSWORD_HASHER,
        TOKEN_ISSUER,
        ID_GENERATOR,
        CLOCK,
        USE_CASE_LOGGER,
      ],
    },
    {
      provide: SIGN_IN_USE_CASE,
      useFactory: (
        users: UserRepository,
        passwordHasher: PasswordHasher,
        tokenIssuer: TokenIssuer,
        clock: Clock,
        logger: UseCaseLogger,
      ): ISignInUseCase =>
        decorateUseCase(new SignInUseCase(users, passwordHasher, tokenIssuer), {
          useCaseName: 'SignInUseCase',
          logger,
          clock,
          extractMetadata: (input) => ({
            email: input.email,
          }),
        }),
      inject: [USER_REPOSITORY, PASSWORD_HASHER, TOKEN_ISSUER, CLOCK, USE_CASE_LOGGER],
    },
    {
      provide: FIND_USERNAMES_USE_CASE,
      useFactory: (
        users: UserRepository,
        clock: Clock,
        logger: UseCaseLogger,
      ): IFindUsernamesUseCase =>
        decorateUseCase(new FindUsernamesUseCase(users), {
          useCaseName: 'FindUsernamesUseCase',
          logger,
          clock,
          extractMetadata: (input) => ({
            userCount: input.userIds.length,
          }),
        }),
      inject: [USER_REPOSITORY, CLOCK, USE_CASE_LOGGER],
    },
    JwtAuthGuard,
  ],
  exports: [
    REGISTER_USE_CASE,
    SIGN_IN_USE_CASE,
    FIND_USERNAMES_USE_CASE,
    TOKEN_VERIFIER,
    JwtAuthGuard,
  ],
})
export class AccountsModule {}
