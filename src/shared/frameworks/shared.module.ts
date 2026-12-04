import { Module } from '@nestjs/common';
import { APP_FILTER, APP_INTERCEPTOR } from '@nestjs/core';
import { SystemClock } from '../interface-adapters/clock/system-clock';
import { HealthController } from '../interface-adapters/controllers/health.controller';
import { GlobalExceptionFilter } from '../interface-adapters/http/global-exception.filter';
import { ResponseEnvelopeInterceptor } from '../interface-adapters/http/response-envelope.interceptor';
import { CLOCK } from '../interface-adapters/tokens';

@Module({
  controllers: [HealthController],
  providers: [
    {
      provide: CLOCK,
      useFactory: () => new SystemClock(),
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
  exports: [CLOCK],
})
export class SharedModule {}
