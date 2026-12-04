import { Module } from '@nestjs/common';
import { APP_FILTER, APP_INTERCEPTOR } from '@nestjs/core';
import { SystemClock } from '../interface-adapters/clock/system-clock';
import { HealthController } from '../interface-adapters/controllers/health.controller';
import { GlobalExceptionFilter } from '../interface-adapters/http/global-exception.filter';
import { ResponseEnvelopeInterceptor } from '../interface-adapters/http/response-envelope.interceptor';
import { NestUseCaseLogger } from '../interface-adapters/logging/nest-use-case-logger';
import { CLOCK, DATABASE_HEALTH_CHECK, USE_CASE_LOGGER } from '../interface-adapters/tokens';
import { PrismaDatabaseHealthCheck } from './database/prisma-database-health-check';
import { PrismaService } from './database/prisma.service';

@Module({
  controllers: [HealthController],
  providers: [
    {
      provide: CLOCK,
      useFactory: () => new SystemClock(),
    },
    {
      provide: PrismaService,
      useFactory: () => new PrismaService(),
    },
    {
      provide: DATABASE_HEALTH_CHECK,
      useFactory: (prisma: PrismaService) => new PrismaDatabaseHealthCheck(prisma),
      inject: [PrismaService],
    },
    {
      provide: USE_CASE_LOGGER,
      useFactory: () => new NestUseCaseLogger(),
    },
    {
      provide: APP_INTERCEPTOR,
      useClass: ResponseEnvelopeInterceptor,
    },
    {
      provide: APP_FILTER,
      useClass: GlobalExceptionFilter,
    },
  ],
  exports: [CLOCK, PrismaService, DATABASE_HEALTH_CHECK, USE_CASE_LOGGER],
})
export class SharedModule {}
