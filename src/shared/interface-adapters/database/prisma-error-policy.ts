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
 * The error policy of the database for every module (resilience aspect, C-08): which failures
 * deserve a retry, and which domain error the client receives.
 */
export function isTransientDatabaseError(error: unknown): boolean {
  if (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    TRANSIENT_PRISMA_CODES.has(error.code)
  ) {
    return true;
  }
  return error instanceof Prisma.PrismaClientInitializationError;
}

export function translateDatabaseError(error: unknown): DomainError | null {
  return isTransientDatabaseError(error) ? new ServiceUnavailableError() : null;
}
