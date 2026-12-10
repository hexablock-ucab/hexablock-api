/**
 * The Clean Architecture layers diagram (assignment §4.2), built from the class model.
 *
 * A "figure" is a flat list of shapes (circles, chips, text, arrows) that one function draws as
 * SVG and another (drawio.mjs) writes as an editable draw.io file, so the image and its source
 * show the same thing. Decision 10 of the 2026-12-01 diagram corrections: four concentric layers
 * with the main classes named and stereotyped, the ports and their adapters between the rings,
 * dependency arrows to the center, a legend layer → color, and the tests as a green outer ring.
 */
import { STYLE, FONT_FAMILY, esc, r2, textWidth } from './uml.mjs';

// ------------------------------------------------------------------ the figure model and its SVG

function arrowHead(item) {
  const pts = item.points;
  const a = pts[pts.length - 2];
  const b = pts[pts.length - 1];
  const ang = Math.atan2(b.y - a.y, b.x - a.x);
  const len = item.head === 'triangle' ? 16 : 14;
  const half = item.head === 'triangle' ? 8 : 7;
  const p1 = { x: b.x - len * Math.cos(ang) + half * Math.sin(ang), y: b.y - len * Math.sin(ang) - half * Math.cos(ang) };
  const p2 = { x: b.x - len * Math.cos(ang) - half * Math.sin(ang), y: b.y - len * Math.sin(ang) + half * Math.cos(ang) };
  if (item.head === 'triangle') return `<path d="M${r2(b.x)},${r2(b.y)} L${r2(p1.x)},${r2(p1.y)} L${r2(p2.x)},${r2(p2.y)} z" fill="#FFFFFF" stroke="${item.color}" stroke-width="${item.width || 1.4}"/>`;
  if (item.head === 'filled') return `<path d="M${r2(b.x)},${r2(b.y)} L${r2(p1.x)},${r2(p1.y)} L${r2(p2.x)},${r2(p2.y)} z" fill="${item.color}" stroke="${item.color}"/>`;
  return `<path d="M${r2(p1.x)},${r2(p1.y)} L${r2(b.x)},${r2(b.y)} L${r2(p2.x)},${r2(p2.y)}" fill="none" stroke="${item.color}" stroke-width="${item.width || 1.4}"/>`;
}

function textSvg(t) {
  const attrs = [`x="${r2(t.x)}"`, `y="${r2(t.y)}"`, `font-size="${t.size || 12}"`];
  if (t.bold) attrs.push('font-weight="bold"');
  if (t.italic) attrs.push('font-style="italic"');
  if (t.anchor && t.anchor !== 'start') attrs.push(`text-anchor="${t.anchor}"`);
  attrs.push(`fill="${t.fill || '#1A1A1A'}"`);
  return `<text ${attrs.join(' ')}>${esc(t.text)}</text>`;
}

/** The SVG of a figure. */
export function renderFigureSvg(fig) {
  const out = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${fig.width}" height="${fig.height}" viewBox="0 0 ${fig.width} ${fig.height}" font-family="${FONT_FAMILY.replace(/"/g, "'")}" font-size="12">`,
    `<rect width="${fig.width}" height="${fig.height}" fill="#FFFFFF"/>`,
  ];
  for (const it of fig.items) {
    const dash = it.dashed ? ' stroke-dasharray="8 5"' : '';
    if (it.type === 'ellipse') out.push(`<circle cx="${r2(it.cx)}" cy="${r2(it.cy)}" r="${r2(it.r)}" fill="${it.fill}" stroke="${it.stroke}" stroke-width="${it.strokeWidth || 2}"${dash}/>`);
    else if (it.type === 'rect' || it.type === 'chip') {
      out.push(`<rect x="${r2(it.x)}" y="${r2(it.y)}" width="${r2(it.w)}" height="${r2(it.h)}" rx="${it.rx ?? 6}" fill="${it.fill}" stroke="${it.stroke}" stroke-width="${it.strokeWidth || 1.2}"${dash}/>`);
      if (it.type === 'chip') {
        const size = it.size || 12;
        if (it.lines) {
          it.lines.forEach((t, i) => out.push(textSvg({ x: it.x + it.w / 2, y: it.y + 8 + (i + 1) * (size + 3) - 3, text: t, size, anchor: 'middle', fill: it.color })));
        } else if (it.sub) {
          out.push(textSvg({ x: it.x + it.w / 2, y: it.y + size + 1, text: it.sub, size: size - 3, anchor: 'middle', fill: it.color }));
          out.push(textSvg({ x: it.x + it.w / 2, y: it.y + 2 * size + 8, text: it.text, size, bold: it.bold, anchor: 'middle', fill: it.color }));
        } else out.push(textSvg({ x: it.x + it.w / 2, y: it.y + it.h / 2 + size * 0.36, text: it.text, size, bold: it.bold, anchor: 'middle', fill: it.color }));
      }
    } else if (it.type === 'text') out.push(textSvg(it));
    else if (it.type === 'arrow') {
      const d = it.points.map((p, i) => `${i ? 'L' : 'M'}${r2(p.x)},${r2(p.y)}`).join(' ');
      out.push(`<path d="${d}" fill="none" stroke="${it.color}" stroke-width="${it.width || 1.4}"${it.dashed ? ' stroke-dasharray="7 5"' : ''}/>`);
      if (it.head) out.push(arrowHead(it));
    }
  }
  out.push('</svg>');
  return out.join('\n');
}

// ------------------------------------------------------------------ §4.2 the Clean Architecture layers

const RING = {
  domain: { fill: STYLE.domain.fill, stroke: STYLE.domain.stroke, text: STYLE.domain.text, title: 'Entities (domain)' },
  application: { fill: STYLE.application.fill, stroke: STYLE.application.stroke, text: STYLE.application.text, title: 'Use cases (application)' },
  adapters: { fill: '#D9E8FA', stroke: '#2F6DB5', text: '#163D6B', title: 'Interface adapters' },
  frameworks: { fill: '#B9D2F1', stroke: '#1F4F8F', text: '#102F57', title: 'Frameworks and drivers' },
  tests: { fill: '#E3F4E6', stroke: '#3C8D50', text: '#1F5A2E', title: 'Tests' },
  port: { fill: '#9ED6AE', stroke: '#1E6B3A', text: '#0E3B1E' },
};
const R = { domain: 980, application: 1640, adapters: 2520, frameworks: 2920, tests: 3200 };
const INNER = { domain: 70, application: R.domain, adapters: R.application, frameworks: R.adapters, tests: R.frameworks };

/** The kinds of tests around the system (AGENTS.md §5); the outer ring. */
export const TEST_KINDS = [
  'Unit tests of the aggregates and value objects', 'Use case tests with hand-written fakes',
  'Aspect tests around a stub use case', 'Integration tests on PGlite (in-memory PostgreSQL)',
  'Endpoint tests with supertest', 'Contract tests against docs/openapi.yaml',
];
/** Where the kinds of tests sit on their ring (degrees), away from the sector borders and titles. */
const TEST_ANGLES = [250, 290, 340, 20, 160, 200];
/** The technologies of the outermost layer (ADR-0002), in the sector of the module that uses them. */
export const TECHNOLOGIES = { shared: ['NestJS', 'Prisma', 'PostgreSQL', 'Render'], accounts: ['argon2', 'jsonwebtoken'], levels: [], progress: [] };
/** The composition root: the Nest modules and main.ts (excluded from the class diagram, drawn here). */
export const COMPOSITION = { shared: ['AppModule · main.ts', 'SharedModule'], accounts: ['AccountsModule'], levels: ['LevelsModule'], progress: ['ProgressModule'] };

/** Sectors, clockwise from the top: one per module (angles in degrees, 0 = right, 90 = down). */
const SECTORS = [
  { module: 'shared', from: 225, to: 315, reserved: [[259, 281]] },
  { module: 'progress', from: 315, to: 405 },
  { module: 'levels', from: 45, to: 135 },
  { module: 'accounts', from: 135, to: 225 },
];
const rad = (deg) => (deg * Math.PI) / 180;
const CHIP_H = 54;
const FONT = 17;

function chip(text, sub, ring, { fill = '#FFFFFF', bold = true } = {}) {
  const w = Math.ceil(Math.max(textWidth(text, FONT, bold), sub ? textWidth(sub, FONT - 3) : 0)) + 26;
  return { text, sub, w, h: sub ? CHIP_H : 34, fill, stroke: RING[ring].stroke, color: RING[ring].text, bold, ring };
}

/**
 * Places chips on arcs inside one ring and one sector, from the outer edge inward. A chip may ask
 * for an angle (`at`, to sit in line with the port it realizes); the rest fill the free room.
 * Returns the chips that did not fit (none, if the radii are right).
 */
/** The extent of a chip along the radius and along the arc, at the angle `ang` (radians). */
const extent = (c, ang) => ({ r: Math.abs(c.w * Math.cos(ang)) + Math.abs(c.h * Math.sin(ang)), t: Math.abs(c.w * Math.sin(ang)) + Math.abs(c.h * Math.cos(ang)) });

/**
 * Places chips on arcs inside one sector, between the radii `outer` and `inner`, from the outer
 * edge inward. A chip may ask for an angle (`at`, to sit in line with the port it realizes).
 * Extents follow the angle: in the side sectors a chip is wide along the radius, so rows are far
 * apart and chips stack along the arc. Throws if the chips do not fit.
 */
function placeInSector(items, cx, cy, chips, sector, { outer, inner, reserved = [] }) {
  let rest = [...chips];
  const placed = [];
  const gap = 18;
  let edge = outer; // the outer edge of the next row
  // The angles of the arrows that leave chips of outer rows towards their port: an inner row keeps them free.
  const arrows = [];
  while (rest.length) {
    // The row's radius: its widest chip (along the radius, anywhere in the sector) touches `edge`.
    const worst = (c) => Math.max(...[sector.from, (sector.from + sector.to) / 2, sector.to].map((d) => extent(c, rad(d)).r));
    const depth = Math.max(...rest.slice(0, 6).map(worst));
    const r = edge - depth / 2;
    if (r - depth / 2 < inner) break;
    const row = [];
    // Keep clear of the sector borders, where the Dependency Rule arrows run.
    let s = rad(sector.from) * r + 60;
    const hi = rad(sector.to) * r - 60;
    const free = (s0, s1) => reserved.every(([a0, a1]) => s1 <= rad(a0) * r || s0 >= rad(a1) * r) && arrows.every((a) => s1 <= a * r - 14 || s0 >= a * r + 14);
    for (const c of rest) {
      if (worst(c) > depth + 0.5) break;
      const tw = (at) => extent(c, at / r).t + gap;
      let start = c.at !== undefined ? Math.max(s, rad(c.at) * r - tw(rad(c.at) * r) / 2) : s;
      while (!free(start, start + tw(start)) && start < hi) start += 6;
      if (start + tw(start) > hi) break;
      row.push({ c, center: start + tw(start) / 2 });
      s = start + tw(start);
    }
    if (!row.length) break;
    rest = rest.slice(row.length);
    const shift = row.every((x) => x.c.at === undefined) && !reserved.length && !arrows.length ? (hi - s) / 2 : 0;
    for (const { c, center } of row) {
      const ang = (center + shift) / r;
      const it = { type: 'chip', x: cx + r * Math.cos(ang) - c.w / 2, y: cy + r * Math.sin(ang) - c.h / 2, w: c.w, h: c.h, text: c.text, sub: c.sub, size: FONT, bold: c.bold, fill: c.fill, stroke: c.stroke, color: c.color, id: c.id, ring: c.ring };
      items.push(it);
      placed.push(it);
      if (c.port) arrows.push(ang);
    }
    edge = r - depth / 2 - gap;
  }
  if (rest.length) throw new Error(`layers diagram: ${rest.length} chips do not fit in ${sector.module} between r=${inner} and r=${outer}: ${rest.map((c) => c.text).join(', ')}`);
  return { placed };
}

/** Chips that overlap each other (the generator fails on any). */
export function overlappingChips(fig) {
  const chips = fig.items.filter((it) => it.type === 'chip');
  const out = [];
  for (let i = 0; i < chips.length; i++) {
    for (let j = i + 1; j < chips.length; j++) {
      const a = chips[i];
      const b = chips[j];
      if (a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h) out.push(`${a.text} / ${b.text}`);
    }
  }
  return out;
}

const stereotypeOf = (c) => (c.port ? `«interface» ${c.port} port` : c.stereotypes[0] ? `«${c.stereotypes[0]}»` : c.kind === 'interface' ? '«interface»' : '');

/** The four concentric layers with the classes of each module in its sector. */
export function layersFigure(model, { title = 'Clean Architecture layers' } = {}) {
  const classes = model.classes.filter((c) => !c.stereotypes.includes('Error'));
  const items = [];
  const legendW = 760;
  const cx = R.tests + 360;
  const cy = R.tests + 170;
  const width = Math.ceil(cx + R.tests + 360 + legendW);
  const height = Math.ceil(cy + R.tests + 90);
  items.push({ type: 'text', x: 40, y: 58, text: title, size: 34, bold: true });
  items.push({ type: 'text', x: 40, y: 92, text: 'Generated from docs/diagrams/class-model.json. Each sector is a module; every dependency points to the center (the Dependency Rule).', size: 16, fill: '#555555' });
  for (const ring of ['tests', 'frameworks', 'adapters', 'application', 'domain']) items.push({ type: 'ellipse', cx, cy, r: R[ring], fill: RING[ring].fill, stroke: RING[ring].stroke, strokeWidth: 3, id: `ring-${ring}` });
  // Sector borders: arrows from the outer edge to the domain, the direction of every dependency.
  for (const s of SECTORS) {
    const a = rad(s.from);
    items.push({ type: 'arrow', points: [{ x: cx + R.tests * Math.cos(a), y: cy + R.tests * Math.sin(a) }, { x: cx + (R.domain - 8) * Math.cos(a), y: cy + (R.domain - 8) * Math.sin(a) }], color: '#5A5A5A', width: 2.2, dashed: true, head: 'filled' });
  }
  // Ring titles, along the top-left border arrow; module names outside the rings.
  for (const ring of ['tests', 'frameworks', 'adapters', 'application', 'domain']) {
    const rr = ring === 'domain' ? R.domain - 40 : ring === 'application' ? R[ring] - 58 : R[ring] - 22;
    items.push({ type: 'text', x: cx, y: cy - rr + 6, text: RING[ring].title, size: 22, bold: true, anchor: 'middle', fill: RING[ring].text });
  }
  for (const s of SECTORS) {
    const a = rad((s.from + s.to) / 2);
    const label = s.module === 'shared' ? 'src/shared' : `src/modules/${s.module}`;
    // Far enough out that the whole title clears the ring: half its extent along the radius, plus a gap.
    const reach = R.tests + 24 + Math.abs(Math.cos(a)) * (textWidth(label, 24, true) / 2) + Math.abs(Math.sin(a)) * 16;
    items.push({ type: 'text', role: 'sector-title', x: cx + reach * Math.cos(a), y: cy + reach * Math.sin(a) + 8, text: label, size: 24, bold: true, anchor: 'middle', fill: '#333333' });
  }

  const of = (module, layer, filter = () => true) => classes.filter((c) => c.scope === module && c.layer === layer && filter(c));
  const chipOf = (c, ring) => ({ ...chip(c.name, stereotypeOf(c), ring), id: c.name });
  const ports = (module) => of(module, 'application', (c) => !!c.port);
  const realizers = (port) => classes.filter((c) => (c.layer === 'adapters' || c.layer === 'frameworks') && c.relations.some((r) => r.type === 'realization' && r.target === port.name));
  const lines = [];
  for (const s of SECTORS) {
    const m = s.module;
    // Domain: aggregate roots and entities first, then the rest.
    const rank = (c) => (c.stereotypes.includes('AggregateRoot') ? 0 : c.stereotypes.includes('Entity') ? 1 : c.kind === 'interface' ? 3 : 2);
    placeInSector(items, cx, cy, of(m, 'domain').sort((a, b) => rank(a) - rank(b)).map((c) => chipOf(c, 'domain')), s, { outer: R.domain - 60, inner: 90, reserved: s.reserved || [] });
    // Ports, on the border between the use cases and the adapters.
    const ps = ports(m);
    const pChips = ps.map((p) => ({ ...chip(`${p.port === 'input' ? '◄' : '►'} ${p.name}`, null, 'adapters', { fill: RING.port.fill }), stroke: RING.port.stroke, color: RING.port.text, id: p.name }));
    const span = s.to - s.from - 14;
    pChips.forEach((p, i) => {
      let deg = s.from + 7 + ((i + 0.5) * span) / pChips.length;
      for (const [a0, a1] of s.reserved || []) if (deg > a0 - 4 && deg < a1 + 4) deg = deg < (a0 + a1) / 2 ? a0 - 4 : a1 + 4;
      p.deg = deg;
      const r = R.application;
      items.push({ type: 'chip', x: cx + r * Math.cos(rad(deg)) - p.w / 2, y: cy + r * Math.sin(rad(deg)) - p.h / 2, w: p.w, h: p.h, text: p.text, size: FONT, bold: true, fill: p.fill, stroke: p.stroke, color: p.color, id: p.id });
    });
    const portDepth = pChips.length ? Math.max(...pChips.map((p) => extent(p, rad(p.deg)).r)) : 0;
    // Application: aspects first in the shared sector, then use cases and models.
    const appRank = (c) => (c.stereotypes.includes('Aspect') ? 0 : c.stereotypes.includes('UseCase') ? 1 : 2);
    placeInSector(items, cx, cy, of(m, 'application', (c) => !c.port).sort((a, b) => appRank(a) - appRank(b)).map((c) => chipOf(c, 'application')), s, { outer: R.application - portDepth / 2 - 30, inner: R.domain + 24, reserved: s.reserved || [] });
    // Adapters that realize a port sit in line with it; the frameworks ones leave their line free.
    const deg = new Map(pChips.map((p) => [p.id, p.deg]));
    const fwRealizers = of(m, 'frameworks', (c) => c.relations.some((r) => r.type === 'realization' && deg.has(r.target)));
    const reserved = [...(s.reserved || []), ...fwRealizers.map((c) => { const d = deg.get(c.relations.find((r) => r.type === 'realization' && deg.has(r.target)).target); return [d - 2.2, d + 2.2]; })];
    const ad = of(m, 'adapters');
    const adRank = (c) => { const r = c.relations.find((x) => x.type === 'realization' && deg.has(x.target)); return r ? deg.get(r.target) : 1e9; };
    const adChips = ad.sort((a, b) => adRank(a) - adRank(b)).map((c) => { const r = c.relations.find((x) => x.type === 'realization' && deg.has(x.target)); return { ...chipOf(c, 'adapters'), at: r ? deg.get(r.target) : undefined, port: r ? r.target : null }; });
    const adPlaced = placeInSector(items, cx, cy, adChips, s, { outer: R.adapters - 50, inner: R.application + portDepth / 2 + 24, reserved }).placed;
    const fwChips = [
      ...fwRealizers.map((c) => { const r = c.relations.find((x) => x.type === 'realization' && deg.has(x.target)); return { ...chipOf(c, 'frameworks'), at: deg.get(r.target), port: r.target }; }).sort((a, b) => a.at - b.at),
      ...of(m, 'frameworks', (c) => !fwRealizers.includes(c)).map((c) => chipOf(c, 'frameworks')),
      ...COMPOSITION[m].map((n) => ({ ...chip(n, '«CompositionRoot»', 'frameworks'), id: n })),
      ...TECHNOLOGIES[m].map((n) => ({ ...chip(n, 'technology', 'frameworks', { fill: '#E8EEF7', bold: false }), id: `tech:${n}` })),
    ];
    const fwPlaced = placeInSector(items, cx, cy, fwChips, s, { outer: R.frameworks - 60, inner: R.adapters + 24, reserved: s.reserved || [] }).placed;
    // Every realization of a port of this sector, so an adapter of two ports gets two arrows.
    for (const it of [...adPlaced, ...fwPlaced]) {
      const c = classes.find((x) => x.name === it.id);
      if (!c) continue;
      for (const r of c.relations.filter((x) => x.type === 'realization' && deg.has(x.target))) lines.push({ from: it, to: items.find((p) => p.id === r.target && p.fill === RING.port.fill) });
    }
  }
  // Realization arrows from each adapter to its port: dashed, hollow triangle, pointing inward.
  for (const { from, to } of lines) {
    if (!from || !to) continue;
    const a = { x: from.x + from.w / 2, y: from.y + from.h / 2 };
    const b = { x: to.x + to.w / 2, y: to.y + to.h / 2 };
    const clip = (box, p, q) => {
      // The point where the segment p→q leaves the box around p.
      const dx = q.x - p.x;
      const dy = q.y - p.y;
      const t = Math.min(Math.abs((box.w / 2) / (dx || 1e-9)), Math.abs((box.h / 2) / (dy || 1e-9)));
      return { x: p.x + dx * t, y: p.y + dy * t };
    };
    items.push({ type: 'arrow', points: [clip(from, a, b), clip(to, b, a)], color: '#1E6B3A', width: 1.4, dashed: true, head: 'triangle' });
  }
  // Tests and technologies on the outer rings, spread around the circle.
  // The kinds of tests, wholly inside the tests ring: each on two lines, between the sector borders.
  TEST_KINDS.forEach((t, i) => {
    const words = t.split(' ');
    const cut = Math.ceil(words.length / 2);
    const lines = [words.slice(0, cut).join(' '), words.slice(cut).join(' ')];
    const w = Math.ceil(Math.max(...lines.map((l) => textWidth(l, FONT)))) + 26;
    const h = 2 * (FONT + 3) + 16;
    const a = rad(TEST_ANGLES[i]);
    const radius = (R.tests + R.frameworks) / 2;
    items.push({ type: 'chip', x: cx + radius * Math.cos(a) - w / 2, y: cy + radius * Math.sin(a) - h / 2, w, h, text: t, lines, size: FONT, bold: false, fill: '#FFFFFF', stroke: RING.tests.stroke, color: RING.tests.text, ring: 'tests' });
  });
  // The aspects: one note in the shared sector of the use cases.
  items.push(...legend(cx + R.tests + 360, 150, legendW - 60));
  return { width, height, items };
}

function legend(x, y, w) {
  const out = [];
  out.push({ type: 'rect', x, y, w, h: 820, rx: 10, fill: '#FAFAF7', stroke: '#B8B4AA' });
  out.push({ type: 'text', x: x + 24, y: y + 40, text: 'Legend', size: 24, bold: true });
  const rows = [
    ['domain', 'Entities: aggregate roots, entities, value objects, level validators'],
    ['application', 'Use cases, the three aspects (Decorator) and the read models'],
    ['port', 'Ports on the border: ◄ input (I<Name>UseCase), ► output'],
    ['adapters', 'Interface adapters: controllers, repositories, mappers, HTTP'],
    ['frameworks', 'Frameworks and drivers: security, Prisma, the composition root'],
    ['tests', 'Green ring: where each kind of test runs (AGENTS.md §5);'],
    [null, 'not a layer. The four layers are those of assignment §3.4'],
  ];
  rows.forEach(([k, t], i) => {
    const yy = y + 70 + i * 46;
    if (k) out.push({ type: 'rect', x: x + 24, y: yy, w: 56, h: 30, rx: 6, fill: RING[k].fill, stroke: RING[k].stroke });
    out.push({ type: 'text', x: x + 96, y: (k ? yy : yy - 22) + 21, text: t, size: 16 });
  });
  const y2 = y + 70 + rows.length * 46 + 20;
  out.push({ type: 'arrow', points: [{ x: x + 24, y: y2 + 12 }, { x: x + 110, y: y2 + 12 }], color: '#5A5A5A', width: 2.2, dashed: true, head: 'filled' });
  out.push({ type: 'text', x: x + 126, y: y2 + 18, text: 'Dependency Rule: source code depends inward only', size: 16 });
  out.push({ type: 'arrow', points: [{ x: x + 24, y: y2 + 58 }, { x: x + 110, y: y2 + 58 }], color: '#1E6B3A', width: 1.4, dashed: true, head: 'triangle' });
  out.push({ type: 'text', x: x + 126, y: y2 + 64, text: 'Realization: the adapter implements the port', size: 16 });
  const notes = [
    'Aspects (C-08): decorateUseCase() wraps every use case in',
    'Logging → Resilient (error translation, retry) → Authorizing',
    '→ use case, in the composition root of each module.',
    'Controllers call the use cases through their ◄ input ports.',
    'Modules talk to each other only through index.ts: progress',
    'reads levels and accounts through its own output ports',
    '(GameCatalog, LevelCatalog, UsernameDirectory).',
    'Errors and records are not drawn; the class diagram lists',
    'them in the signatures of the operations.',
  ];
  notes.forEach((t, i) => out.push({ type: 'text', x: x + 24, y: y2 + 116 + i * 26, text: t, size: 16 }));
  return out;
}

const BOUNDS = { domain: [0, R.domain], application: [R.domain, R.application], adapters: [R.application, R.adapters], frameworks: [R.adapters, R.frameworks], tests: [R.frameworks, R.tests] };

/** Chips that leave their ring (A13, A15): every corner must lie between its ring's two radii. */
export function chipsOutsideRing(fig) {
  const center = fig.items.find((it) => it.id === 'ring-tests');
  return fig.items.filter((it) => it.type === 'chip' && BOUNDS[it.ring]).filter((it) => {
    const [lo, hi] = BOUNDS[it.ring];
    const corners = [[it.x, it.y], [it.x + it.w, it.y], [it.x, it.y + it.h], [it.x + it.w, it.y + it.h]].map(([x, y]) => Math.hypot(x - center.cx, y - center.cy));
    const nearest = Math.hypot(Math.min(Math.max(center.cx, it.x), it.x + it.w) - center.cx, Math.min(Math.max(center.cy, it.y), it.y + it.h) - center.cy);
    return Math.max(...corners) > hi - 2 || nearest < lo + 2;
  }).map((it) => `${it.text} (${it.ring})`);
}

/** Arrows that cross a chip other than the two they join (A12). */
export function linesThroughChips(fig) {
  const chips = fig.items.filter((it) => it.type === 'chip');
  const out = [];
  for (const a of fig.items.filter((it) => it.type === 'arrow')) {
    const [p, q] = [a.points[0], a.points[a.points.length - 1]];
    for (const c of chips) {
      const touches = (pt) => pt.x >= c.x - 2 && pt.x <= c.x + c.w + 2 && pt.y >= c.y - 2 && pt.y <= c.y + c.h + 2;
      if (touches(p) || touches(q)) continue;
      // Sample the segment: the arrows are straight lines.
      const n = Math.ceil(Math.hypot(q.x - p.x, q.y - p.y) / 4);
      for (let i = 0; i <= n; i++) {
        const x = p.x + ((q.x - p.x) * i) / n;
        const y = p.y + ((q.y - p.y) * i) / n;
        if (x > c.x && x < c.x + c.w && y > c.y && y < c.y + c.h) { out.push(`${c.text} crossed by an arrow`); break; }
      }
    }
  }
  return out;
}

/** The box of a text item, as the renderer writes it (anchor middle, baseline at y). */
const textBox = (it) => {
  const w = textWidth(it.text, it.size, it.bold);
  return { x: it.x - w / 2, y: it.y - it.size, w, h: it.size * 1.25 };
};

/** Sector titles that the outer ring crosses: the title must lie wholly outside the tests ring. */
export function titlesOnRing(fig) {
  const ring = fig.items.find((it) => it.id === 'ring-tests');
  return fig.items.filter((it) => it.role === 'sector-title').filter((it) => {
    const b = textBox(it);
    const nearest = Math.hypot(Math.min(Math.max(ring.cx, b.x), b.x + b.w) - ring.cx, Math.min(Math.max(ring.cy, b.y), b.y + b.h) - ring.cy);
    return nearest < ring.r + 6;
  }).map((it) => it.text);
}
