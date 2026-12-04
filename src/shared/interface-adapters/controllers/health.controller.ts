import { Controller, Get, Inject } from '@nestjs/common';
import { DatabaseHealthCheck } from '../../application/ports/database-health-check';
import { ServiceUnavailableError } from '../../domain/service-unavailable.error';
import { DATABASE_HEALTH_CHECK } from '../tokens';

export interface HealthResponseDto {
  readonly status: 'ok';
}

export interface ReadinessResponseDto {
  readonly status: 'ready';
  readonly database: 'up';
}

@Controller('health')
export class HealthController {
  constructor(
    @Inject(DATABASE_HEALTH_CHECK)
    private readonly databaseHealthCheck: DatabaseHealthCheck,
  ) {}

  @Get()
  public getHealth(): HealthResponseDto {
    return { status: 'ok' };
  }

  @Get('ready')
  public async getReadiness(): Promise<ReadinessResponseDto> {
    const databaseUp = await this.databaseHealthCheck.isHealthy();
    if (!databaseUp) {
      throw new ServiceUnavailableError('Database connection unavailable');
    }
    return { status: 'ready', database: 'up' };
  }
}
