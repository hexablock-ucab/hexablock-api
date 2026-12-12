import test from 'node:test';
import assert from 'node:assert/strict';
import { titlesOnRing } from './figures.mjs';

const fig = (x, y) => ({ items: [{ type: 'ellipse', id: 'ring-tests', cx: 0, cy: 0, r: 1000 }, { type: 'text', role: 'sector-title', x, y, text: 'src/modules/accounts', size: 24, bold: true, anchor: 'middle' }] });

test('should_report_a_sector_title_when_the_outer_ring_crosses_it', () => {
  assert.deepEqual(titlesOnRing(fig(1046, 8)), ['src/modules/accounts']);
});

test('should_accept_a_sector_title_when_it_lies_wholly_outside_the_outer_ring', () => {
  assert.deepEqual(titlesOnRing(fig(0, -1046)), []);
});

import { floatingChips, linesThroughChips } from './figures.mjs';

const chip = (id, x, y) => ({ type: 'chip', id, text: id, x, y, w: 40, h: 20 });

test('should_report_a_box_when_no_line_reaches_it', () => {
  const items = [chip('A', 0, 0), chip('B', 100, 0), chip('C', 200, 0), { type: 'arrow', ends: ['A', 'B'], points: [{ x: 40, y: 10 }, { x: 100, y: 10 }] }];
  assert.deepEqual(floatingChips({ items }), ['C']);
});

test('should_accept_a_diagram_when_every_box_has_a_line', () => {
  const items = [chip('A', 0, 0), chip('B', 100, 0), { type: 'arrow', ends: ['A', 'B'], points: [{ x: 40, y: 10 }, { x: 100, y: 10 }] }];
  assert.deepEqual(floatingChips({ items }), []);
});

test('should_report_a_line_when_a_bend_of_its_route_crosses_a_third_box', () => {
  const items = [chip('A', 0, 0), chip('B', 200, 100), chip('C', 90, 40), { type: 'arrow', ends: ['A', 'B'], points: [{ x: 40, y: 10 }, { x: 110, y: 10 }, { x: 110, y: 110 }, { x: 200, y: 110 }] }];
  assert.deepEqual(linesThroughChips({ items }), ['C crossed by an arrow (A → B)']);
});
