import { Controller, Get, Inject } from '@nestjs/common';
import { CheckHealthUseCase } from '../../application/ports/check-health.use-case';
import { HealthState } from '../../domain/health-status';
import { CHECK_HEALTH_USE_CASE } from '../tokens';

export interface HealthResponseDto {
  readonly status: HealthState;
}

@Controller('health')
export class HealthController {
  constructor(
    @Inject(CHECK_HEALTH_USE_CASE)
    private readonly checkHealth: CheckHealthUseCase,
  ) {}

  @Get()
  public async getHealth(): Promise<HealthResponseDto> {
    const health = await this.checkHealth.execute();
    return { status: health.value };
  }
}
