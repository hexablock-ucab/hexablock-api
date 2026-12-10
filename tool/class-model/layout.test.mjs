import test from 'node:test';
import assert from 'node:assert/strict';
import { removeJogs, shortEnds, clearEnds, sharedEnds, spreadEnds, labelsFarFromEnd } from './layout.mjs';

test('should_straighten_a_short_jog_when_it_sits_between_two_bends', () => {
  const route = [{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 50 }, { x: 106, y: 50 }, { x: 106, y: 100 }, { x: 200, y: 100 }];
  const out = removeJogs(route);
  assert.equal(out[2].x, out[3].x);
  assert.deepEqual(out[0], route[0]);
  assert.deepEqual(out.at(-1), route.at(-1));
});

test('should_straighten_a_short_jog_when_it_is_next_to_the_start', () => {
  const route = [{ x: 0, y: 0 }, { x: 0, y: 40 }, { x: 6, y: 40 }, { x: 6, y: 100 }, { x: 100, y: 100 }];
  const out = removeJogs(route);
  assert.equal(out[1].x, out[2].x);
  assert.deepEqual(out[0], route[0]);
  assert.deepEqual(out.at(-1), route.at(-1));
});

test('should_straighten_a_short_jog_when_it_is_next_to_the_end', () => {
  const route = [{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 60 }, { x: 106, y: 60 }, { x: 106, y: 100 }];
  const out = removeJogs(route);
  assert.equal(out[2].x, out[3].x);
  assert.deepEqual(out[0], route[0]);
  assert.deepEqual(out.at(-1), route.at(-1));
});

const node = (id, x, y, w = 200, h = 100) => ({ id, x, y, width: w, height: h, m: { box: { x: 0, y: 0, width: w, height: h } } });
const scene = (edges, nodes = [node('A', 0, 0), node('B', 0, 400)]) => ({ nodes, containers: [], edges: edges.map((e, i) => ({ id: `e${i}`, source: 'B', target: 'A', labels: [], ...e })) });

test('should_report_a_line_end_when_its_last_segment_is_shorter_than_the_marker', () => {
  const s = scene([{ points: [{ x: 100, y: 400 }, { x: 100, y: 200 }, { x: 60, y: 200 }, { x: 60, y: 108 }, { x: 50, y: 108 }, { x: 50, y: 100 }] }]);
  assert.deepEqual(shortEnds(s).map((x) => x.edge), ['e0']);
});

test('should_lengthen_the_last_segment_when_a_line_turns_just_before_its_marker', () => {
  const out = clearEnds([{ x: 100, y: 400 }, { x: 100, y: 250 }, { x: 50, y: 250 }, { x: 50, y: 108 }, { x: 80, y: 108 }, { x: 80, y: 100 }]);
  const [p, q] = [out.at(-1), out.at(-2)];
  assert.equal(p.x, q.x);
  assert.ok(Math.abs(p.y - q.y) >= 24);
  assert.deepEqual(out[0], { x: 100, y: 400 });
});

test('should_report_two_line_ends_when_they_meet_a_box_at_the_same_place', () => {
  const s = scene([{ points: [{ x: 100, y: 400 }, { x: 100, y: 100 }] }, { points: [{ x: 150, y: 400 }, { x: 150, y: 250 }, { x: 104, y: 250 }, { x: 104, y: 100 }] }]);
  assert.equal(sharedEnds(s).length, 1);
});

test('should_move_a_line_end_aside_when_two_ends_meet_a_box_at_the_same_place', () => {
  const s = scene([{ points: [{ x: 100, y: 400 }, { x: 100, y: 100 }] }, { points: [{ x: 150, y: 400 }, { x: 150, y: 250 }, { x: 104, y: 250 }, { x: 104, y: 100 }] }]);
  spreadEnds(s);
  assert.equal(sharedEnds(s).length, 0);
  assert.equal(s.edges[1].points.at(-1).y, 100);
  assert.equal(s.edges[1].points.at(-1).x, s.edges[1].points.at(-2).x);
});

test('should_report_a_label_when_it_lies_far_from_the_end_it_names', () => {
  const s = scene([{ points: [{ x: 100, y: 400 }, { x: 100, y: 100 }], labels: [{ text: 'role 1', where: 'head', x: 106, y: 360, width: 40, height: 14 }] }]);
  assert.deepEqual(labelsFarFromEnd(s).map((x) => x.label), ['role 1']);
});
