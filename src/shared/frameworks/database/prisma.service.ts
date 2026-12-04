import { Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';

export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(PrismaService.name);
  private readonly configuredUrl: string | undefined;

  constructor(datasourceUrl?: string) {
    const url = datasourceUrl ?? process.env.DATABASE_URL;
    super(url ? { datasources: { db: { url } } } : undefined);
    this.configuredUrl = url;
  }

  public async onModuleInit(): Promise<void> {
    if (!this.configuredUrl) {
      return;
    }
    try {
      await this.$connect();
    } catch (error: unknown) {
      this.logger.warn(
        `Initial database connection failed: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  public async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
  }
}
