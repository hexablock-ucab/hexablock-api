import Ajv2020, { ErrorObject, ValidateFunction } from 'ajv/dist/2020';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { parse } from 'yaml';

export type HttpMethod = 'get' | 'post' | 'put' | 'patch' | 'delete';

export interface ContractValidationResult {
  readonly valid: boolean;
  readonly errors: readonly string[];
}

interface JsonObject {
  readonly [key: string]: unknown;
}

const REPO_ROOT = path.resolve(__dirname, '..', '..');
const OPENAPI_PATH = path.join(REPO_ROOT, 'docs', 'openapi.yaml');
const LEVEL_SCHEMA_PATH = path.join(REPO_ROOT, 'docs', 'schemas', 'level.schema.json');
const OPENAPI_SCHEMA_ID =
  'https://github.com/hexablock-ucab/hexablock-api/blob/main/docs/openapi.yaml';

const ISO_DATE_TIME_REGEX = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/;
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function isJsonObject(value: unknown): value is JsonObject {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function resolveLocalPointer(root: JsonObject, pointer: string): unknown {
  if (!pointer.startsWith('#/')) {
    throw new Error(`Unsupported JSON pointer: ${pointer}`);
  }
  const segments = pointer
    .slice(2)
    .split('/')
    .map((segment) => segment.replace(/~1/g, '/').replace(/~0/g, '~'));

  let current: unknown = root;
  for (const segment of segments) {
    if (!isJsonObject(current) || !(segment in current)) {
      throw new Error(`Unresolvable OpenAPI $ref pointer: ${pointer}`);
    }
    current = current[segment];
  }
  return current;
}

function formatAjvErrors(errors: readonly ErrorObject[] | null | undefined): readonly string[] {
  if (!errors || errors.length === 0) {
    return [];
  }
  return errors.map((error) => {
    const location = error.instancePath.length > 0 ? error.instancePath : '/';
    const params = error.params ? ` (${JSON.stringify(error.params)})` : '';
    return `${location} ${error.message ?? 'schema violation'}${params}`;
  });
}

export class OpenApiContractValidator {
  private readonly document: JsonObject;
  private readonly ajv: Ajv2020;
  private readonly validatorCache = new Map<string, ValidateFunction>();

  private constructor(document: JsonObject, ajv: Ajv2020) {
    this.document = document;
    this.ajv = ajv;
  }

  public static load(
    openApiFilePath = OPENAPI_PATH,
    levelSchemaFilePath = LEVEL_SCHEMA_PATH,
  ): OpenApiContractValidator {
    const rawOpenApi = readFileSync(openApiFilePath, 'utf8');
    const parsedOpenApi: unknown = parse(rawOpenApi);
    if (!isJsonObject(parsedOpenApi)) {
      throw new Error(`Invalid OpenAPI YAML root in ${openApiFilePath}`);
    }

    const rawLevelSchema = readFileSync(levelSchemaFilePath, 'utf8');
    const parsedLevelSchema: unknown = JSON.parse(rawLevelSchema);
    if (!isJsonObject(parsedLevelSchema)) {
      throw new Error(`Invalid level JSON Schema root in ${levelSchemaFilePath}`);
    }

    const components = parsedOpenApi.components;
    if (!isJsonObject(components) || !isJsonObject(components.schemas)) {
      throw new Error(`OpenAPI document ${openApiFilePath} is missing components.schemas`);
    }

    const ajv = new Ajv2020({
      allErrors: true,
      strict: false,
    });

    ajv.addFormat('date-time', {
      type: 'string',
      validate: (value: string) =>
        ISO_DATE_TIME_REGEX.test(value) && !Number.isNaN(Date.parse(value)),
    });
    ajv.addFormat('uuid', {
      type: 'string',
      validate: (value: string) => UUID_REGEX.test(value),
    });
    ajv.addFormat('email', {
      type: 'string',
      validate: (value: string) => EMAIL_REGEX.test(value),
    });
    ajv.addFormat('password', {
      type: 'string',
      validate: () => true,
    });

    ajv.addSchema(parsedLevelSchema);
    ajv.addSchema({
      $schema: 'https://json-schema.org/draft/2020-12/schema',
      $id: OPENAPI_SCHEMA_ID,
      components: {
        schemas: components.schemas,
      },
    });

    return new OpenApiContractValidator(parsedOpenApi, ajv);
  }

  public validateResponse(
    method: HttpMethod,
    openApiPath: string,
    statusCode: number,
    body: unknown,
  ): ContractValidationResult {
    const validator = this.getResponseValidator(method, openApiPath, statusCode);
    const valid = Boolean(validator(body));
    return {
      valid,
      errors: valid ? [] : formatAjvErrors(validator.errors),
    };
  }

  private getResponseValidator(
    method: HttpMethod,
    openApiPath: string,
    statusCode: number,
  ): ValidateFunction {
    const cacheKey = `${method.toUpperCase()} ${openApiPath} ${statusCode}`;
    const cached = this.validatorCache.get(cacheKey);
    if (cached) {
      return cached;
    }

    const schema = this.lookupResponseSchema(method, openApiPath, statusCode);
    const ref = schema.$ref;
    const compiled =
      typeof ref === 'string' ? this.compileSchemaRef(ref) : this.ajv.compile(schema);

    this.validatorCache.set(cacheKey, compiled);
    return compiled;
  }

  private compileSchemaRef(ref: string): ValidateFunction {
    const resolvedUri = ref.startsWith('#/')
      ? `${OPENAPI_SCHEMA_ID}${ref}`
      : new URL(ref, OPENAPI_SCHEMA_ID).toString();
    return this.ajv.compile({ $ref: resolvedUri });
  }

  private lookupResponseSchema(
    method: HttpMethod,
    openApiPath: string,
    statusCode: number,
  ): JsonObject {
    const paths = this.document.paths;
    if (!isJsonObject(paths)) {
      throw new Error('OpenAPI document has no paths object');
    }

    const pathItem = paths[openApiPath];
    if (!isJsonObject(pathItem)) {
      throw new Error(`OpenAPI path not found: ${openApiPath}`);
    }

    const operation = pathItem[method];
    if (!isJsonObject(operation)) {
      throw new Error(`OpenAPI operation not found: ${method.toUpperCase()} ${openApiPath}`);
    }

    const responses = operation.responses;
    if (!isJsonObject(responses)) {
      throw new Error(`OpenAPI operation has no responses: ${method.toUpperCase()} ${openApiPath}`);
    }

    let responseEntry: unknown = responses[String(statusCode)];
    if (isJsonObject(responseEntry) && typeof responseEntry.$ref === 'string') {
      responseEntry = resolveLocalPointer(this.document, responseEntry.$ref);
    }

    if (!isJsonObject(responseEntry)) {
      throw new Error(
        `OpenAPI response ${statusCode} not documented for ${method.toUpperCase()} ${openApiPath}`,
      );
    }

    const content = responseEntry.content;
    if (!isJsonObject(content) || !isJsonObject(content['application/json'])) {
      throw new Error(
        `OpenAPI response ${statusCode} for ${method.toUpperCase()} ${openApiPath} has no application/json content`,
      );
    }

    const schema = content['application/json'].schema;
    if (!isJsonObject(schema)) {
      throw new Error(
        `OpenAPI response ${statusCode} for ${method.toUpperCase()} ${openApiPath} has no schema`,
      );
    }

    return schema;
  }
}
