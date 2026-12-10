// Behavior tests for tool/simulate-sort.mjs: the tray draws what the client's SORT-8 generator
// draws (the shared test vector of hexablock-app docs/domain-model.md §9), and every stored
// Hexa Sort level can be won within its 3-star threshold by the greedy player, and the
// stored thresholds are the ones the simulation suggests with the tray of three stacks (SORT-6).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { TRAY_SLOTS, drawStack, mulberry32, play, refillTray, suggestThresholds } from '../simulate-sort.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const sortLevels = path.join(root, 'levels', 'hexa-sort');

test('should_give_the_shared_test_vector_when_the_generator_is_seeded_with_0_and_1001', () => {
  const zero = mulberry32(0);
  const thousand = mulberry32(1001);

  const first = Array.from({ length: 5 }, () => zero());
  const second = Array.from({ length: 5 }, () => thousand());

  assert.deepEqual(first, [1144304738, 1416247, 958946056, 627933444, 2007157716]);
  assert.equal(zero.state(), 567894473);
  assert.deepEqual(second, [606341916, 1148489751, 477154826, 1429770400, 2821583145]);
  assert.equal(thousand.state(), 567895474);
});

test('should_draw_the_stacks_of_the_shared_test_vector_when_the_tray_is_the_schema_example', () => {
  const example = JSON.parse(readFileSync(path.join(root, 'docs', 'schemas', 'examples', 'hexa-sort-001.json'), 'utf8'));
  const { tray } = example.payload;
  const next = mulberry32(tray.seed);

  const stacks = Array.from({ length: 3 }, () => drawStack(next, tray).map((i) => tray.colors[i]));

  assert.deepEqual(stacks, [['red'], ['cyan', 'red', 'red'], ['cyan', 'red']]);
  assert.equal(next.state(), 3599191430);
});

test('should_win_within_the_3_star_threshold_when_the_greedy_player_plays_the_seed_of_each_level', () => {
  const files = readdirSync(sortLevels).filter((f) => f.endsWith('.json'));

  const losses = files
    .map((file) => JSON.parse(readFileSync(path.join(sortLevels, file), 'utf8')))
    .map((level) => ({ id: level.levelId, limit: level.payload.moveThresholds[1], result: play(level, level.payload.tray.seed) }))
    .filter(({ limit, result }) => !result.won || result.moves > limit);

  assert.equal(files.length, 10);
  assert.deepEqual(losses, []);
});

test('should_offer_the_three_stacks_of_the_shared_test_vector_when_the_tray_is_refilled', () => {
  const example = JSON.parse(readFileSync(path.join(root, 'docs', 'schemas', 'examples', 'hexa-sort-001.json'), 'utf8'));
  const { tray } = example.payload;
  const next = mulberry32(tray.seed);

  const offered = refillTray(next, tray).map((stack) => stack.map((i) => tray.colors[i]));

  assert.equal(TRAY_SLOTS, 3);
  assert.deepEqual(offered, [['red'], ['cyan', 'red', 'red'], ['cyan', 'red']]);
});

test('should_suggest_the_stored_thresholds_when_the_simulation_runs_again', () => {
  const levels = readdirSync(sortLevels)
    .filter((f) => f.endsWith('.json'))
    .map((file) => JSON.parse(readFileSync(path.join(sortLevels, file), 'utf8')));

  const differences = levels
    .map((level) => ({ id: level.levelId, stored: level.payload.moveThresholds, suggested: suggestThresholds(level).thresholds }))
    .filter(({ stored, suggested }) => stored.join() !== suggested.join());

  assert.deepEqual(differences, []);
});

test('should_win_at_least_three_games_in_four_when_the_greedy_player_plays_each_level', () => {
  const levels = readdirSync(sortLevels)
    .filter((f) => f.endsWith('.json'))
    .map((file) => JSON.parse(readFileSync(path.join(sortLevels, file), 'utf8')));

  const hard = levels.map((level) => ({ id: level.levelId, winRate: suggestThresholds(level).winRate })).filter(({ winRate }) => winRate < 0.75);

  assert.deepEqual(hard, []);
});
