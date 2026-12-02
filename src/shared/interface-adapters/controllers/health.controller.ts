import { Controller, Get } from '@nestjs/common';

export interface HealthResponseDto {
  readonly status: 'ok';
}

@Controller('health')
export class HealthController {
  @Get()
  public getHealth(): HealthResponseDto {
    return { status: 'ok' };
  }
}
