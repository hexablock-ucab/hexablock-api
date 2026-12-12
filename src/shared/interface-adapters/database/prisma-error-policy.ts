import { Prisma } from '@prisma/client';
import { ServiceUnavailableError } from '../../application/ports/database-health-check';
import { DomainError } from '../../domain';

// Cannot reach or lost the database (P1001, P1002, P1008, P1017) or a transaction conflict (P2034).
const TRANSIENT_PRISMA_CODES: ReadonlySet<string> = new Set([
  'P1001',
  'P1002',
  'P1008',
  'P1017',
  'P2034',
]);

/**
 * What the use-case aspects need to know about a database failure (resilience, C-08): which
 * ones are worth a retry, and which domain error the client receives. One policy for every module.
 */
export class PrismaErrorPolicy {
  public static isTransient(this: void, error: unknown): boolean {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      TRANSIENT_PRISMA_CODES.has(error.code)
    ) {
      return true;
    }
    return error instanceof Prisma.PrismaClientInitializationError;
  }

  public static translate(this: void, error: unknown): DomainError | null {
    return PrismaErrorPolicy.isTransient(error) ? new ServiceUnavailableError() : null;
  }
}
