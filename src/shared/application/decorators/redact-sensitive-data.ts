export const REDACTED_VALUE = '[REDACTED]';

const CIRCULAR_VALUE = '[CIRCULAR]';
const BEARER_TOKEN_PATTERN = /^Bearer\s+\S+/i;

const SENSITIVE_KEY_FRAGMENTS: readonly string[] = [
  'password',
  'passwd',
  'passphrase',
  'token',
  'authorization',
  'secret',
  'cookie',
  'apikey',
  'credential',
  'privatekey',
];

function isSensitiveKey(key: string): boolean {
  const normalized = key.toLowerCase().replace(/[-_\s]/g, '');
  return SENSITIVE_KEY_FRAGMENTS.some((fragment) => normalized.includes(fragment));
}

function redactValue(value: unknown, ancestors: WeakSet<object>): unknown {
  if (typeof value === 'string') {
    return BEARER_TOKEN_PATTERN.test(value.trim()) ? REDACTED_VALUE : value;
  }

  if (value === null || typeof value !== 'object') {
    return value;
  }

  if (value instanceof Date) {
    return value.toISOString();
  }

  if (ancestors.has(value)) {
    return CIRCULAR_VALUE;
  }

  ancestors.add(value);
  try {
    if (Array.isArray(value)) {
      return value.map((item) => redactValue(item, ancestors));
    }

    if (value instanceof Map) {
      const sanitized: Record<string, unknown> = {};
      for (const [entryKey, entryValue] of value.entries()) {
        const keyString = String(entryKey);
        sanitized[keyString] = isSensitiveKey(keyString)
          ? REDACTED_VALUE
          : redactValue(entryValue, ancestors);
      }
      return sanitized;
    }

    if (value instanceof Set) {
      return Array.from(value, (item) => redactValue(item, ancestors));
    }

    const sanitized: Record<string, unknown> = {};
    for (const [key, entryValue] of Object.entries(value)) {
      sanitized[key] = isSensitiveKey(key) ? REDACTED_VALUE : redactValue(entryValue, ancestors);
    }
    return sanitized;
  } finally {
    ancestors.delete(value);
  }
}

export function redactSensitiveData(value: unknown): unknown {
  return redactValue(value, new WeakSet<object>());
}

export function redactRecordForLog(value: unknown): Readonly<Record<string, unknown>> | undefined {
  if (
    value === null ||
    typeof value !== 'object' ||
    Array.isArray(value) ||
    value instanceof Date ||
    value instanceof Set
  ) {
    return undefined;
  }

  return redactSensitiveData(value) as Readonly<Record<string, unknown>>;
}
