import { HealthStatus } from '../../domain/health-status';
import { IUseCase } from './use-case';

export type CheckHealthUseCase = IUseCase<void, HealthStatus>;
