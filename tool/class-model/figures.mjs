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

/** The filled diamond of a composition, at the start of an arrow (the whole's side). */
function diamondTail(item) {
  const [a, b] = item.points;
  const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
  const u = { x: (b.x - a.x) / len, y: (b.y - a.y) / len };
  const n = { x: -u.y, y: u.x };
  const at = (d, w) => `${r2(a.x + u.x * d + n.x * w)},${r2(a.y + u.y * d + n.y * w)}`;
  return `<path d="M${at(0, 0)} L${at(10, 6)} L${at(20, 0)} L${at(10, -6)} z" fill="${item.color}" stroke="${item.color}"/>`;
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
      if (it.tail === 'diamond') out.push(diamondTail(it));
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

/** The technologies of the outermost layer (ADR-0002), in the sector of the module that uses them. */
export const TECHNOLOGIES = { shared: ['NestJS', 'Prisma', 'PostgreSQL', 'Render'], accounts: ['argon2', 'jsonwebtoken'], levels: [], progress: [] };
/** The class that uses each technology (a plain "uses" link: the library is not a dependency of the model). */
export const TECHNOLOGY_USERS = { NestJS: ['AppModule · main.ts'], Prisma: ['PrismaService'], PostgreSQL: ['PrismaService'], Render: ['AppModule · main.ts'], argon2: ['Argon2PasswordHasher'], jsonwebtoken: ['JwtTokenIssuer'] };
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
    const depth = Math.max(...rest.slice(0, 10).map(worst));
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

/** How each kind of line is drawn: the notation of the class diagram, in one color per meaning. */
const EDGE_STYLE = {
  realization: { color: '#1E6B3A', width: 1.4, dashed: true, head: 'triangle' },
  generalization: { color: '#444444', width: 1.4, head: 'triangle' },
  association: { color: '#555555', width: 1.2, head: 'open' },
  composition: { color: '#555555', width: 1.4, tail: 'diamond' },
  wires: { color: '#2F6DB5', width: 1.2, dashed: true, head: 'open' },
  uses: { color: '#8A8A8A', width: 1.2, dashed: true },
};

// ------------------------------------------------------------------ routing around the boxes

const MARGIN = 12;
/** True when the segment p→q enters the interior of the rectangle r ({x0, y0, x1, y1}). */
function hitsRect(p, q, r) {
  if (Math.max(p.x, q.x) <= r.x0 || Math.min(p.x, q.x) >= r.x1 || Math.max(p.y, q.y) <= r.y0 || Math.min(p.y, q.y) >= r.y1) return false;
  let t0 = 0;
  let t1 = 1;
  const dx = q.x - p.x;
  const dy = q.y - p.y;
  for (const [d, k] of [[-dx, p.x - r.x0], [dx, r.x1 - p.x], [-dy, p.y - r.y0], [dy, r.y1 - p.y]]) {
    if (d === 0) {
      if (k <= 0) return false;
    } else {
      const t = k / d;
      if (d < 0) {
        if (t > t1) return false;
        t0 = Math.max(t0, t);
      } else {
        if (t < t0) return false;
        t1 = Math.min(t1, t);
      }
    }
  }
  return t1 - t0 > 1e-6;
}

/**
 * The polyline from the center of box `a` to the center of box `b` that goes around every other
 * box (the shortest path over the corners of the boxes, each grown by MARGIN), then cut at the two
 * borders. A straight line is kept when nothing is in the way.
 */
function routeAround(a, b, obstacles) {
  const grown = obstacles.map((o) => ({ id: o.id, x0: o.x - MARGIN, y0: o.y - MARGIN, x1: o.x + o.w + MARGIN, y1: o.y + o.h + MARGIN }));
  const blockers = grown.filter((o) => o.id !== a.id && o.id !== b.id);
  const start = { x: a.x + a.w / 2, y: a.y + a.h / 2 };
  const goal = { x: b.x + b.w / 2, y: b.y + b.h / 2 };
  const free = (p, q) => !blockers.some((r) => hitsRect(p, q, r));
  let path = [start, goal];
  if (!free(start, goal)) {
    const corners = [];
    for (const r of blockers) {
      for (const p of [{ x: r.x0, y: r.y0 }, { x: r.x1, y: r.y0 }, { x: r.x0, y: r.y1 }, { x: r.x1, y: r.y1 }]) {
        const inside = blockers.some((o) => o !== r && p.x > o.x0 + 0.5 && p.x < o.x1 - 0.5 && p.y > o.y0 + 0.5 && p.y < o.y1 - 0.5);
        if (!inside) corners.push(p);
      }
    }
    const nodes = [start, goal, ...corners];
    const dist = new Map([[0, 0]]);
    const prev = new Map();
    const open = new Set([0]);
    const closed = new Set();
    const h = (i) => Math.hypot(nodes[i].x - goal.x, nodes[i].y - goal.y);
    while (open.size) {
      let u = -1;
      for (const i of open) if (u < 0 || dist.get(i) + h(i) < dist.get(u) + h(u)) u = i;
      if (u === 1) break;
      open.delete(u);
      closed.add(u);
      for (let v = 1; v < nodes.length; v++) {
        if (v === u || closed.has(v)) continue;
        const d = dist.get(u) + Math.hypot(nodes[u].x - nodes[v].x, nodes[u].y - nodes[v].y);
        if (dist.has(v) && dist.get(v) <= d) continue;
        if (!free(nodes[u], nodes[v])) continue;
        dist.set(v, d);
        prev.set(v, u);
        open.add(v);
      }
    }
    if (prev.has(1)) {
      path = [];
      for (let i = 1; i !== undefined; i = prev.get(i)) path.unshift(nodes[i]);
    }
  }
  const cut = (box, from, to) => {
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const t = Math.min(Math.abs(box.w / 2 / (dx || 1e-9)), Math.abs(box.h / 2 / (dy || 1e-9)));
    return { x: from.x + dx * t, y: from.y + dy * t };
  };
  const out = [...path];
  out[0] = cut(a, path[0], path[1]);
  out[out.length - 1] = cut(b, path[path.length - 1], path[path.length - 2]);
  return out;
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
  // Each pass places the boxes by the angle of the boxes they are joined to (the barycenter
  // heuristic), so related boxes end up close and the lines stay short. Only the last pass routes.
  const tried = [new Map()];
  for (let pass = 0; pass < 6; pass++) {
    try {
      const { fig, pairs } = buildLayers(model, title, tried[tried.length - 1], false);
      tried.push(sectorKeys(fig, pairs));
    } catch {
      if (tried.length > 1) tried.pop(); // these keys do not fit in their rows: step back to the last order that did
      break;
    }
  }
  return buildLayers(model, title, tried[tried.length - 1], true).fig;
}

/** The angle (degrees, 0 = right) at which the boxes joined to each box lie, on average. */
function sectorKeys(fig, pairs) {
  const ring = fig.items.find((it) => it.id === 'ring-tests');
  const at = new Map(fig.items.filter((it) => it.type === 'chip' && it.id).map((it) => [it.id, { x: it.x + it.w / 2 - ring.cx, y: it.y + it.h / 2 - ring.cy }]));
  const sum = new Map();
  for (const { a, b } of pairs) {
    for (const [x, y] of [[a, b], [b, a]]) {
      const p = at.get(y);
      if (!p || !at.has(x)) continue;
      const len = Math.hypot(p.x, p.y) || 1;
      const t = sum.get(x) || { x: 0, y: 0 };
      sum.set(x, { x: t.x + p.x / len, y: t.y + p.y / len });
    }
  }
  return new Map([...sum].map(([id, v]) => [id, (Math.atan2(v.y, v.x) * 180) / Math.PI]));
}

function buildLayers(model, title, keys, route) {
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

  // A value object of the shared kernel (UserId, GameId, Timestamp …) is drawn in the sector of the module
  // whose classes hold it most, next to its aggregate; modules within one class of each other: the emptier sector.
  const holds = (user, c) => user.relations.some((r) => r.target === c.name) || (user.attributes || []).some((a) => a.type && new RegExp(`\\b${c.name}\\b`).test(a.type));
  const homeOf = (c) => {
    if (c.scope !== 'shared' || c.layer !== 'domain') return c.scope;
    const count = (m) => classes.filter((u) => u.scope === m && holds(u, c)).length;
    const load = (m) => classes.filter((u) => u.scope === m && u.layer === 'domain').length;
    // The module that holds it most; when two modules are within one class of each other, the emptier sector.
    const best = SECTORS.map((x) => x.module).filter((m) => m !== 'shared' && count(m) > 0).sort((a, b) => (Math.abs(count(b) - count(a)) <= 1 ? load(a) - load(b) : count(b) - count(a)))[0];
    return best || c.scope;
  };
  const of = (module, layer, filter = () => true) => classes.filter((c) => (layer === 'domain' ? homeOf(c) : c.scope) === module && c.layer === layer && filter(c));
  const chipOf = (c, ring) => ({ ...chip(c.name, `${stereotypeOf(c)}${homeOf(c) !== c.scope ? ` · ${c.scope}` : ''}`, ring), id: c.name });
  const ports = (module) => of(module, 'application', (c) => !!c.port);
  const realizers = (port) => classes.filter((c) => (c.layer === 'adapters' || c.layer === 'frameworks') && c.relations.some((r) => r.type === 'realization' && r.target === port.name));
  /** Orders chips by where their neighbors lie in this sector (clamped to it), the others after the order given. */
  const arrange = (list, s, idOf, base) => {
    const span = s.to - s.from;
    const rel = (id) => {
      if (!keys.has(id)) return undefined;
      const v = (((keys.get(id) - s.from) % 360) + 360) % 360;
      return v <= span ? v : v < span + (360 - span) / 2 ? span : 0;
    };
    return [...list].sort((a, b) => {
      const ka = rel(idOf(a));
      const kb = rel(idOf(b));
      if (ka !== undefined && kb !== undefined && ka !== kb) return ka - kb;
      return base(a) - base(b);
    });
  };
  for (const s of SECTORS) {
    const m = s.module;
    // Domain: aggregate roots and entities first, then the rest.
    const rank = (c) => (c.stereotypes.includes('AggregateRoot') ? 0 : c.stereotypes.includes('Entity') ? 1 : c.kind === 'interface' ? 3 : 2);
    placeInSector(items, cx, cy, arrange(of(m, 'domain'), s, (c) => c.name, rank).map((c) => chipOf(c, 'domain')), s, { outer: R.domain - 60, inner: 90, reserved: s.reserved || [] });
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
    placeInSector(items, cx, cy, arrange(of(m, 'application', (c) => !c.port), s, (c) => c.name, appRank).map((c) => chipOf(c, 'application')), s, { outer: R.application - portDepth / 2 - 30, inner: R.domain + 24, reserved: s.reserved || [] });
    // Adapters that realize a port sit in line with it; the frameworks ones leave their line free.
    const deg = new Map(pChips.map((p) => [p.id, p.deg]));
    const fwRealizers = of(m, 'frameworks', (c) => c.relations.some((r) => r.type === 'realization' && deg.has(r.target)));
    const reserved = [...(s.reserved || []), ...fwRealizers.map((c) => { const d = deg.get(c.relations.find((r) => r.type === 'realization' && deg.has(r.target)).target); return [d - 2.2, d + 2.2]; })];
    const ad = of(m, 'adapters');
    const adRank = (c) => { const r = c.relations.find((x) => x.type === 'realization' && deg.has(x.target)); return r ? deg.get(r.target) : 1e9; };
    const adChips = [...ad.filter((c) => adRank(c) < 1e9).sort((a, b) => adRank(a) - adRank(b)), ...arrange(ad.filter((c) => adRank(c) >= 1e9), s, (c) => c.name, () => 0)].map((c) => { const r = c.relations.find((x) => x.type === 'realization' && deg.has(x.target)); return { ...chipOf(c, 'adapters'), at: r ? deg.get(r.target) : undefined, port: r ? r.target : null }; });
    const adPlaced = placeInSector(items, cx, cy, adChips, s, { outer: R.adapters - 50, inner: R.application + portDepth / 2 + 24, reserved }).placed;
    const fwChips = [
      ...fwRealizers.map((c) => { const r = c.relations.find((x) => x.type === 'realization' && deg.has(x.target)); return { ...chipOf(c, 'frameworks'), at: deg.get(r.target), port: r.target }; }).sort((a, b) => a.at - b.at),
      ...arrange(of(m, 'frameworks', (c) => !fwRealizers.includes(c)), s, (c) => c.name, () => 0).map((c) => chipOf(c, 'frameworks')),
      ...COMPOSITION[m].map((n) => ({ ...chip(n, '«CompositionRoot»', 'frameworks'), id: n })),
      ...TECHNOLOGIES[m].map((n) => ({ ...chip(n, 'technology', 'frameworks', { fill: '#E8EEF7', bold: false }), id: `tech:${n}` })),
    ];
    // A technology sits right after the class that uses it, so its line is one short hop.
    for (const [tech, users] of Object.entries(TECHNOLOGY_USERS)) {
      const at = fwChips.findIndex((c) => c.id === `tech:${tech}`);
      if (at < 0) continue;
      const [chipOfTech] = fwChips.splice(at, 1);
      let after = fwChips.findIndex((c) => c.id === users[0]);
      while (fwChips[after + 1] && fwChips[after + 1].id.startsWith('tech:') && TECHNOLOGY_USERS[fwChips[after + 1].id.slice(5)]?.[0] === users[0]) after += 1;
      fwChips.splice(after + 1, 0, chipOfTech);
    }
    // The shared sector reads as a chain, each box next to the one it is joined to.
    const chain = ['tech:Prisma', 'tech:PostgreSQL', 'PrismaService', 'SharedModule', 'AppModule · main.ts', 'tech:NestJS', 'tech:Render'];
    const inChain = fwChips.filter((c) => chain.includes(c.id)).sort((a, b) => chain.indexOf(a.id) - chain.indexOf(b.id));
    if (inChain.length === chain.length) {
      const first = fwChips.findIndex((c) => chain.includes(c.id));
      const others = fwChips.filter((c) => !chain.includes(c.id));
      fwChips.splice(0, fwChips.length, ...others.slice(0, first), ...inChain, ...others.slice(first));
    }
    const fwPlaced = placeInSector(items, cx, cy, fwChips, s, { outer: R.frameworks - 60, inner: R.adapters + 24, reserved: s.reserved || [] }).placed;
  }
  // The relations of the model between two drawn classes, each routed around the other boxes.
  const chips = items.filter((it) => it.type === 'chip' && it.id);
  const byId = new Map(chips.map((c) => [c.id, c]));
  const edges = new Map();
  const weak = [];
  const addEdge = (from, to, kind) => {
    if (!from || !to || from === to) return;
    const key = `${from.id}|${to.id}|${kind}`;
    if (!edges.has(key) && !edges.has(`${to.id}|${from.id}|${kind}`)) edges.set(key, { from, to, kind });
  };
  for (const c of classes) {
    for (const r of c.relations) {
      if (r.type === 'bind') continue;
      const kind = r.type === 'realization' ? 'realization' : r.type === 'generalization' ? 'generalization' : r.type === 'composition' ? 'composition' : 'association';
      const target = classes.find((x) => x.name === r.target);
      // An association to a plain class is an attribute: the class diagram shows it. Here it is
      // drawn only where a box would otherwise float (below); ports and the rest are drawn always.
      // A line that leaves its sector (a module using the shared kernel) would cross the whole
      // circle and look like it points outward: such a link waits, like an attribute, for a box with no line.
      const crossing = target && target.scope !== c.scope;
      if (crossing || (kind === 'association' && !(target && target.port))) weak.push({ from: byId.get(c.name), to: byId.get(r.target), kind, c, target });
      else addEdge(byId.get(c.name), byId.get(r.target), kind);
    }
  }
  for (const [tech, users] of Object.entries(TECHNOLOGY_USERS)) for (const u of users) addEdge(byId.get(u), byId.get(`tech:${tech}`), 'uses');
  // The composition roots wire what their module declares: the app module the other modules, each
  // module its controllers, guards, filters and interceptors, and the shared module the Prisma service.
  const wired = (c) => c.layer === 'adapters' && ['Controller', 'Guard', 'ExceptionFilter', 'Interceptor'].some((k) => c.stereotypes.includes(k));
  for (const m of Object.keys(COMPOSITION)) {
    const root = byId.get(COMPOSITION[m][COMPOSITION[m].length - 1]);
    for (const c of classes.filter((x) => x.scope === m && wired(x))) addEdge(root, byId.get(c.name), 'wires');
  }
  addEdge(byId.get('SharedModule'), byId.get('PrismaService'), 'wires');
  addEdge(byId.get('AppModule · main.ts'), byId.get('SharedModule'), 'wires');
  // A box with no line takes its closest association: the same module first, then the same layer.
  const joined = () => new Set([...edges.values()].flatMap((e) => [e.from.id, e.to.id]));
  for (const chipItem of chips) {
    if (joined().has(chipItem.id)) continue;
    const mine = weak.filter((w) => w.from && w.to && (w.from === chipItem || w.to === chipItem));
    const other = (w) => (w.from === chipItem ? w.to : w.from);
    // The shortest line wins, a box of the same module before any other: the line stays inside its sector when it can.
    const dist = (w) => Math.hypot(w.from.x + w.from.w / 2 - w.to.x - w.to.w / 2, w.from.y + w.from.h / 2 - w.to.y - w.to.h / 2);
    const score = (w) => (classes.find((x) => x.name === other(w).id)?.scope === classes.find((x) => x.name === chipItem.id)?.scope ? 0 : 1e5) + dist(w);
    const best = mine.sort((a, b) => score(a) - score(b))[0];
    if (best) addEdge(best.from, best.to, best.kind);
  }
  const obstacles = [...chips, ...items.filter((it) => it.type === 'text' && !it.role && it.x === cx).map((t) => ({ ...textBox(t), id: `title:${t.text}` }))];
  for (const e of edges.values()) {
    const path = route ? routeAround(e.from, e.to, obstacles) : [e.from, e.to].map((c) => ({ x: c.x + c.w / 2, y: c.y + c.h / 2 }));
    const style = EDGE_STYLE[e.kind];
    items.push({ type: 'arrow', points: path, ends: [e.from.id, e.to.id], kind: e.kind, ...style });
  }
  // The kinds of tests have no class to point at: the ring names them in the legend (AGENTS.md §5).
  // The aspects: one note in the shared sector of the use cases.
  items.push(...legend(cx + R.tests + 360, 150, legendW - 60));
  return { fig: { width, height, items }, pairs: [...edges.values()].map((e) => ({ a: e.from.id, b: e.to.id })) };
}

function legend(x, y, w) {
  const out = [];
  out.push({ type: 'rect', x, y, w, h: 1310, rx: 10, fill: '#FAFAF7', stroke: '#B8B4AA' });
  out.push({ type: 'text', x: x + 24, y: y + 40, text: 'Legend', size: 24, bold: true });
  const rows = [
    ['domain', 'Entities: aggregate roots, entities, value objects, level validators'],
    ['application', 'Use cases, the three aspects (Decorator) and the read models'],
    ['port', 'Ports on the border: ◄ input (I<Name>UseCase), ► output'],
    ['adapters', 'Interface adapters: controllers, repositories, mappers, HTTP'],
    ['frameworks', 'Frameworks and drivers: security, Prisma, the composition root'],
    ['tests', 'Green ring: the tests around the system, not a layer;'],
    [null, 'the four layers are those of assignment §3.4'],
  ];
  rows.forEach(([k, t], i) => {
    const yy = y + 70 + i * 46;
    if (k) out.push({ type: 'rect', x: x + 24, y: yy, w: 56, h: 30, rx: 6, fill: RING[k].fill, stroke: RING[k].stroke });
    out.push({ type: 'text', x: x + 96, y: (k ? yy : yy - 22) + 21, text: t, size: 16 });
  });
  const y2 = y + 70 + rows.length * 46 + 20;
  out.push({ type: 'arrow', points: [{ x: x + 24, y: y2 + 12 }, { x: x + 110, y: y2 + 12 }], color: '#5A5A5A', width: 2.2, dashed: true, head: 'filled' });
  out.push({ type: 'text', x: x + 126, y: y2 + 18, text: 'Dependency Rule: source code depends inward only', size: 16 });
  const lineRows = [
    ['realization', 'Realization: the class implements the port or interface'],
    ['generalization', 'Generalization: the class extends its parent'],
    ['association', 'Association: the class holds or calls the target'],
    ['composition', 'Composition: the aggregate root owns its parts (diamond on the whole)'],
    ['wires', 'Composition root: the Nest module declares and wires the class'],
    ['uses', 'Uses: the class relies on the technology (a library, no arrowhead)'],
  ];
  lineRows.forEach(([k, t], i) => {
    const yy = y2 + 58 + i * 46;
    out.push({ type: 'arrow', points: [{ x: x + 24, y: yy }, { x: x + 110, y: yy }], ...EDGE_STYLE[k] });
    out.push({ type: 'text', x: x + 126, y: yy + 6, text: t, size: 16 });
  });
  const y3 = y2 + 58 + lineRows.length * 46;
  const notes = [
    'AppModule imports the three business modules and SharedModule.',
    'Aspects (C-08): decorateUseCase() wraps every use case in',
    'Logging → Resilient (error translation, retry) → Authorizing',
    '→ use case, in the composition root of each module.',
    'Controllers call the use cases through their ◄ input ports.',
    'Value objects of src/shared are marked "· shared" and drawn',
    'in the sector of the module that holds them most.',
    'Associations to plain classes are attributes (class diagram):',
    'drawn here only where a box would otherwise have no line.',
    'Modules talk to each other only through index.ts: progress',
    'reads levels and accounts through its own output ports',
    '(GameCatalog, LevelCatalog, UsernameDirectory).',
    'Errors and records are not drawn; the class diagram lists',
    'them in the signatures of the operations.',
    'Tests (green ring, AGENTS.md §5): unit tests of the aggregates;',
    'use case tests with fakes; aspect tests around a stub;',
    'integration tests on PGlite; endpoint tests (supertest);',
    'contract tests against docs/openapi.yaml.',
  ];
  notes.forEach((t, i) => out.push({ type: 'text', x: x + 24, y: y3 + 40 + i * 26, text: t, size: 16 }));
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

/** Arrows that cross a chip other than the two they join (A12), checked on every segment. */
export function linesThroughChips(fig) {
  const chips = fig.items.filter((it) => it.type === 'chip');
  const out = [];
  for (const a of fig.items.filter((it) => it.type === 'arrow')) {
    const crossed = new Set();
    for (let k = 0; k + 1 < a.points.length; k++) {
      const [p, q] = [a.points[k], a.points[k + 1]];
      for (const c of chips) {
        if (a.ends ? a.ends.includes(c.id) : false) continue;
        const touches = (pt) => pt.x >= c.x - 2 && pt.x <= c.x + c.w + 2 && pt.y >= c.y - 2 && pt.y <= c.y + c.h + 2;
        if (!a.ends && (touches(p) || touches(q))) continue;
        if (hitsRect(p, q, { x0: c.x, y0: c.y, x1: c.x + c.w, y1: c.y + c.h })) crossed.add(c.text);
      }
    }
    for (const t of crossed) out.push(`${t} crossed by an arrow${a.ends ? ` (${a.ends.join(' → ')})` : ''}`);
  }
  return out;
}

/** Chips that no line reaches: a box in the air says nothing (every box takes part in a relation). */
export function floatingChips(fig) {
  const joined = new Set(fig.items.filter((it) => it.type === 'arrow' && it.ends).flatMap((it) => it.ends));
  return fig.items.filter((it) => it.type === 'chip' && !joined.has(it.id)).map((it) => it.text);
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
