#!/usr/bin/env node
/**
 * Quality gate: every level file is valid (FR-04, FR-23, FR-46, FR-55).
 *
 * The rules of a level live in one place each, and this script only runs them:
 * 1. Shape: docs/schemas/level.schema.json, through the same adapter the API uses for
 *    POST and PUT /levels (LevelDocumentSchema).
 * 2. The rules the schema cannot express (L1, L2, F1–F5, FIT-2, S1, S2): the level validators of
 *    the domain (LevelValidatorRegistry), the ones the API runs.
 * 3. What only the whole set can tell, which no single level can: file name = levelId, the right
 *    folder, numbers 1..N with no gap, difficulty never decreases, every bundled Hexa Fit level
 *    carries a solution (FR-43), and no two levels of a variant share a unique payload key (the
 *    Hexa Sort seed). A file that is not valid JSON or fails 1–2 is reported once and left out.
 * 4. Self-test: every file in tool/fixtures/invalid-levels/ must be rejected, so a check that
 *    stops working is noticed.
 *
 * The TypeScript of src/ is loaded through tsx, so this script never holds a copy of a rule.
 *
 * Usage: node tool/check-levels.mjs
 */
import 'tsx';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const fromSrc = (file) => import(pathToFileURL(path.resolve('src', file)).href);
const { LevelDocumentSchema } = await fromSrc('modules/levels/interface-adapters/validation/level-document-schema.ts');
const { DomainError } = await fromSrc('shared/domain/index.ts');
const { HexaFitLevelValidator, HexaSortLevelValidator, LevelDocument, LevelValidatorRegistry } =
  await fromSrc('modules/levels/domain/index.ts');

const LEVELS = 'levels';
const EXAMPLES = 'docs/schemas/examples';
const INVALID = 'tool/fixtures/invalid-levels';

const schema = new LevelDocumentSchema();
const registry = new LevelValidatorRegistry([new HexaFitLevelValidator(), new HexaSortLevelValidator()]);

const describe = (detail) => `${detail.field}: ${detail.issue}`;

/** The problems of one level file, from the schema and then from the domain validators. */
function check(file) {
  let level;
  try { level = JSON.parse(readFileSync(file, 'utf8')); } catch (e) { return { problems: [`not valid JSON: ${e.message}`] }; }
  const shape = schema.violationsOf(level);
  if (shape.length > 0) return { problems: shape.map((d) => `schema: ${describe(d)}`) };
  try {
    const document = LevelDocument.create(level);
    const validator = registry.validatorFor(document.gameId);
    validator.validate(document);
    return { problems: [], level, uniqueKey: validator.uniquePayloadKey(document) };
  } catch (error) {
    if (!(error instanceof DomainError)) throw error;
    return { problems: error.details().length > 0 ? error.details().map(describe) : [error.message] };
  }
}

const jsonFiles = (dir) => (existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith('.json')).sort().map((f) => path.join(dir, f)) : []);

const failures = [];
let checked = 0;

// 1–2. Every example and every level is valid.
const levelDirs = existsSync(LEVELS) ? readdirSync(LEVELS).map((d) => path.join(LEVELS, d)).filter((d) => statSync(d).isDirectory()) : [];
const results = new Map();
for (const file of [...jsonFiles(EXAMPLES), ...levelDirs.flatMap(jsonFiles)]) {
  checked += 1;
  const result = check(file);
  results.set(file, result);
  for (const problem of result.problems) failures.push(`${file}: ${problem}`);
}

// 3. The level set of each variant.
for (const dir of levelDirs) {
  const dirBroken = jsonFiles(dir).some((f) => results.get(f).problems.length > 0); // numbering is checked once every file of the folder is valid
  const levels = jsonFiles(dir)
    .filter((f) => results.get(f).problems.length === 0)
    .map((f) => ({ f, l: results.get(f).level, key: results.get(f).uniqueKey }));
  const keys = new Map();
  levels.sort((a, b) => a.l.number - b.l.number);
  levels.forEach(({ f, l, key }, i) => {
    if (path.basename(f) !== `${l.levelId}.json`) failures.push(`${f}: the file name must be ${l.levelId}.json`);
    if (path.basename(dir) !== l.gameId) failures.push(`${f}: a ${l.gameId} level is in the ${path.basename(dir)} folder`);
    if (!dirBroken && l.number !== i + 1) failures.push(`${f}: level numbers must run 1..N with no gap (expected ${i + 1})`);
    if (i > 0 && l.difficulty < levels[i - 1].l.difficulty) failures.push(`${f}: difficulty decreases after level ${i}`);
    if (l.gameId === 'hexa-fit' && !l.payload.solution) failures.push(`${f}: every bundled Hexa Fit level needs a solution (FR-43)`);
    if (key !== null) {
      if (keys.has(key)) failures.push(`${f}: same ${key} as ${keys.get(key)}; each level needs its own`);
      else keys.set(key, path.basename(f));
    }
  });
}

// 4. Self-test: each invalid fixture must be rejected.
const invalid = jsonFiles(INVALID);
for (const file of invalid) {
  if (check(file).problems.length === 0) failures.push(`${file}: this invalid fixture was accepted; a check stopped working`);
}

if (failures.length > 0) {
  console.error('Level check failed:\n');
  for (const f of failures) console.error(`  ${f}`);
  console.error(`\n${failures.length} problem(s). See docs/level-format.md.`);
  process.exit(1);
}
console.log(`Levels OK (${checked} files valid; ${invalid.length} invalid fixtures rejected).`);
