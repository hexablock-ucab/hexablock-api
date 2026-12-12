import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { generateRepo, differences, pngDifferences } from './generate.mjs';
import { linesThroughBoxes, linesThroughDecorations, linesAlongBorders, labelCollisions, linesThroughTitles } from './layout.mjs';
import { layersFigure, chipsOutsideRing, linesThroughChips, floatingChips } from './figures.mjs';
import fs from 'node:fs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const result = generateRepo(ROOT);

test('should_draw_every_class_of_the_model_when_the_class_diagram_is_generated', async () => {
  const { scene } = await result;

  const drawn = new Set(scene.nodes.filter((n) => n.cls.kind !== 'note').map((n) => n.id));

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

test('should_run_no_line_along_a_border_and_meet_every_box_at_a_right_angle_when_the_lines_are_routed', async () => {
  const { scene } = await result;

  assert.deepEqual(linesAlongBorders(scene), []);
});

test('should_keep_every_line_out_of_template_boxes_notes_and_titles_when_the_lines_are_routed', async () => {
  const { scene } = await result;

  assert.deepEqual([...linesThroughDecorations(scene), ...linesThroughTitles(scene)], []);
});

test('should_keep_every_label_off_boxes_line_ends_and_other_labels_when_the_labels_are_placed', async () => {
  const { scene } = await result;

  const collisions = labelCollisions(scene).filter((x) => !x.with.startsWith('line '));

  assert.deepEqual(collisions, []);
});

test('should_draw_a_roughly_square_diagram_when_the_bands_wrap_their_modules', async () => {
  const { scene } = await result;

  const ratio = scene.width / scene.height;

  assert.ok(ratio > 0.75 && ratio < 1.6, `width over height is ${ratio.toFixed(2)}`);
});

test('should_draw_the_composition_root_note_when_the_model_has_it', async () => {
  const { scene } = await result;

  assert.ok(scene.nodes.some((n) => n.id === 'note:composition-root'));
});

test('should_keep_every_chip_in_its_ring_on_a_line_and_off_every_other_arrow_when_the_layers_diagram_is_drawn', () => {
  const model = JSON.parse(fs.readFileSync(path.join(ROOT, 'docs/diagrams/class-model.json'), 'utf8'));

  const fig = layersFigure(model);

  assert.deepEqual([...chipsOutsideRing(fig), ...linesThroughChips(fig), ...floatingChips(fig)], []);
});

test('should_draw_every_technology_line_short_when_the_layers_diagram_is_drawn', () => {
  const model = JSON.parse(fs.readFileSync(path.join(ROOT, 'docs/diagrams/class-model.json'), 'utf8'));

  const fig = layersFigure(model);

  const length = (a) => a.points.slice(1).reduce((sum, p, i) => sum + Math.hypot(p.x - a.points[i].x, p.y - a.points[i].y), 0);
  const long = fig.items.filter((it) => it.type === 'arrow' && it.kind === 'uses' && length(it) > 250).map((it) => it.ends.join(' → '));
  assert.deepEqual(long, []);
});
