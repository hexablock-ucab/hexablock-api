import { DomainErrorDetail } from '../../../../shared/domain/domain-error';
import { AccountValidationError } from '../../domain/account-errors';

/**
 * Builds one value object and, if its rule rejects the value, collects the
 * error details instead of throwing, so a use case reports every invalid
 * field of the request at once.
 */
export function parseValueObject<T>(factory: () => T, details: DomainErrorDetail[]): T | undefined {
  try {
    return factory();
  } catch (error: unknown) {
    if (error instanceof AccountValidationError) {
      details.push(...error.details());
      return undefined;
    }
    throw error;
  }
}
