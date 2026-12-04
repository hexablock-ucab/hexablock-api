// Behavior tests for tool/check-test-names.mjs, including S7 (no tests when src/ exists).
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const toolDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const script = path.join(toolDir, 'check-test-names.mjs');
const trees = [];

after(() => {
  for (const tree of trees) rmSync(tree, { recursive: true, force: true });
});

function runCheck(root) {
  const result = spawnSync(process.execPath, [script, '--root', root], { encoding: 'utf8' });
  return { code: result.status, output: result.stdout + result.stderr };
}

test('should_fail_when_production_code_exists_and_no_tests_are_found', () => {
  const root = mkdtempSync(path.join(tmpdir(), 'check-test-names-'));
  trees.push(root);
  mkdirSync(path.join(root, 'src'));

  const { code, output } = runCheck(root);

  assert.equal(code, 1);
  assert.match(output, /No tests found while production code exists/);
});

test('should_pass_when_all_test_names_match_the_convention', () => {
  const root = mkdtempSync(path.join(tmpdir(), 'check-test-names-'));
  trees.push(root);
  mkdirSync(path.join(root, 'src'));
  mkdirSync(path.join(root, 'test'));
  writeFileSync(
    path.join(root, 'test', 'sample.spec.ts'),
    "it('should_pass_when_name_is_valid', () => {});\n",
  );

  const { code, output } = runCheck(root);

  assert.equal(code, 0, output);
  assert.match(output, /1 tests checked/);
});
