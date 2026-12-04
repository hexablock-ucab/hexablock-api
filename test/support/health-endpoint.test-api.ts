import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request, { Response } from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../../src/app.module';
import { DatabaseHealthCheck } from '../../src/shared/application/ports/database-health-check';
import { PrismaDatabaseHealthCheck } from '../../src/shared/frameworks/database/prisma-database-health-check';
import { PrismaService } from '../../src/shared/frameworks/database/prisma.service';
import { configureApp } from '../../src/shared/frameworks/http/configure-app';
import { CLOCK, DATABASE_HEALTH_CHECK } from '../../src/shared/interface-adapters/tokens';
import { FakeDatabaseHealthCheck } from './fake-database-health-check';
import { FixedClock } from './fixed-clock';
import { PGliteTestDatabase } from './pglite-database';

export class HealthEndpointTestApi {
  private app: INestApplication | undefined;
  private response: Response | undefined;
  private fixedTimestamp = '2026-12-01T12:00:00.000Z';
  private testDatabase: PGliteTestDatabase | undefined;
  private healthCheckOverride: DatabaseHealthCheck | undefined;
  private useRealDatabase = false;
  private stopDatabaseBeforeRequest = false;

  public static create(): HealthEndpointTestApi {
    return new HealthEndpointTestApi();
  }

  public givenFixedClock(isoTimestamp: string): this {
    this.fixedTimestamp = isoTimestamp;
    return this;
  }

  public givenReachableDatabase(): this {
    this.useRealDatabase = true;
    this.stopDatabaseBeforeRequest = false;
    return this;
  }

  public givenUnreachableDatabase(): this {
    this.useRealDatabase = true;
    this.stopDatabaseBeforeRequest = true;
    return this;
  }

  public async start(): Promise<this> {
    let builder = Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(CLOCK)
      .useValue(new FixedClock(this.fixedTimestamp));

    if (this.useRealDatabase) {
      this.testDatabase = await PGliteTestDatabase.start();
      const prismaService = this.testDatabase.prisma;
      builder = builder
        .overrideProvider(PrismaService)
        .useValue(prismaService)
        .overrideProvider(DATABASE_HEALTH_CHECK)
        .useValue(new PrismaDatabaseHealthCheck(prismaService));

      if (this.stopDatabaseBeforeRequest) {
        await this.testDatabase.server.stop();
      }
    } else {
      this.healthCheckOverride = new FakeDatabaseHealthCheck(true);
      builder = builder.overrideProvider(DATABASE_HEALTH_CHECK).useValue(this.healthCheckOverride);
    }

    const moduleRef = await builder.compile();

    this.app = moduleRef.createNestApplication();
    configureApp(this.app);
    await this.app.init();
    return this;
  }

  public async close(): Promise<void> {
    if (this.app) {
      await this.app.close();
      this.app = undefined;
    }
    if (this.testDatabase) {
      if (!this.stopDatabaseBeforeRequest) {
        await this.testDatabase.server.stop();
      }
      await this.testDatabase.pglite.close();
      this.testDatabase = undefined;
    }
  }

  public async whenGetRequestIsSentTo(path: string): Promise<void> {
    if (!this.app) {
      throw new Error('Application must be started before sending requests');
    }
    const server = this.app.getHttpServer() as App;
    this.response = await request(server).get(path).redirects(1);
  }

  public thenHealthEnvelopeIsOk(expectedTimestamp: string): void {
    expect(this.response?.status).toBe(200);
    expect(this.response?.body).toEqual({
      success: true,
      data: { status: 'ok' },
      meta: { timestamp: expectedTimestamp },
    });
  }

  public thenReadinessEnvelopeIsReady(expectedTimestamp: string): void {
    expect(this.response?.status).toBe(200);
    expect(this.response?.body).toEqual({
      success: true,
      data: { status: 'ready', database: 'up' },
      meta: { timestamp: expectedTimestamp },
    });
  }

  public thenServiceUnavailableEnvelopeIsReturned(expectedTimestamp: string): void {
    expect(this.response?.status).toBe(503);
    expect(this.response?.body).toEqual({
      success: false,
      error: {
        code: 'SERVICE_UNAVAILABLE',
        message: 'Database connection unavailable',
        details: [],
      },
      meta: { timestamp: expectedTimestamp },
    });
  }

  public thenSwaggerUiIsServed(): void {
    expect(this.response?.status).toBe(200);
    expect(this.response?.text).toContain('Swagger UI');
  }

  public thenOpenApiDocumentContainsContractPaths(expectedPaths: readonly string[]): void {
    expect(this.response?.status).toBe(200);
    const document = this.response?.body as { paths?: Record<string, unknown> };
    for (const expectedPath of expectedPaths) {
      expect(document.paths).toHaveProperty(expectedPath);
    }
  }

  public thenNotFoundErrorEnvelopeIsReturned(expectedTimestamp: string): void {
    expect(this.response?.status).toBe(404);
    expect(this.response?.body).toEqual({
      success: false,
      error: {
        code: 'NOT_FOUND',
        message: expect.any(String) as unknown,
        details: [],
      },
      meta: { timestamp: expectedTimestamp },
    });
  }
}
