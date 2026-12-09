import Ajv2020, { ErrorObject, ValidateFunction } from 'ajv/dist/2020';
import addFormats from 'ajv-formats';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { parse } from 'yaml';

export type HttpMethod = 'get' | 'post' | 'put' | 'patch' | 'delete';

export interface ContractValidationResult {
  readonly valid: boolean;
  readonly errors: readonly string[];
}

export interface DocumentedExamplesValidationResult {
  readonly checkedCount: number;
  readonly failures: readonly string[];
}

interface JsonObject {
  readonly [key: string]: unknown;
}

const HTTP_METHODS: readonly HttpMethod[] = ['get', 'post', 'put', 'patch', 'delete'];
const REPO_ROOT = path.resolve(__dirname, '..', '..');
const OPENAPI_PATH = path.join(REPO_ROOT, 'docs', 'openapi.yaml');
const LEVEL_SCHEMA_PATH = path.join(REPO_ROOT, 'docs', 'schemas', 'level.schema.json');
const OPENAPI_SCHEMA_ID =
  'https://github.com/hexablock-ucab/hexablock-api/blob/main/docs/openapi.yaml';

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

    addFormats(ajv);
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

  public validateRequest(
    openApiPath: string,
    method: HttpMethod,
    body: unknown,
  ): ContractValidationResult {
    const validator = this.getRequestValidator(openApiPath, method);
    const valid = Boolean(validator(body));
    return {
      valid,
      errors: valid ? [] : formatAjvErrors(validator.errors),
    };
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

  public validateAllExamples(): DocumentedExamplesValidationResult {
    const paths = this.document.paths;
    if (!isJsonObject(paths)) {
      throw new Error('OpenAPI document has no paths object');
    }

    let checkedCount = 0;
    const failures: string[] = [];

    for (const [openApiPath, pathItem] of Object.entries(paths)) {
      if (!isJsonObject(pathItem)) {
        continue;
      }

      for (const method of HTTP_METHODS) {
        const operation = pathItem[method];
        if (!isJsonObject(operation)) {
          continue;
        }

        const requestBody = this.resolveRefIfNeeded(operation.requestBody);
        if (isJsonObject(requestBody)) {
          const requestMedia = this.extractJsonMediaType(requestBody);
          if (requestMedia) {
            for (const { label, value } of this.extractExamples(requestMedia)) {
              checkedCount += 1;
              const result = this.validateRequest(openApiPath, method, value);
              if (!result.valid) {
                failures.push(
                  `REQUEST ${method.toUpperCase()} ${openApiPath} [${label}]: ${result.errors.join('; ')}`,
                );
              }
            }
          }
        }

        const responses = operation.responses;
        if (!isJsonObject(responses)) {
          continue;
        }

        for (const [rawStatus, rawResponse] of Object.entries(responses)) {
          const statusCode = Number(rawStatus);
          if (!Number.isInteger(statusCode)) {
            continue;
          }
          const responseEntry = this.resolveRefIfNeeded(rawResponse);
          if (!isJsonObject(responseEntry)) {
            continue;
          }
          const responseMedia = this.extractJsonMediaType(responseEntry);
          if (!responseMedia) {
            continue;
          }
          for (const { label, value } of this.extractExamples(responseMedia)) {
            checkedCount += 1;
            const result = this.validateResponse(method, openApiPath, statusCode, value);
            if (!result.valid) {
              failures.push(
                `RESPONSE ${method.toUpperCase()} ${openApiPath} (${statusCode}) [${label}]: ${result.errors.join('; ')}`,
              );
            }
          }
        }
      }
    }

    return { checkedCount, failures };
  }

  private resolveRefIfNeeded(entry: unknown): unknown {
    if (isJsonObject(entry) && typeof entry.$ref === 'string') {
      return resolveLocalPointer(this.document, entry.$ref);
    }
    return entry;
  }

  private extractJsonMediaType(container: JsonObject): JsonObject | undefined {
    const content = container.content;
    if (!isJsonObject(content)) {
      return undefined;
    }
    const jsonMedia = content['application/json'];
    return isJsonObject(jsonMedia) ? jsonMedia : undefined;
  }

  private extractExamples(
    mediaType: JsonObject,
  ): readonly { readonly label: string; readonly value: unknown }[] {
    const collected: { readonly label: string; readonly value: unknown }[] = [];

    if ('example' in mediaType) {
      collected.push({ label: 'example', value: mediaType.example });
    }

    if (isJsonObject(mediaType.examples)) {
      for (const [name, rawExample] of Object.entries(mediaType.examples)) {
        const resolved = this.resolveRefIfNeeded(rawExample);
        if (isJsonObject(resolved) && 'value' in resolved) {
          collected.push({ label: name, value: resolved.value });
        }
      }
    }

    return collected;
  }

  private getRequestValidator(openApiPath: string, method: HttpMethod): ValidateFunction {
    const cacheKey = `REQ ${method.toUpperCase()} ${openApiPath}`;
    const cached = this.validatorCache.get(cacheKey);
    if (cached) {
      return cached;
    }

    const schema = this.lookupRequestSchema(openApiPath, method);
    const compiled = this.compileSchemaObject(schema);
    this.validatorCache.set(cacheKey, compiled);
    return compiled;
  }

  private getResponseValidator(
    method: HttpMethod,
    openApiPath: string,
    statusCode: number,
  ): ValidateFunction {
    const cacheKey = `RES ${method.toUpperCase()} ${openApiPath} ${statusCode}`;
    const cached = this.validatorCache.get(cacheKey);
    if (cached) {
      return cached;
    }

    const schema = this.lookupResponseSchema(method, openApiPath, statusCode);
    const compiled = this.compileSchemaObject(schema);
    this.validatorCache.set(cacheKey, compiled);
    return compiled;
  }

  private compileSchemaObject(schema: JsonObject): ValidateFunction {
    const ref = schema.$ref;
    return typeof ref === 'string' ? this.compileSchemaRef(ref) : this.ajv.compile(schema);
  }

  private compileSchemaRef(ref: string): ValidateFunction {
    const resolvedUri = ref.startsWith('#/')
      ? `${OPENAPI_SCHEMA_ID}${ref}`
      : new URL(ref, OPENAPI_SCHEMA_ID).toString();
    return this.ajv.compile({ $ref: resolvedUri });
  }

  private lookupOperation(openApiPath: string, method: HttpMethod): JsonObject {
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

    return operation;
  }

  private lookupRequestSchema(openApiPath: string, method: HttpMethod): JsonObject {
    const operation = this.lookupOperation(openApiPath, method);
    const requestBody = this.resolveRefIfNeeded(operation.requestBody);
    if (!isJsonObject(requestBody)) {
      throw new Error(
        `OpenAPI requestBody not documented for ${method.toUpperCase()} ${openApiPath}`,
      );
    }

    const jsonMedia = this.extractJsonMediaType(requestBody);
    if (!jsonMedia || !isJsonObject(jsonMedia.schema)) {
      throw new Error(
        `OpenAPI requestBody for ${method.toUpperCase()} ${openApiPath} has no application/json schema`,
      );
    }

    return jsonMedia.schema;
  }

  private lookupResponseSchema(
    method: HttpMethod,
    openApiPath: string,
    statusCode: number,
  ): JsonObject {
    const operation = this.lookupOperation(openApiPath, method);
    const responses = operation.responses;
    if (!isJsonObject(responses)) {
      throw new Error(`OpenAPI operation has no responses: ${method.toUpperCase()} ${openApiPath}`);
    }

    const responseEntry = this.resolveRefIfNeeded(responses[String(statusCode)]);
    if (!isJsonObject(responseEntry)) {
      throw new Error(
        `OpenAPI response ${statusCode} not documented for ${method.toUpperCase()} ${openApiPath}`,
      );
    }

    const jsonMedia = this.extractJsonMediaType(responseEntry);
    if (!jsonMedia || !isJsonObject(jsonMedia.schema)) {
      throw new Error(
        `OpenAPI response ${statusCode} for ${method.toUpperCase()} ${openApiPath} has no application/json schema`,
      );
    }

    return jsonMedia.schema;
  }
}
