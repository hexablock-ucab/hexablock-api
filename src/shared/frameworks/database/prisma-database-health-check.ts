import { DatabaseHealthCheck } from '../../application/ports/database-health-check';
import { PrismaService } from './prisma.service';

export class PrismaDatabaseHealthCheck implements DatabaseHealthCheck {
  constructor(private readonly prisma: PrismaService) {}

  public async isHealthy(): Promise<boolean> {
    try {
      await this.prisma.$queryRaw`SELECT 1`;
      return true;
    } catch {
      return false;
    }
  }
}
