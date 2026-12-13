#!/usr/bin/env node
/**
 * Hexa Sort simulator used to set the move thresholds of the levels in levels/hexa-sort/.
 *
 * - The tray follows SORT-8 exactly as the client draws it (hexablock-app docs/domain-model.md §9):
 *   Mulberry32 seeded with the level's seed, `nextBelow` with rejection of the biased tail,
 *   the stack size first, then each tile's color, bottom tile first.
 * - The tray offers three stacks at a time (SORT-6): the first three are drawn in slot order; a used
 *   slot stays empty until the three are used, and then three more are drawn, as in Hexa Lines (FR-31).
 * - The board follows SORT-1 to SORT-5 of docs/game-rules.md, with a greedy player that tries
 *   every offered stack on every empty cell and keeps the best result. It sets thresholds; it is
 *   not the game engine.
 *
 * Usage: node tool/simulate-sort.mjs [games per level, default 400]
 * Prints, per level, the greedy win rate, the median and 70th percentile of the winning games,
 * the thresholds they suggest, the result of the level's stored seed and, when that seed is not
 * won within the suggested 3★ threshold, the first seed after it that is.
 */
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const TWO_32 = 4294967296;

/** Mulberry32 (Tommy Ettinger, 2017, CC0). Returns a function giving the next 32-bit output. */
export function mulberry32(seed) {
  let state = seed >>> 0;
  const next = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return (t ^ (t >>> 14)) >>> 0;
  };
  next.state = () => state;
  return next;
}

/** A value in [0, bound) without modulo bias: draws again while the value is in the biased tail. */
export function nextBelow(next, bound) {
  const limit = Math.floor(TWO_32 / bound) * bound;
  for (;;) {
    const value = next();
    if (value < limit) return value % bound;
  }
}

/** SORT-8: one stack as color indexes, bottom first. */
export function drawStack(next, { colors, stackSize: { min, max } }) {
  const size = min + nextBelow(next, max - min + 1);
  return Array.from({ length: size }, () => nextBelow(next, colors.length));
}

/** The stacks the tray offers at once (SORT-6 of the app). */
export const TRAY_SLOTS = 3;

/** SORT-6: a full tray, slot 0 first. */
export function refillTray(next, tray) {
  return Array.from({ length: TRAY_SLOTS }, () => drawStack(next, tray));
}

const DIRECTIONS = [[1, 0], [1, -1], [0, -1], [-1, 0], [-1, 1], [0, 1]];

// Cells of a regular hexagon in a fixed order (by r, then q), with their neighbors as indexes.
function board(radius) {
  const cells = [];
  for (let r = -radius; r <= radius; r++) {
    for (let q = -radius; q <= radius; q++) if (Math.abs(q + r) <= radius) cells.push([q, r]);
  }
  const index = new Map(cells.map((cell, i) => [cell.join(), i]));
  const neighbors = cells.map(([q, r]) =>
    DIRECTIONS.map(([dq, dr]) => index.get([q + dq, r + dr].join())).filter((i) => i !== undefined));
  return { size: cells.length, neighbors };
}

const top = (stack) => stack[stack.length - 1];
const topBlock = (stack) => {
  let k = 0;
  while (k < stack.length && stack[stack.length - 1 - k] === top(stack)) k++;
  return k;
};

// Places a stack and runs the cascade (SORT-2 to SORT-4). Changes `stacks`; returns the blocks removed.
function place(b, stacks, cell, stack) {
  stacks[cell] = [...stack];
  let last = cell;
  let removed = 0;
  const removeIfFull = (c) => {
    const k = topBlock(stacks[c]);
    if (k >= 10) {
      stacks[c].length -= k;
      removed++;
    }
  };
  removeIfFull(cell);
  for (;;) {
    const pairs = [];
    for (let a = 0; a < b.size; a++) {
      if (!stacks[a].length) continue;
      for (const n of b.neighbors[a]) if (n > a && stacks[n].length && top(stacks[a]) === top(stacks[n])) pairs.push([a, n]);
    }
    if (!pairs.length) return removed;
    const touching = pairs.filter(([a, n]) => a === last || n === last);
    const [a, n] = touching.length
      ? touching
          .map(([x, y]) => (x === last ? [x, y] : [y, x]))
          .sort((p, q) => topBlock(stacks[p[1]]) - topBlock(stacks[q[1]]) || p[1] - q[1])[0]
      : pairs.sort((p, q) => p[0] - q[0] || p[1] - q[1])[0];
    const ka = topBlock(stacks[a]);
    const kn = topBlock(stacks[n]);
    let destination;
    if (ka !== kn) destination = ka > kn ? a : n;
    else if (a === last || n === last) destination = last;
    else destination = Math.min(a, n);
    const source = destination === a ? n : a;
    const moved = stacks[source].splice(stacks[source].length - topBlock(stacks[source]));
    stacks[destination].push(...moved);
    last = destination;
    removeIfFull(destination);
  }
}

function value(stacks, removed) {
  let empty = 0;
  let blocks = 0;
  let buried = 0;
  for (const stack of stacks) {
    if (!stack.length) {
      empty++;
      continue;
    }
    const k = topBlock(stack);
    blocks += k * k;
    buried += stack.length - k;
  }
  return removed * 10000 + empty * 40 + blocks * 2 - buried * 3;
}

/** Plays one level greedily with a seed; returns { won, moves }. */
export function play(level, seed, maxMoves = 300) {
  const b = board(level.board.shape.radius);
  const next = mulberry32(seed);
  const stacks = Array.from({ length: b.size }, () => []);
  let tray = [];
  let removed = 0;
  for (let moves = 1; moves <= maxMoves; moves++) {
    if (!tray.some(Boolean)) tray = refillTray(next, level.payload.tray);
    let best = null;
    tray.forEach((stack, slot) => {
      if (!stack) return;
      for (let cell = 0; cell < b.size; cell++) {
        if (stacks[cell].length) continue;
        const copy = stacks.map((s) => [...s]);
        const score = value(copy, place(b, copy, cell, stack));
        if (!best || score > best.score) best = { slot, cell, score };
      }
    });
    if (!best) return { won: false, moves: moves - 1 };
    removed += place(b, stacks, best.cell, tray[best.slot]);
    tray[best.slot] = null;
    if (removed >= level.payload.goal) return { won: true, moves };
    if (stacks.every((s) => s.length)) return { won: false, moves };
  }
  return { won: false, moves: maxMoves };
}

/**
 * Thresholds from `games` greedy games on calibration seeds (not the level's seed):
 * 3★ is the median moves of the won games; 2★ is 1.3 × the 70th percentile, at least 3★ + 2.
 */
export function suggestThresholds(level, games = 400) {
  const wins = [];
  for (let i = 0; i < games; i++) {
    const result = play(level, 90000 + 1000 * level.number + i);
    if (result.won) wins.push(result.moves);
  }
  wins.sort((x, y) => x - y);
  const at = (q) => wins[Math.floor(q * wins.length)];
  const third = at(0.5);
  return { winRate: wins.length / games, median: third, p70: at(0.7), thresholds: [Math.max(third + 2, Math.ceil(at(0.7) * 1.3)), third] };
}

/**
 * The level's seed when the greedy player wins it within `limit` moves (the 3★ threshold);
 * otherwise the first seed after it, not in `taken` (the seeds of the other levels), that does,
 * so the search is reproducible and every level keeps its own seed.
 */
export function seedWithin(level, limit, taken = new Set()) {
  for (let seed = level.payload.tray.seed; ; seed++) {
    if (seed !== level.payload.tray.seed && taken.has(seed)) continue;
    const result = play(level, seed);
    if (result.won && result.moves <= limit) return seed;
  }
}

function main(args) {
  const games = Number(args[0] ?? 400);
  const folder = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'levels', 'hexa-sort');
  const levels = readdirSync(folder)
    .filter((f) => f.endsWith('.json'))
    .sort()
    .map((file) => JSON.parse(readFileSync(path.join(folder, file), 'utf8')));
  const seeds = new Set(levels.map((level) => level.payload.tray.seed));
  for (const level of levels) {
    const s = suggestThresholds(level, games);
    const stored = play(level, level.payload.tray.seed);
    const seed = seedWithin(level, s.thresholds[1], seeds);
    seeds.add(seed); // levels are searched in order, so a later level never takes this seed
    console.log(
      `${level.levelId}: greedy wins ${Math.round(100 * s.winRate)}%, moves p50 ${s.median} p70 ${s.p70}, ` +
        `suggests [${s.thresholds.join(', ')}], stored [${level.payload.moveThresholds.join(', ')}]; ` +
        `seed ${level.payload.tray.seed}: ${stored.won ? `won in ${stored.moves}` : 'lost'}` +
        (seed === level.payload.tray.seed ? '' : `; first seed won within 3★: ${seed}`),
    );
  }
  return 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) process.exitCode = main(process.argv.slice(2));
