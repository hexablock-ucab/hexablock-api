// Behavior tests for tool/check-readme.mjs.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const toolDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const script = path.join(toolDir, 'check-readme.mjs');
const trees = [];

after(() => {
  for (const tree of trees) rmSync(tree, { recursive: true, force: true });
});

function repoWith(readme) {
  const root = mkdtempSync(path.join(tmpdir(), 'check-readme-'));
  trees.push(root);
  mkdirSync(path.join(root, 'src'));
  writeFileSync(path.join(root, 'src', 'sample.ts'), 'export function add(a: number, b: number) {\n  return a + b;\n}\n');
  writeFileSync(path.join(root, 'other.md'), '# Other\n\n## A section\n');
  writeFileSync(path.join(root, 'README.md'), readme);
  return root;
}

function runCheck(root) {
  const result = spawnSync(process.execPath, [script, '--root', root], { encoding: 'utf8' });
  return { code: result.status, output: result.stdout + result.stderr };
}

const excerpt = (body) => `# Title\n\n\`src/sample.ts\`\n\n\`\`\`ts\n${body}\n\`\`\`\n`;

test('should_pass_when_every_excerpt_link_and_path_matches_the_repository', () => {
  const root = repoWith(`${excerpt('export function add(a: number, b: number) {\n  return a + b;\n}')}\n[Other](other.md#a-section) and [top](#title) in \`src/sample.ts\`.\n`);

  const { code, output } = runCheck(root);

  assert.equal(code, 0, output);
  assert.match(output, /1 excerpts/);
});

test('should_fail_when_an_excerpt_differs_from_the_file', () => {
  const root = repoWith(excerpt('export function add(a: number, b: number) {\n  return a - b;\n}'));

  const { code, output } = runCheck(root);

  assert.equal(code, 1);
  assert.match(output, /excerpt differs from src\/sample\.ts/);
});

test('should_fail_when_a_link_target_does_not_exist', () => {
  const root = repoWith('# Title\n\n[Missing](docs/missing.md)\n');

  const { code, output } = runCheck(root);

  assert.equal(code, 1);
  assert.match(output, /link target missing docs\/missing\.md/);
});

test('should_fail_when_an_image_does_not_exist', () => {
  const root = repoWith('# Title\n\n![Diagram](docs/diagram.png)\n');

  const { code, output } = runCheck(root);

  assert.equal(code, 1);
  assert.match(output, /link target missing docs\/diagram\.png/);
});

test('should_fail_when_an_anchor_does_not_resolve', () => {
  const root = repoWith('# Title\n\n[Nowhere](#nowhere) and [Other](other.md#no-such-section)\n');

  const { code, output } = runCheck(root);

  assert.equal(code, 1);
  assert.match(output, /anchor missing #nowhere/);
  assert.match(output, /anchor no-such-section missing in other\.md/);
});

test('should_fail_when_a_cited_path_does_not_exist', () => {
  const root = repoWith('# Title\n\nSee `src/gone.ts`.\n');

  const { code, output } = runCheck(root);

  assert.equal(code, 1);
  assert.match(output, /path missing src\/gone\.ts/);
});
