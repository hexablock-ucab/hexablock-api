import { DomainErrorDetail } from '../../../../shared/domain/domain-error';
import { RegisterInput } from '../../application/use-cases/register.use-case';
import { SignInInput } from '../../application/use-cases/sign-in.use-case';
import { AccountValidationError } from '../../domain/account-errors';

const REGISTER_ALLOWED_FIELDS: ReadonlySet<string> = new Set(['email', 'username', 'password']);
const LOGIN_ALLOWED_FIELDS: ReadonlySet<string> = new Set(['email', 'password']);

function assertPlainObject(body: unknown, errorMessage: string): Record<string, unknown> {
  if (typeof body !== 'object' || body === null || Array.isArray(body)) {
    throw new AccountValidationError(errorMessage, [
      { field: 'body', issue: 'Request body must be a JSON object' },
    ]);
  }

  return body as Record<string, unknown>;
}

function collectUnknownFieldDetails(
  record: Record<string, unknown>,
  allowedFields: ReadonlySet<string>,
): DomainErrorDetail[] {
  const details: DomainErrorDetail[] = [];
  for (const key of Object.keys(record)) {
    if (!allowedFields.has(key)) {
      details.push({ field: key, issue: 'Unknown property is not allowed' });
    }
  }
  return details;
}

function readRequiredString(
  record: Record<string, unknown>,
  field: string,
  details: DomainErrorDetail[],
): string {
  const value = record[field];
  if (typeof value !== 'string') {
    details.push({ field, issue: 'Must be a string' });
    return '';
  }
  return value;
}

export function parseRegisterRequest(body: unknown): RegisterInput {
  const message = 'Invalid registration payload';
  const record = assertPlainObject(body, message);
  const details = collectUnknownFieldDetails(record, REGISTER_ALLOWED_FIELDS);

  const email = readRequiredString(record, 'email', details);
  const username = readRequiredString(record, 'username', details);
  const password = readRequiredString(record, 'password', details);

  if (details.length > 0) {
    throw new AccountValidationError(message, details);
  }

  return { email, username, password };
}

export function parseLoginRequest(body: unknown): SignInInput {
  const message = 'Request validation failed';
  const record = assertPlainObject(body, message);
  const details = collectUnknownFieldDetails(record, LOGIN_ALLOWED_FIELDS);

  const email = readRequiredString(record, 'email', details);
  const password = readRequiredString(record, 'password', details);

  if (details.length > 0) {
    throw new AccountValidationError(message, details);
  }

  return { email, password };
}
