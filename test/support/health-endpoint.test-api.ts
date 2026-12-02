import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request, { Response } from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../../src/app.module';
import { configureApp } from '../../src/shared/frameworks/http/configure-app';
import { CLOCK } from '../../src/shared/interface-adapters/tokens';
import { FixedClock } from './fixed-clock';

export class HealthEndpointTestApi {
  private app: INestApplication | undefined;
  private response: Response | undefined;
  private fixedTimestamp = '2026-12-01T12:00:00.000Z';

  public static create(): HealthEndpointTestApi {
    return new HealthEndpointTestApi();
  }

  public givenFixedClock(isoTimestamp: string): this {
    this.fixedTimestamp = isoTimestamp;
    return this;
  }

  public async start(): Promise<this> {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(CLOCK)
      .useValue(new FixedClock(this.fixedTimestamp))
      .compile();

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
