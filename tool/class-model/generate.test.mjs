import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { generateRepo, differences, pngDifferences } from './generate.mjs';
import { linesThroughBoxes } from './layout.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const result = generateRepo(ROOT);

test('should_draw_every_class_of_the_model_when_the_class_diagram_is_generated', async () => {
  const { scene } = await result;

  const drawn = new Set(scene.nodes.map((n) => n.id));

  assert.equal(drawn.size, (await import('../../docs/diagrams/class-model.json', { with: { type: 'json' } })).default.classes.length);
});

test('should_cross_no_class_box_when_the_relations_are_routed', async () => {
  const { scene } = await result;

  const crossings = linesThroughBoxes(scene);

  assert.deepEqual(crossings, []);
});

test('should_report_no_error_when_the_repository_model_is_generated', async () => {
  const { errors } = await result;

  assert.deepEqual(errors, []);
});

test('should_match_the_committed_files_when_the_diagrams_are_generated_again', async () => {
  const { files, svgs } = await result;

  const stale = [...differences(ROOT, files), ...pngDifferences(ROOT, svgs)];

  assert.deepEqual(stale, []);
});

test('should_label_each_use_case_realization_with_its_bind_when_the_diagram_is_drawn', async () => {
  const { files } = await result;

  const svg = files.get('docs/diagrams/class-diagram.svg');

  assert.match(svg, /«bind» &lt;TInput = RegisterInput, TOutput = AuthOutput&gt;/);
});

test('should_write_no_readonly_create_or_optional_mark_when_the_diagram_is_drawn', async () => {
  const { files } = await result;

  const svg = files.get('docs/diagrams/class-diagram.svg');

  assert.doesNotMatch(svg, /\{readOnly\}|«create»|\[0\.\.1\]/);
});
