import { Prisma } from '@prisma/client';
import { DomainError } from '../../src/shared/domain';
import {
  isTransientDatabaseError,
  translateDatabaseError,
} from '../../src/shared/interface-adapters/database/prisma-error-policy';

export class PrismaErrorPolicyTestApi {
  private failure: unknown;
  private transient: boolean | undefined;
  private translated: DomainError | null | undefined;

  public static create(): PrismaErrorPolicyTestApi {
    return new PrismaErrorPolicyTestApi();
  }

  public givenRequestError(code: string): this {
    this.failure = new Prisma.PrismaClientKnownRequestError('database failure', {
      code,
      clientVersion: 'test',
    });
    return this;
  }

  public givenInitializationError(): this {
    this.failure = new Prisma.PrismaClientInitializationError('cannot connect', 'test');
    return this;
  }

  public givenUnrelatedError(): this {
    this.failure = new Error('boom');
    return this;
  }

  public whenClassifying(): void {
    this.transient = isTransientDatabaseError(this.failure);
    this.translated = translateDatabaseError(this.failure);
  }

  public thenItIsTransientAndBecomesServiceUnavailable(): void {
    expect(this.transient).toBe(true);
    expect(this.translated).toBeInstanceOf(DomainError);
    expect(this.translated?.code()).toBe('SERVICE_UNAVAILABLE');
  }

  public thenItIsLeftAlone(): void {
    expect(this.transient).toBe(false);
    expect(this.translated).toBeNull();
  }
}
