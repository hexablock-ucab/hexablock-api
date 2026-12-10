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
