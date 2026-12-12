import { DomainError } from '../../domain';

/** What the use-case aspects need to know about a database failure (resilience, C-08). */
export class PrismaErrorPolicy {
  public static isTransient(error: unknown): boolean {
    return false;
  }

  public static translate(error: unknown): DomainError | null {
    return null;
  }
}
