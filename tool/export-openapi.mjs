#!/usr/bin/env node
/**
 * Contract-first OpenAPI export script (ADR-0004, FR-24, task 0001 S5).
 * Reads docs/openapi.yaml (the authoritative contract) and writes a validated
 * export to dist/openapi.yaml without overwriting the hand-authored source.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { parse, stringify } from 'yaml';

const sourcePath = path.resolve(process.cwd(), 'docs/openapi.yaml');
const outputPath = path.resolve(process.cwd(), 'dist/openapi.yaml');

const raw = readFileSync(sourcePath, 'utf8');
const document = parse(raw);

if (!document || typeof document !== 'object' || !document.openapi || !document.paths) {
  console.error('Invalid OpenAPI document in docs/openapi.yaml.');
  process.exit(1);
}

if (!document.paths['/health'] || !document.paths['/health/ready']) {
  console.error('Expected /health and /health/ready paths to be present in docs/openapi.yaml.');
  process.exit(1);
}

mkdirSync(path.dirname(outputPath), { recursive: true });
writeFileSync(outputPath, stringify(document), 'utf8');
console.log(
  `Exported OpenAPI ${document.openapi} (${Object.keys(document.paths).length} paths) to dist/openapi.yaml.`,
);
