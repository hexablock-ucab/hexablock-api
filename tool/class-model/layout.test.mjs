import test from 'node:test';
import assert from 'node:assert/strict';
import { removeJogs } from './layout.mjs';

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
