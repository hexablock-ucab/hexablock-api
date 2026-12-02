import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { OpenAPIObject } from '@nestjs/swagger';
import { parse } from 'yaml';

export function resolveOpenApiPath(): string {
  const fromCwd = path.resolve(process.cwd(), 'docs/openapi.yaml');
  if (existsSync(fromCwd)) {
    return fromCwd;
  }
  return path.resolve(__dirname, '../../../../docs/openapi.yaml');
}

export function loadOpenApiDocument(filePath: string = resolveOpenApiPath()): OpenAPIObject {
  const raw = readFileSync(filePath, 'utf8');
  return parse(raw) as OpenAPIObject;
}
