import test from 'node:test';
import assert from 'node:assert/strict';
import { umlType, relationLabels, RELATION, measureClass, renderClass, renderRelation } from './uml.mjs';

test('should_write_the_type_without_typescript_syntax_when_a_type_is_normalized', () => {
  const written = [
    'readonly RankingCriterion[] | undefined',
    'Promise<ReadonlyMap<string, GameId>>',
    'Readonly<Record<string, number>>',
    '(existing: PlayerProgress) => PlayerProgress',
    'IUseCase< FindLevelIdsOfGameInput, readonly LevelId[] >',
    '{ a: number; b: string }',
  ].map(umlType);

  assert.deepEqual(written, ['RankingCriterion[]', 'Promise<Map<string, GameId>>', 'Record<string, number>', '(PlayerProgress) → PlayerProgress', 'IUseCase<FindLevelIdsOfGameInput, LevelId[]>', 'object']);
});

test('should_draw_no_arrowhead_and_only_the_multiplicity_at_the_part_when_the_relation_is_a_composition', () => {
  const labels = relationLabels({ type: 'composition', target: 'Email', role: 'accountEmail', multiplicity: '1' });

  assert.equal(RELATION.composition.end, null);
  assert.equal(RELATION.aggregation.end, null);
  assert.deepEqual(labels.map((l) => l.text), ['1']);
});

test('should_label_a_bind_at_the_start_of_its_line_when_the_relation_binds_a_template', () => {
  const labels = relationLabels({ type: 'bind', target: 'IUseCase', bindings: [{ parameter: 'TInput', argument: 'A' }, { parameter: 'TOutput', argument: 'readonly B[]' }] });

  assert.deepEqual(labels.map((l) => [l.where, l.text]), [['tail', '«bind» <TInput = A, TOutput = B[]>']]);
});

test('should_underline_every_line_of_a_static_operation_when_its_signature_wraps', () => {
  const c = {
    name: 'GameId', kind: 'class', stereotypes: [], layer: 'domain', port: null, typeParameters: [], attributes: [], literals: [], relations: [], patterns: [],
    operations: [{ name: 'create', parameters: [{ name: 'value', type: 'string' }, { name: 'field', type: 'string' }, { name: 'somethingLonger', type: 'AVeryLongTypeNameToForceWrapping' }], returns: 'GameId', visibility: 'public', static: true, abstract: false, kind: 'query', exceptions: ['ValidationError'] }],
  };
  const m = measureClass(c);
  const lines = m.compartments.flat().filter((l) => l.static);

  const svg = renderClass(c, m, 0, 0);

  assert.ok(lines.length > 1);
  assert.equal((svg.match(/text-decoration="underline"/g) || []).length, lines.length);
});

test('should_align_the_dashes_of_two_lines_when_they_share_the_run_into_their_target', () => {
  const rel = { type: 'realization', target: 'T' };
  const offsetOf = (svg) => Number((/stroke-dashoffset="([^"]+)"/.exec(svg) || [, 'NaN'])[1]);
  const a = renderRelation(rel, [{ x: 0, y: 0 }, { x: 0, y: 103 }], []);
  const b = renderRelation(rel, [{ x: 50, y: 0 }, { x: 50, y: 7 }, { x: 0, y: 7 }, { x: 0, y: 103 }], []);
  const phaseAtEnd = (svg, length) => (((length + offsetOf(svg)) % 10) + 10) % 10;
  assert.equal(phaseAtEnd(a, 103), 0);
  assert.equal(phaseAtEnd(b, 153), 0);
});
