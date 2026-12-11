/**
 * The layout of the class diagram, shared by the generator (Node) and the explorer (browser).
 *
 * Pure and browser-safe, like uml.mjs; ELK is passed in. The diagram is one band per Clean
 * Architecture layer, the domain at the top, so every arrow of the Dependency Rule points up:
 *
 *   1. Each band is laid out on its own by ELK Layered (direction UP, orthogonal routing), with
 *      one container per scope (the generic part, then one per variant). A line to another band
 *      leaves through a port on the band's border; ELK orders those ports to keep the band's own
 *      crossings low.
 *   2. Bands are laid out from the top down. The ports on the top border of a band take the order
 *      of the ports they meet in the band above, so the lines between two bands never need to
 *      cross each other ("river routing"). A line that skips a band passes through it.
 *   3. In the gutter between two bands every line gets a horizontal track; a constraint graph
 *      orders the tracks so that lines with overlapping spans do not cross.
 *
 * What is drawn as a line (UML 2.5, 9.5.4: an association end may be shown as a line or as an
 * attribute): generalizations, realizations, «bind» and dependencies always; associations,
 * aggregations and compositions inside one block (same layer and scope). Across blocks the end
 * is the typed attribute that the box already lists (when it does not, the line is drawn), which keeps the long lines to the few
 * relations that explain the design (a variant realizing an extension point, an adapter
 * realizing a port).
 */
import { measureClass, relationLabels, textWidth } from './uml.mjs';

/** Bands from the top: the arrows of the Dependency Rule point up, to the domain. */
export const LAYER_ORDER = ['domain', 'application', 'adapters', 'frameworks'];

export const BAND_TITLE = {
  domain: 'Domain (entities)',
  application: 'Application (use cases)',
  adapters: 'Interface adapters',
  frameworks: 'Frameworks and drivers',
};

/** The title of a module's container: `src/shared`, or the module. */
export const scopeTitle = (scope) => (scope === 'shared' ? 'src/shared' : `${scope} module`);

const STRUCTURAL = new Set(['association', 'aggregation', 'composition']);
const GUTTER = { margin: 28, track: 9, min: 70 };
const BAND = { padTop: 58, pad: 26, padInner: 14 };
/** Width over height the whole diagram aims at, so it reads at README size (and space between scopes). */
const TARGET_ASPECT = 1.35;
const SCOPE_GAP = 40;
const SCOPE_OPTIONS = { 'elk.padding': '[top=46,left=18,bottom=18,right=18]', 'elk.layered.wrapping.strategy': 'MULTI_EDGE', 'elk.aspectRatio': '1.4', 'elk.layered.wrapping.additionalEdgeSpacing': '12' };
/** Size of the node that stands for a port on the band's border. */
const PORT = 2;

/** ELK options of each band. */
export const ELK_OPTIONS = {
  'elk.algorithm': 'layered',
  'elk.direction': 'UP',
  'elk.hierarchyHandling': 'INCLUDE_CHILDREN',
  'elk.edgeRouting': 'ORTHOGONAL',
  'elk.randomSeed': '7',
  'elk.layered.considerModelOrder.strategy': 'NODES_AND_EDGES',
  'elk.layered.crossingMinimization.strategy': 'LAYER_SWEEP',
  'elk.layered.nodePlacement.strategy': 'NETWORK_SIMPLEX',
  'elk.layered.thoroughness': '30',
  'elk.spacing.nodeNode': '36',
  'elk.layered.spacing.nodeNodeBetweenLayers': '52',
  'elk.spacing.edgeNode': '16',
  'elk.layered.spacing.edgeNodeBetweenLayers': '16',
  'elk.spacing.edgeEdge': '8',
  'elk.layered.spacing.edgeEdgeBetweenLayers': '8',
  'elk.spacing.edgeLabel': '3',
  'elk.spacing.portPort': '10',
  'elk.json.edgeCoords': 'ROOT',
  'elk.json.shapeCoords': 'ROOT',
};

const blockOf = (c) => `${c.layer}|${c.scope}`;

/**
 * The rows of the diagram. Each layer is one band; inside it `src/shared` comes first and the
 * modules follow, packed into rows no wider than a target width, so a wide layer wraps instead of
 * making the whole diagram wide (the bands of 2026-12-09 were 12 700 units wide). The target comes
 * from the area of the scopes, each measured alone, and TARGET_ASPECT. A scope that another scope
 * of the same layer depends on is placed before it, so every line still points up.
 */
export async function planRows(classes, measures, relations, elk) {
  const layers = LAYER_ORDER.filter((l) => classes.some((c) => c.layer === l));
  const byName = new Map(classes.map((c) => [c.name, c]));
  const sizes = new Map();
  for (const layer of layers) {
    for (const scope of [...new Set(classes.filter((c) => c.layer === layer).map((c) => c.scope))]) {
      const cs = classes.filter((c) => c.layer === layer && c.scope === scope);
      const names = new Set(cs.map((c) => c.name));
      // Measured as it will be laid out: a container inside a band (INCLUDE_CHILDREN).
      const laid = await elk.layout({
        id: `measure:${layer}:${scope}`,
        layoutOptions: ELK_OPTIONS,
        children: [{
          id: `scope:${scope}`,
          layoutOptions: SCOPE_OPTIONS,
          children: cs.map((c) => ({ id: c.name, width: measures.get(c.name).node.width, height: measures.get(c.name).node.height })),
        }],
        edges: relations.filter((e) => names.has(e.source) && names.has(e.target)).map((e) => ({ id: e.id, sources: [e.source], targets: [e.target] })),
      });
      const box = laid.children[0];
      sizes.set(`${layer}|${scope}`, { width: box.width, height: box.height });
    }
  }
  // Pack the scopes of each layer into rows no wider than `target`; try every useful target and
  // keep the one whose estimated width over height is nearest TARGET_ASPECT.
  const dependsOn = (layer, a, b) => relations.some((e) => blockOf(byName.get(e.source)) === `${layer}|${a}` && blockOf(byName.get(e.target)) === `${layer}|${b}`);
  const orderedScopes = new Map();
  for (const layer of layers) {
    const scopes = [...sizes.keys()].filter((k) => k.startsWith(`${layer}|`)).map((k) => k.split('|')[1]);
    // Order: shared first, then each scope after the scopes of this layer it depends on.
    const ordered = [];
    const rest = [...scopes].sort((a, b) => (a === 'shared' ? -1 : b === 'shared' ? 1 : 0));
    while (rest.length) {
      const i = rest.findIndex((a) => rest.every((b) => b === a || !dependsOn(layer, a, b)));
      ordered.push(...rest.splice(i < 0 ? 0 : i, 1));
    }
    orderedScopes.set(layer, ordered);
  }
  const pack = (target) => {
    const rows = [];
    for (const layer of layers) {
      let row = null;
      for (const scope of orderedScopes.get(layer)) {
        const { width: w, height: h } = sizes.get(`${layer}|${scope}`);
        // Two scopes of one row sit side by side only if neither uses the other; otherwise ELK
        // stacks them, so a scope that uses one of the row starts a new row.
        const related = row && row.scopes.some((x) => dependsOn(layer, scope, x) || dependsOn(layer, x, scope));
        if (!row || related || row.width + SCOPE_GAP + w > target) {
          row = { layer, scopes: [], width: w, height: h, first: !rows.some((r) => r.layer === layer) };
          rows.push(row);
        } else {
          row.width += SCOPE_GAP + w;
          row.height = Math.max(row.height, h);
        }
        row.scopes.push(scope);
      }
    }
    const width = Math.max(...rows.map((r) => r.width)) + 2 * BAND.pad;
    const height = rows.reduce((a, r) => a + r.height + (r.first ? BAND.padTop : BAND.padInner) + 2 * GUTTER.min, 0);
    return { rows, score: Math.abs(Math.log(width / height / TARGET_ASPECT)) };
  };
  const widths = [...sizes.values()].map((x) => x.width);
  const candidates = [...new Set([Math.max(...widths), ...layers.flatMap((layer) => {
    const ws = orderedScopes.get(layer).map((scope) => sizes.get(`${layer}|${scope}`).width);
    return ws.flatMap((_, i) => ws.slice(i).map((__, j) => ws.slice(i, i + j + 1).reduce((a, w) => a + w, 0) + j * SCOPE_GAP));
  })])].filter((t) => t >= Math.max(...widths)).sort((a, b) => a - b);
  const rows = candidates.map(pack).reduce((best, x) => (x.score < best.score - 1e-9 ? x : best)).rows;
  rows.forEach((r, i) => { r.last = !rows[i + 1] || rows[i + 1].layer !== r.layer; });
  return rows;
}

/** True when the box of `c` lists the association end as an attribute (same name as the role). */
export const shownAsAttribute = (c, r) => !!r.role && (c.attributes || []).some((a) => a.name === r.role);

/**
 * The relations drawn as lines between the given classes, each with a stable id
 * (`<source>#<index in its relations>`). `all` true keeps every relation (the explorer's
 * "every association as a line" switch).
 */
export function drawnRelations(classes, { all = false } = {}) {
  const byName = new Map(classes.map((c) => [c.name, c]));
  const out = [];
  for (const c of classes) {
    (c.relations || []).forEach((r, i) => {
      const t = byName.get(r.target);
      if (!t || t === c) return;
      if (!all && STRUCTURAL.has(r.type) && blockOf(c) !== blockOf(t) && shownAsAttribute(c, r)) return;
      out.push({ id: `${c.name}#${i}`, source: c.name, target: r.target, rel: r });
    });
  }
  return out;
}

const labelsOf = (rel) => relationLabels(rel).map((l) => ({
  text: l.text, width: l.width, height: l.height, where: l.where,
  layoutOptions: { 'elk.edgeLabels.placement': l.where === 'head' ? 'HEAD' : l.where === 'tail' ? 'TAIL' : 'CENTER' },
}));

/**
 * Lays out the classes and returns the scene every renderer draws: bands, scope containers,
 * classes (with their measures) and relations (with their points and labels).
 * `elk` is an ELK instance (elkjs); `options` as in drawnRelations.
 */
export async function layoutDiagram(classes, elk, options = {}) {
  const byName = new Map(classes.map((c) => [c.name, c]));
  const measures = new Map(classes.map((c) => [c.name, measureClass(c)]));
  const relations = drawnRelations(classes, options);
  const layers = await planRows(classes, measures, relations, elk);
  const rowIndex = new Map(layers.flatMap((row, i) => row.scopes.map((scope) => [`${row.layer}|${scope}`, i])));
  const rowOf = (name) => rowIndex.get(blockOf(byName.get(name)));

  // Each line between bands is split into: the part inside the source band (class -> port),
  // one gutter part per gutter it crosses, a pass-through part in each band it skips, and the
  // part inside the target band (port -> class). Lines into the same class with the same kind
  // share the entry port, as UML's shared target style.
  const pieces = new Map(relations.map((e) => [e.id, []]));
  const bandEdges = layers.map(() => []);
  const bandPorts = layers.map(() => new Map());
  const entryPorts = new Map();
  const port = (row, id, side, owner) => {
    if (!bandPorts[row].has(id)) bandPorts[row].set(id, { id, side, owner, nets: [] });
    return bandPorts[row].get(id);
  };
  const crossing = [];
  for (const e of relations) {
    const a = rowOf(e.source);
    const b = rowOf(e.target);
    if (a === b) {
      bandEdges[a].push({ id: e.id, sources: [e.source], targets: [e.target], labels: labelsOf(e.rel) });
      pieces.get(e.id).push({ kind: 'band', row: a, edge: e.id });
      continue;
    }
    // Lines point up (inward); an outward line (a model error the checker reports) is drawn too.
    const up = b < a;
    const exitSide = up ? 'NORTH' : 'SOUTH';
    const entrySide = up ? 'SOUTH' : 'NORTH';
    const out = port(a, `out:${e.id}`, exitSide, e.source);
    bandEdges[a].push({ id: `${e.id}@out`, sources: [e.source], targets: [out.id], labels: labelsOf(e.rel) });
    pieces.get(e.id).push({ kind: 'band', row: a, edge: `${e.id}@out` });
    let prev = out;
    const step = up ? -1 : 1;
    for (let row = a + step; row !== b; row += step) {
      const inP = port(row, `in:${e.id}@${row}`, entrySide, null);
      const outP = port(row, `out:${e.id}@${row}`, exitSide, null);
      crossing.push({ id: e.id, from: prev, to: inP, rowFrom: row - step, rowTo: row });
      pieces.get(e.id).push({ kind: 'gutter', between: [row - step, row], from: prev.id, to: inP.id });
      bandEdges[row].push({ id: `${e.id}@pass${row}`, sources: [inP.id], targets: [outP.id], labels: [] });
      pieces.get(e.id).push({ kind: 'band', row, edge: `${e.id}@pass${row}` });
      prev = outP;
    }
    const key = `in:${e.target}:${e.rel.type}`;
    const inP = port(b, key, entrySide, null);
    crossing.push({ id: e.id, from: prev, to: inP, rowFrom: b - step, rowTo: b });
    pieces.get(e.id).push({ kind: 'gutter', between: [b - step, b], from: prev.id, to: inP.id });
    if (!entryPorts.has(key)) {
      entryPorts.set(key, `${key}@in`);
      bandEdges[b].push({ id: `${key}@in`, sources: [inP.id], targets: [e.target], labels: [] });
    }
    pieces.get(e.id).push({ kind: 'band', row: b, edge: entryPorts.get(key) });
  }
  for (const c of crossing) {
    c.from.nets.push(c);
    c.to.nets.push(c);
  }

  // Two sweeps: from the top (each band's top ports follow the band above) and from the bottom
  // (each band's bottom ports follow the band below). The one with fewer crossings is kept.
  const context = { classes, byName, measures, layers, relations, pieces, bandEdges, bandPorts, crossing, elk };
  let best = null;
  for (const sweep of ['down', 'up']) {
    const scene = await sweepBands(context, sweep);
    scene.crossings = countCrossings(scene);
    if (!best || scene.crossings < best.crossings) best = scene;
  }
  return best;
}

async function sweepBands({ classes, byName, measures, layers, relations, pieces, bandEdges, bandPorts, crossing, elk }, sweep) {
  const bands = new Array(layers.length);
  const portX = new Map();
  const portY = new Map();
  const fixedSide = sweep === 'down' ? 'NORTH' : 'SOUTH';
  const rows = layers.map((_, i) => i);
  if (sweep === 'up') rows.reverse();
  for (const [k, row] of rows.entries()) {
    const plan = layers[row];
    const layer = plan.layer;
    const cs = classes.filter((c) => c.layer === layer && plan.scopes.includes(c.scope));
    const scopes = plan.scopes.filter((scope) => cs.some((c) => c.scope === scope));
    const ports = [...bandPorts[row].values()];
    // Where the other end of a port's lines sits, in the band laid out before this one.
    const other = (p) => {
      const xs = p.nets.map((n) => portX.get(n.from === p ? n.to.id : n.from.id)).filter((x) => x !== undefined);
      return xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : null;
    };
    const north = ports.filter((p) => p.side === 'NORTH');
    const south = ports.filter((p) => p.side === 'SOUTH');
    const facing = fixedSide === 'NORTH' ? north : south;
    const fixed = k > 0 && facing.length > 0 && facing.every((p) => other(p) !== null);
    if (fixed) facing.sort((p, q) => other(p) - other(q) || (p.id < q.id ? -1 : 1));
    // A port is a small node held in the top (or bottom) layer of the band: ELK Layered does not
    // connect the root's own ports to nested nodes. Semi-interactive crossing minimization keeps
    // the order of the ports that face the band laid out before, given as positions.
    const portNode = (p, i, top) => {
      const options = { 'elk.layered.layering.layerConstraint': top ? 'LAST_SEPARATE' : 'FIRST_SEPARATE' };
      if (fixed && (top ? 'NORTH' : 'SOUTH') === fixedSide) options['elk.position'] = `(${i * 100},0)`;
      return { id: p.id, width: PORT, height: PORT, layoutOptions: options };
    };
    const graph = {
      id: `band:${layer}:${row}`,
      layoutOptions: {
        ...ELK_OPTIONS,
        ...(fixed ? { 'elk.layered.crossingMinimization.semiInteractive': 'true' } : {}),
        'elk.spacing.nodeNode': String(SCOPE_GAP),
        'elk.padding': `[top=${plan.first ? BAND.padTop : BAND.padInner},left=${BAND.pad},bottom=${plan.last ? BAND.pad : BAND.padInner},right=${BAND.pad}]`,
      },
      children: [
        ...scopes.map((scope) => ({
          id: `scope:${layer}:${scope}`,
          layoutOptions: SCOPE_OPTIONS,
          children: cs.filter((c) => c.scope === scope).map((c) => ({ id: c.name, width: measures.get(c.name).node.width, height: measures.get(c.name).node.height })),
        })),
        ...north.map((p, i) => portNode(p, i, true)),
        ...south.map((p, i) => portNode(p, i, false)),
      ],
      edges: bandEdges[row],
    };
    const laid = await elk.layout(graph);
    const placed = new Map((laid.children || []).filter((n) => bandPorts[row].has(n.id)).map((n) => [n.id, n]));
    // Shift the band so its facing ports sit, on the median, in line with the ports they meet.
    let dx = 0;
    if (k > 0) {
      const ds = facing.filter((p) => placed.has(p.id) && other(p) !== null)
        .map((p) => other(p) - (placed.get(p.id).x + PORT / 2)).sort((x, y) => x - y);
      if (ds.length) dx = ds[Math.floor(ds.length / 2)];
    }
    bands[row] = { row, layer, plan, laid, dx, placed };
    for (const [id, n] of placed) {
      portX.set(id, n.x + PORT / 2 + dx);
      portY.set(id, { row, y: bandPorts[row].get(id).side === 'NORTH' ? n.y : n.y + PORT });
    }
  }

  // Every row keeps its shift towards the ports it meets, but stays inside the widest row, so the
  // diagram is as wide as its widest row and no wider.
  const widest = Math.max(...bands.map((b) => b.laid.width));
  for (const b of bands) {
    b.dx = Math.min(Math.max(b.dx, 0), widest - b.laid.width);
    for (const [id, n] of b.placed) portX.set(id, n.x + PORT / 2 + b.dx);
  }
  // Stack the bands with room for the gutter tracks between them.
  const tracks = [];
  let y = 0;
  for (let row = 0; row < bands.length; row++) {
    bands[row].dy = y;
    y += bands[row].laid.height;
    if (row < bands.length - 1) {
      const nets = crossing.filter((c) => Math.min(c.rowFrom, c.rowTo) === row);
      const assigned = assignTracks(nets.map((n) => ({ n, x1: portX.get(n.from.id), x2: portX.get(n.to.id), up: n.rowTo < n.rowFrom })));
      const count = assigned.length ? Math.max(...assigned.map((t) => t.track)) + 1 : 0;
      const height = Math.max(GUTTER.min, 2 * GUTTER.margin + Math.max(0, count - 1) * GUTTER.track);
      tracks.push({ row, top: y, height, assigned });
      y += height;
    }
  }
  const width = Math.max(...bands.map((b) => b.dx + b.laid.width));
  return assemble({ classes, byName, measures, relations, pieces, bands, tracks, portX, portY, width, height: y });
}

/**
 * Gives every net in a gutter a track (0 = the top one). Two nets whose horizontal spans
 * overlap get an order that avoids a crossing: of two nets moving right, the one that starts
 * further left runs higher; of two moving left, the one that starts further right runs higher.
 * Nets into the same port behave as one tree. Cycles (from ports that could not be ordered)
 * are broken by position, which may cost a crossing.
 */
export function assignTracks(nets) {
  // Lower x1 is the bottom end (lower band) when the net goes up; normalize to bottom -> top.
  const items = nets.map((it, i) => {
    const bottom = it.up ? it.x1 : it.x2;
    const top = it.up ? it.x2 : it.x1;
    return { ...it, i, bottom, top, lo: Math.min(bottom, top), hi: Math.max(bottom, top), right: top > bottom };
  });
  const straight = (a) => Math.abs(a.top - a.bottom) < 0.5;
  const before = new Map(items.map((a) => [a.i, new Set()]));
  for (const a of items) {
    for (const b of items) {
      if (a.i >= b.i || straight(a) || straight(b)) continue;
      if (a.hi <= b.lo || b.hi <= a.lo) continue;
      let first = null;
      if (a.right && b.right) first = a.bottom < b.bottom ? a : b;
      else if (!a.right && !b.right) first = a.bottom > b.bottom ? a : b;
      else first = a.right ? (a.top <= b.top ? a : b) : (b.top <= a.top ? b : a);
      const second = first === a ? b : a;
      if (Math.abs(a.top - b.top) < 0.5) continue; // same target port: a tree, any order works
      before.get(second.i).add(first.i);
    }
  }
  const track = new Map();
  const visiting = new Set();
  const depth = (i) => {
    if (track.has(i)) return track.get(i);
    if (visiting.has(i)) return 0;
    visiting.add(i);
    let d = 0;
    for (const j of before.get(i)) d = Math.max(d, depth(j) + 1);
    visiting.delete(i);
    track.set(i, d);
    return d;
  };
  return items.map((a) => ({ n: a.n, x1: a.x1, x2: a.x2, track: straight(a) ? 0 : depth(a.i) }));
}

function assemble({ classes, byName, measures, relations, pieces, bands, tracks, portX, portY, width, height }) {
  const shift = (p, b) => ({ x: p.x + b.dx, y: p.y + b.dy });
  const containers = [];
  const nodes = [];
  const bandEdge = new Map();
  // One band per layer spans the whole width and all the rows of that layer, gutters included.
  for (const layer of [...new Set(bands.map((b) => b.layer))]) {
    const rows = bands.filter((b) => b.layer === layer);
    const top = rows[0].dy;
    const bottom = rows[rows.length - 1].dy + rows[rows.length - 1].laid.height;
    containers.push({ id: `band:${layer}`, kind: 'band', layer, x: 0, y: top, width, height: bottom - top, title: BAND_TITLE[layer] });
  }
  for (const b of bands) {
    const L = b.laid;
    for (const s of (L.children || []).filter((n) => n.id.startsWith('scope:'))) {
      const scope = s.id.split(':')[2];
      containers.push({ id: s.id, kind: 'scope', layer: b.layer, scope, x: s.x + b.dx, y: s.y + b.dy, width: s.width, height: s.height, title: scopeTitle(scope) });
      for (const n of s.children || []) nodes.push({ id: n.id, x: n.x + b.dx, y: n.y + b.dy, width: n.width, height: n.height, cls: byName.get(n.id), m: measures.get(n.id) });
    }
    const walk = (g) => {
      for (const e of g.edges || []) {
        const sec = (e.sections || [])[0];
        if (!sec) continue;
        bandEdge.set(e.id, {
          points: [sec.startPoint, ...(sec.bendPoints || []), sec.endPoint].map((p) => shift(p, b)),
          labels: (e.labels || []).map((l) => ({ text: l.text, where: l.where, x: l.x + b.dx, y: l.y + b.dy, width: l.width, height: l.height })),
        });
      }
      for (const ch of g.children || []) walk(ch);
    };
    walk(L);
  }
  const trackOf = new Map();
  for (const t of tracks) for (const a of t.assigned) trackOf.set(`${a.n.from.id}->${a.n.to.id}`, { t, a });
  const edges = [];
  for (const e of relations) {
    const points = [];
    const labels = [];
    for (const p of pieces.get(e.id)) {
      if (p.kind === 'band') {
        const be = bandEdge.get(p.edge);
        if (!be) continue;
        points.push(...be.points);
        labels.push(...be.labels);
      } else {
        const { t, a } = trackOf.get(`${p.from}->${p.to}`);
        const yTop = t.top;
        const yTrack = yTop + GUTTER.margin + a.track * GUTTER.track;
        const x1 = portX.get(p.from);
        const x2 = portX.get(p.to);
        const py = (id) => portY.get(id).y + bands[portY.get(id).row].dy;
        const y1 = py(p.from);
        const y2 = py(p.to);
        if (Math.abs(x1 - x2) < 0.5) points.push({ x: x1, y: y1 }, { x: x1, y: y2 });
        else points.push({ x: x1, y: y1 }, { x: x1, y: yTrack }, { x: x2, y: yTrack }, { x: x2, y: y2 });
      }
    }
    const nodeOf = new Map(nodes.map((n) => [n.id, n]));
    let pts = simplify(points);
    orthogonalize(pts);
    pts = attachEnd(pts, nodeOf.get(e.source), false);
    pts = attachEnd(pts, nodeOf.get(e.target), true);
    pts = simplify(removeJogs(simplify(pts)));
    let fixed = false;
    for (let min = END_MIN; min <= 96 && !fixed; min += 6) {
      const cleared = simplify(clearEnds(pts, markerEnd(e.rel), min));
      if (cleanRoute(cleared, nodes, e)) {
        pts = cleared;
        fixed = true;
      }
    }
    if (!fixed) {
      const side = sideEntry(pts, nodeOf.get(markerEnd(e.rel) === 'head' ? e.target : e.source), markerEnd(e.rel), (c) => cleanRoute(c, nodes, e));
      if (side) pts = side;
    }
    edges.push({ id: e.id, source: e.source, target: e.target, rel: e.rel, points: pts, labels });
  }
  const scene = { width, height, containers, nodes, edges };
  spreadEnds(scene);
  placeLabels(scene);
  placeTitles(scene);
  return scene;
}

/**
 * Joins one end of a line to its class box at a right angle (decision 8). ELK ends a line on the
 * node it placed, which also holds the template box and the pattern note, so the end may lie on
 * those or run along the box. The line is cut back to its last point outside the node, then led
 * to the nearest side of the box: straight down or up to the top or bottom side (clear of the
 * template box), or across to the left or right side (clear of the note).
 */
export function attachEnd(points, node, atEnd) {
  if (!node || points.length < 2) return points;
  const pts = atEnd ? [...points].reverse() : [...points];
  const m = node.m;
  const box = { x: node.x + m.box.x, y: node.y + m.box.y, w: m.box.width, h: m.box.height };
  const area = { x: node.x, y: node.y, w: node.width, h: node.height };
  const inside = (p) => p.x > area.x - 0.5 && p.x < area.x + area.w + 0.5 && p.y > area.y - 0.5 && p.y < area.y + area.h + 0.5;
  let k = 0;
  while (k < pts.length - 1 && inside(pts[k])) k += 1;
  let o = pts[k];
  let rest = pts.slice(k);
  if (inside(o)) {
    // The whole line lies on the node (a very short line): leave from the top.
    o = { x: box.x + box.w / 2, y: area.y - 12 };
    rest = [o];
  }
  const templateLeft = m.template ? box.x + box.w + 14 - m.template.width : Infinity;
  const xRange = [box.x + 8, Math.min(box.x + box.w, templateLeft) - 8];
  const busyRight = [m.template ? [node.y, node.y + m.template.height] : null, m.comment ? [box.y, box.y + m.comment.height] : null].filter(Boolean);
  const clamp = (v, lo, hi) => Math.min(Math.max(v, lo), Math.max(lo, hi));
  let head;
  if (o.y <= area.y) {
    const x = clamp(o.x, xRange[0], xRange[1]);
    head = [{ x, y: box.y }, { x, y: o.y }];
  } else if (o.y >= area.y + area.h) {
    const x = clamp(o.x, box.x + 8, box.x + box.w - 8);
    head = [{ x, y: box.y + box.h }, { x, y: o.y }];
  } else if (o.x <= area.x) {
    const y = clamp(o.y, box.y + 6, box.y + box.h - 6);
    head = [{ x: box.x, y }, { x: o.x, y }];
  } else {
    // From the right: below the template box and the note when the box leaves room for it.
    const free = Math.max(box.y + 6, ...busyRight.map(([, b]) => b + 6));
    if (free <= box.y + box.h - 6) {
      const y = clamp(o.y, free, box.y + box.h - 6);
      head = [{ x: box.x + box.w, y }, { x: o.x, y }];
    } else {
      const x = clamp(o.x, box.x + 8, box.x + box.w - 8);
      const below = area.y + area.h + 12;
      head = [{ x, y: box.y + box.h }, { x, y: below }, { x: o.x, y: below }];
    }
  }
  const out = [...head, ...rest];
  return atEnd ? out.reverse() : out;
}

/**
 * Moves the end of a line from the border of the node ELK placed (which also holds the template
 * box and the pattern note) onto the class box itself, keeping the line orthogonal.
 */
export function snapEnd(points, node, atEnd) {
  if (!node || points.length < 2) return;
  const box = { x: node.x + node.m.box.x, y: node.y + node.m.box.y, w: node.m.box.width, h: node.m.box.height };
  const i = atEnd ? points.length - 1 : 0;
  const j = atEnd ? points.length - 2 : 1;
  const p = points[i];
  const q = points[j];
  const vertical = Math.abs(p.x - q.x) < 0.01;
  if (vertical) {
    const x = Math.min(Math.max(p.x, box.x + 8), box.x + box.w - 8);
    const y = Math.abs(p.y - node.y) < Math.abs(p.y - (node.y + node.height)) ? box.y : box.y + box.h;
    // Slide the last vertical run sideways; the run before it (horizontal) follows.
    if (points.length > 2) q.x = x;
    p.x = x;
    p.y = y;
  } else {
    const y = Math.min(Math.max(p.y, box.y + 6), box.y + box.h - 6);
    const x = Math.abs(p.x - node.x) < Math.abs(p.x - (node.x + node.width)) ? box.x : box.x + box.w;
    if (y !== p.y) q.y = y;
    p.x = x;
    p.y = y;
  }
}

/** Inserts an elbow wherever two consecutive points are not on one horizontal or vertical line. */
export function orthogonalize(points) {
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1];
    const b = points[i];
    if (Math.abs(a.x - b.x) > 0.01 && Math.abs(a.y - b.y) > 0.01) {
      const mid = (a.y + b.y) / 2;
      points.splice(i, 0, { x: a.x, y: mid }, { x: b.x, y: mid });
      i += 2;
    }
  }
}

/** Joins the parts of a line: drops repeated points and points in the middle of a straight run. */
export function simplify(points) {
  const out = [];
  for (const p of points) {
    const last = out[out.length - 1];
    if (last && Math.abs(last.x - p.x) < 0.01 && Math.abs(last.y - p.y) < 0.01) continue;
    out.push({ x: p.x, y: p.y });
    while (out.length >= 3) {
      const [a, b, c] = out.slice(-3);
      const collinear = (Math.abs(a.x - b.x) < 0.01 && Math.abs(b.x - c.x) < 0.01) || (Math.abs(a.y - b.y) < 0.01 && Math.abs(b.y - c.y) < 0.01);
      if (!collinear) break;
      out.splice(out.length - 2, 1);
    }
  }
  return out;
}

/** Crossings between the lines of a scene (segments of different relations that cross). */
export function countCrossings(scene) {
  const segs = scene.edges.map((e) => e.points.slice(1).map((p, i) => [e.points[i], p]));
  let n = 0;
  for (let i = 0; i < segs.length; i++) {
    for (let j = i + 1; j < segs.length; j++) {
      if (scene.edges[i].target === scene.edges[j].target && scene.edges[i].rel.type === scene.edges[j].rel.type) continue;
      for (const a of segs[i]) for (const b of segs[j]) {
        const av = Math.abs(a[0].x - a[1].x) < 0.01;
        const bv = Math.abs(b[0].x - b[1].x) < 0.01;
        if (av === bv) continue;
        const v = av ? a : b;
        const h = av ? b : a;
        const x = v[0].x;
        const yy = h[0].y;
        if (x > Math.min(h[0].x, h[1].x) + 0.5 && x < Math.max(h[0].x, h[1].x) - 0.5 && yy > Math.min(v[0].y, v[1].y) + 0.5 && yy < Math.max(v[0].y, v[1].y) - 0.5) n++;
      }
    }
  }
  return n;
}


/**
 * The lines that cross a class box (decision 8): every segment of a relation that passes through
 * the box of a class other than its own two ends. The generator fails on any of them.
 */
export function linesThroughBoxes(scene) {
  const out = [];
  const boxes = scene.nodes.map((n) => ({ id: n.id, x: n.x + n.m.box.x, y: n.y + n.m.box.y, w: n.m.box.width, h: n.m.box.height }));
  for (const e of scene.edges) {
    for (let i = 1; i < e.points.length; i++) {
      const a = e.points[i - 1];
      const b = e.points[i];
      for (const box of boxes) {
        const x1 = Math.min(a.x, b.x);
        const x2 = Math.max(a.x, b.x);
        const y1 = Math.min(a.y, b.y);
        const y2 = Math.max(a.y, b.y);
        if (x2 > box.x + 1 && x1 < box.x + box.w - 1 && y2 > box.y + 1 && y1 < box.y + box.h - 1) out.push({ edge: e.id, box: box.id });
      }
    }
  }
  return out;
}

/** The rectangles a line must not enter: the template box and the pattern note of each class. */
export function decorations(scene) {
  const out = [];
  for (const n of scene.nodes) {
    const m = n.m;
    const bx = n.x + m.box.x;
    const by = n.y + m.box.y;
    if (m.template) out.push({ id: n.id, kind: 'template', x: bx + m.box.width + 14 - m.template.width, y: n.y, w: m.template.width, h: m.template.height });
    if (m.comment) out.push({ id: n.id, kind: 'note', x: bx + m.box.width + 18, y: by, w: m.comment.width, h: m.comment.height });
  }
  for (const n of scene.notes || []) out.push({ id: n.id, kind: 'note', x: n.x, y: n.y, w: n.width, h: n.height });
  return out;
}

const segmentsOf = (e) => e.points.slice(1).map((p, i) => [e.points[i], p]);
const boxOf = (n) => ({ id: n.id, x: n.x + n.m.box.x, y: n.y + n.m.box.y, w: n.m.box.width, h: n.m.box.height });
const crossesRect = (a, b, r, inset = 1) => {
  const x1 = Math.min(a.x, b.x);
  const x2 = Math.max(a.x, b.x);
  const y1 = Math.min(a.y, b.y);
  const y2 = Math.max(a.y, b.y);
  return x2 > r.x + inset && x1 < r.x + r.w - inset && y2 > r.y + inset && y1 < r.y + r.h - inset;
};

/** Lines that enter a template box or a note (decision 8 holds for them as for class boxes). */
export function linesThroughDecorations(scene) {
  const out = [];
  const decos = decorations(scene);
  for (const e of scene.edges) for (const [a, b] of segmentsOf(e)) for (const d of decos) if (crossesRect(a, b, d)) out.push({ edge: e.id, box: `${d.kind} of ${d.id}` });
  return out;
}

/**
 * Lines that run along the border of a class box (they read as part of the outline), and line ends
 * that do not meet their box at a right angle (decision 8). Any box counts, the line's own included.
 */
export function linesAlongBorders(scene) {
  const out = [];
  const boxes = scene.nodes.map(boxOf);
  const near = 2.5;
  for (const e of scene.edges) {
    for (const [a, b] of segmentsOf(e)) {
      const horizontal = Math.abs(a.y - b.y) < 0.01;
      for (const r of boxes) {
        if (horizontal) {
          const lo = Math.max(Math.min(a.x, b.x), r.x);
          const hi = Math.min(Math.max(a.x, b.x), r.x + r.w);
          if (hi - lo > 4 && (Math.abs(a.y - r.y) < near || Math.abs(a.y - (r.y + r.h)) < near)) out.push({ edge: e.id, box: r.id, what: 'runs along the border of' });
        } else {
          const lo = Math.max(Math.min(a.y, b.y), r.y);
          const hi = Math.min(Math.max(a.y, b.y), r.y + r.h);
          if (hi - lo > 4 && (Math.abs(a.x - r.x) < near || Math.abs(a.x - (r.x + r.w)) < near)) out.push({ edge: e.id, box: r.id, what: 'runs along the border of' });
        }
      }
    }
    const nodeOf = new Map(scene.nodes.map((n) => [n.id, n]));
    for (const [end, id] of [[0, e.source], [e.points.length - 1, e.target]]) {
      const n = nodeOf.get(id);
      if (!n || e.points.length < 2) continue;
      const r = boxOf(n);
      const p = e.points[end];
      const q = e.points[end === 0 ? 1 : end - 1];
      const onTopOrBottom = Math.abs(p.y - r.y) < 0.6 || Math.abs(p.y - (r.y + r.h)) < 0.6;
      const vertical = Math.abs(p.x - q.x) < 0.01;
      if (onTopOrBottom !== vertical) out.push({ edge: e.id, box: id, what: 'does not meet at a right angle' });
    }
  }
  return out;
}

/** The rectangle of each label and the end markers of each line, for the label checks. */
const MARKER = 15;
export function labelCollisions(scene) {
  const out = [];
  const boxes = scene.nodes.map(boxOf);
  const decos = decorations(scene);
  const labels = scene.edges.flatMap((e) => e.labels.map((l) => ({ ...l, edge: e.id })));
  const markers = scene.edges.flatMap((e) => (e.points.length < 2 ? [] : [e.points[0], e.points[e.points.length - 1]]).map((p) => ({ edge: e.id, x: p.x - MARKER / 2, y: p.y - MARKER / 2, w: MARKER, h: MARKER })));
  const overlap = (a, b) => a.x < b.x + b.w && b.x < a.x + a.width && a.y < b.y + b.h && b.y < a.y + a.height;
  for (const l of labels) {
    const ownSegs = segmentsOf(scene.edges.find((x) => x.id === l.edge));
    const shared = ([a, b]) => ownSegs.some(([c, d]) => (Math.abs(a.x - b.x) < 0.01 && Math.abs(c.x - d.x) < 0.01 && Math.abs(a.x - c.x) < 0.6) || (Math.abs(a.y - b.y) < 0.01 && Math.abs(c.y - d.y) < 0.01 && Math.abs(a.y - c.y) < 0.6));
    for (const e of scene.edges) {
      if (e.id === l.edge) continue;
      for (const sg of segmentsOf(e)) if (!shared(sg) && crossesRect(sg[0], sg[1], { x: l.x, y: l.y, w: l.width, h: l.height }, 0.5)) { out.push({ label: l.text, edge: l.edge, with: `line ${e.id}` }); break; }
    }
    for (const r of [...boxes, ...decos]) if (overlap(l, r)) out.push({ label: l.text, edge: l.edge, with: `box ${r.id}` });
    for (const m of markers) if (overlap(l, m)) out.push({ label: l.text, edge: l.edge, with: `the end of ${m.edge}` });
    for (const o of labels) if (o !== l && overlap(l, { x: o.x, y: o.y, w: o.width, h: o.height })) out.push({ label: l.text, edge: l.edge, with: `label ${o.text}` });
    // A label belongs next to its own line: within 46 units of one of its segments.
    const own = scene.edges.find((e) => e.id === l.edge);
    const cx = l.x + l.width / 2;
    const cy = l.y + l.height / 2;
    const dist = Math.min(...segmentsOf(own).map(([a, b]) => {
      const x = Math.min(Math.max(cx, Math.min(a.x, b.x)), Math.max(a.x, b.x));
      const y = Math.min(Math.max(cy, Math.min(a.y, b.y)), Math.max(a.y, b.y));
      return Math.max(Math.abs(cx - x) - l.width / 2, 0) + Math.max(Math.abs(cy - y) - l.height / 2, 0);
    }));
    if (dist > 46) out.push({ label: l.text, edge: l.edge, with: 'nothing: it floats away from its line' });
  }
  return out;
}

/**
 * Places every end label next to its own line (A6): a role and multiplicity beside the last
 * segment before the target, a «bind» beside the first segment after the source. Candidates run
 * along the line from the end, on both sides of it, and the first one that touches no other line,
 * box, template box, note, line end or label wins; if none is free, the one with fewest contacts.
 */
export function placeLabels(scene) {
  const boxes = [...scene.nodes.map(boxOf), ...decorations(scene)];
  const segments = scene.edges.flatMap((e) => segmentsOf(e).map(([a, b]) => ({ edge: e.id, a, b })));
  const markers = scene.edges.flatMap((e) => (e.points.length < 2 ? [] : [e.points[0], e.points[e.points.length - 1]]).map((p) => ({ x: p.x - MARKER / 2, y: p.y - MARKER / 2, w: MARKER, h: MARKER })));
  const placed = [];
  // A segment of another line that lies on this line's own path (a shared entry) is part of it.
  const onPath = (sg, own) => own.some(([a, b]) => {
    if (Math.abs(a.x - b.x) < 0.01 && Math.abs(sg.a.x - sg.b.x) < 0.01 && Math.abs(a.x - sg.a.x) < 0.6) return Math.min(sg.a.y, sg.b.y) >= Math.min(a.y, b.y) - 0.6 && Math.max(sg.a.y, sg.b.y) <= Math.max(a.y, b.y) + 0.6;
    if (Math.abs(a.y - b.y) < 0.01 && Math.abs(sg.a.y - sg.b.y) < 0.01 && Math.abs(a.y - sg.a.y) < 0.6) return Math.min(sg.a.x, sg.b.x) >= Math.min(a.x, b.x) - 0.6 && Math.max(sg.a.x, sg.b.x) <= Math.max(a.x, b.x) + 0.6;
    return false;
  });
  const hits = (r, edge) => {
    const own = segmentsOf(scene.edges.find((x) => x.id === edge));
    let n = 0;
    for (const sg of segments) if (sg.edge !== edge && crossesRect(sg.a, sg.b, r, -2) && !onPath(sg, own)) n += 1;
    for (const sg of segments) if (sg.edge === edge && crossesRect(sg.a, sg.b, r, 0.5)) n += 1;
    for (const b of [...boxes, ...markers, ...placed]) if (r.x < b.x + b.w + 2 && b.x < r.x + r.w + 2 && r.y < b.y + b.h + 2 && b.y < r.y + r.h + 2) n += 1;
    return n;
  };
  for (const e of scene.edges) {
    for (const l of e.labels) {
      if (e.points.length < 2) continue;
      const fromEnd = l.where !== 'tail';
      const path = fromEnd ? [...e.points].reverse() : e.points;
      const candidates = [];
      let walked = 0;
      for (let i = 0; i < path.length - 1 && walked < LABEL_REACH - 30; i++) {
        const a = path[i];
        const b = path[i + 1];
        const len = Math.hypot(b.x - a.x, b.y - a.y);
        const vertical = Math.abs(a.x - b.x) < 0.01;
        for (let t = i === 0 ? 16 : 0; t <= len; t += 4) {
          if (walked + t > LABEL_REACH - 30) break;
          const p = { x: a.x + ((b.x - a.x) * t) / len, y: a.y + ((b.y - a.y) * t) / len };
          if (vertical) {
            const y = b.y > a.y ? p.y : p.y - l.height;
            for (const gap of [5, 16, 30, 44]) candidates.push({ x: p.x + gap, y }, { x: p.x - gap - l.width, y });
          } else {
            const x = b.x > a.x ? p.x : p.x - l.width;
            for (const gap of [4, 14, 26, 40]) candidates.push({ x, y: p.y - gap - l.height }, { x, y: p.y + gap });
          }
        }
        walked += len;
      }
      let best = null;
      for (const c of candidates) {
        const r = { x: c.x, y: c.y, w: l.width, h: l.height };
        const n = hits(r, e.id);
        if (!best || n < best.n) best = { n, r };
        if (n === 0) break;
      }
      if (best) {
        l.x = best.r.x;
        l.y = best.r.y;
        placed.push(best.r);
      }
    }
  }
}

/**
 * Removes the small steps (under 10 units) where two pieces of one line meet a few units apart:
 * the inner point before the step moves onto the line after it. The two end segments stay.
 */
export function removeJogs(points) {
  const pts = points.map((p) => ({ ...p }));
  const last = pts.length - 1;
  for (let i = 1; i + 1 < last; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    if (len === 0 || len >= 10) continue;
    const prev = pts[i - 1];
    const next = pts[i + 2];
    const axis = Math.abs(a.y - b.y) < 0.01 ? 'x' : Math.abs(a.x - b.x) < 0.01 ? 'y' : null;
    if (!axis) continue;
    if (i - 1 > 0 && Math.abs(prev[axis] - a[axis]) < 0.01) {
      prev[axis] = b[axis];
      a[axis] = b[axis];
    } else if (i + 2 < last && Math.abs(next[axis] - b[axis]) < 0.01) {
      next[axis] = a[axis];
      b[axis] = a[axis];
    }
  }
  return pts;
}

/** The rectangle of each band and scope title, as uml.mjs writes them (A6: no line crosses a title). */
export function titleBoxes(scene) {
  return scene.containers.map((c) => {
    const dx = c.titleDx ?? 0;
    return c.kind === 'band'
      ? { id: c.title, x: c.x + 18 + dx, y: c.y + 12, w: textWidth(`▲  ${c.title}`, 22, true) + 8, h: 30 }
      : { id: c.title, x: c.x + 10 + dx, y: c.y + 12, w: textWidth(c.title, 16, true) + 8, h: 22 };
  });
}

/** Moves each title along the top of its container to the first place no line crosses. */
export function placeTitles(scene) {
  const segments = scene.edges.flatMap((e) => segmentsOf(e));
  for (const c of scene.containers) {
    for (let dx = 0; dx < c.width - 200; dx += 12) {
      c.titleDx = dx;
      const [t] = titleBoxes({ containers: [c] });
      if (!segments.some(([a, b]) => crossesRect(a, b, { ...t, x: t.x - 6, w: t.w + 12 }, 0))) break;
    }
    if (c.titleDx >= c.width - 200) c.titleDx = 0;
  }
}

/** Lines that cross the title of a band or of a module's container. */
export function linesThroughTitles(scene) {
  const out = [];
  const titles = titleBoxes(scene);
  for (const e of scene.edges) for (const [a, b] of segmentsOf(e)) for (const t of titles) if (crossesRect(a, b, t, 0)) out.push({ edge: e.id, box: `title ${t.id}` });
  return out;
}

/** The shortest last segment before a line end: a marker (triangle, arrowhead, diamond) and a clear run. */
export const END_MIN = 24;

/** The end of a line that carries a marker: the diamond at the whole for a composition or an aggregation, the head otherwise. */
export const markerEnd = (rel) => (rel && (rel.type === 'composition' || rel.type === 'aggregation') ? 'tail' : 'head');

const endPairs = (e) => (e.points.length < 2 ? [] : [[e.points[0], e.points[1], e.source, 'tail'], [e.points[e.points.length - 1], e.points[e.points.length - 2], e.target, 'head']]);

/** Line ends whose last segment is shorter than END_MIN, so the turn before it reaches the marker. */
export function shortEnds(scene) {
  const out = [];
  for (const e of scene.edges) {
    if (e.points.length < 3) continue;
    for (const [p, q, box, end] of endPairs(e)) if (end === markerEnd(e.rel) && Math.hypot(p.x - q.x, p.y - q.y) < END_MIN - 0.5) out.push({ edge: e.id, box, end });
  }
  return out;
}

/**
 * Lengthens the end segments of an orthogonal line to END_MIN: the point before each end moves
 * outward along the end segment, and the point before it follows on the same axis, so the line
 * stays orthogonal and the end keeps its place and direction.
 */
export function clearEnds(points, end = 'head', min = END_MIN) {
  const pts = points.map((p) => ({ ...p }));
  if (pts.length < 4) return pts;
  // p is the marker end, q the point before it, r the turn after q, s the point after r.
  const step = end === 'head' ? -1 : 1;
  const pi = end === 'head' ? pts.length - 1 : 0;
  const [p, q, r, s] = [0, 1, 2, 3].map((k) => pts[pi + k * step]);
  const len = Math.hypot(p.x - q.x, p.y - q.y);
  if (len === 0 || len >= END_MIN) return pts;
  const axis = Math.abs(p.x - q.x) < 0.01 ? 'y' : 'x';
  const dir = Math.sign(q[axis] - p[axis]);
  const to = p[axis] + dir * min;
  // The run r → s must still go the same way after the move; when s is the other end (no
  // marker there), a short stub of 4 units is enough to leave its box at a right angle.
  const room = s === pts[pts.length - 1 - pi] ? 4 : 1;
  if ((s[axis] - to) * dir < room) return pts;
  q[axis] = to;
  r[axis] = to;
  return pts;
}

/** True when a route crosses no class box, template box or note, and runs along no border. */
function cleanRoute(points, nodes, e) {
  const mini = { nodes, edges: [{ ...e, points, labels: [] }] };
  return !linesThroughBoxes(mini).length && !linesThroughDecorations(mini).length && !linesAlongBorders(mini).length;
}

/**
 * When there is no room for the last segment above or below the box (two rows close together),
 * the line enters the box from the side that faces it instead: the run before the turn goes on
 * to the height of the side, then across to it.
 */
export function sideEntry(points, node, end, accept) {
  if (!node || points.length < 4) return null;
  const pts = end === 'head' ? points.map((p) => ({ ...p })) : points.map((p) => ({ ...p })).reverse();
  const n = pts.length;
  const [p, q, s] = [pts[n - 1], pts[n - 2], pts[n - 4]];
  if (Math.abs(p.x - q.x) > 0.01 || Math.hypot(p.x - q.x, p.y - q.y) >= END_MIN) return null;
  const b = boxOf(node);
  const x = s.x >= b.x + b.w ? b.x + b.w : s.x <= b.x ? b.x : null;
  if (x === null || Math.abs(s.x - x) < END_MIN) return null;
  for (let y = b.y + b.h / 2; y > b.y + 6; y -= 8) {
    for (const yy of [y, b.y + b.h - (y - b.y)]) {
      const route = [...pts.slice(0, n - 3), { x: s.x, y: yy }, { x, y: yy }];
      const out = simplify(end === 'head' ? route : route.reverse());
      if (accept(out)) return out;
    }
  }
  return null;
}

/** Pairs of line ends that meet one box closer than a marker apart, so their markers overlap. */
export function sharedEnds(scene) {
  const ends = scene.edges.flatMap((e) => endPairs(e).map(([p, q, box]) => ({ edge: e.id, p, q, box })));
  const out = [];
  for (let i = 0; i < ends.length; i++) {
    for (let j = i + 1; j < ends.length; j++) {
      const a = ends[i];
      const b = ends[j];
      if (a.box !== b.box || a.edge === b.edge) continue;
      if (Math.abs(a.p.x - b.p.x) < MARKER + 3 && Math.abs(a.p.y - b.p.y) < MARKER + 3 && !(Math.abs(a.p.x - b.p.x) < 0.5 && Math.abs(a.p.y - b.p.y) < 0.5 && sameKind(scene, a.edge, b.edge))) out.push({ edges: [a.edge, b.edge], box: a.box });
    }
  }
  return out;
}

// Two ends of the same kind of relation at one point share one marker on purpose (a merged entry).
function sameKind(scene, a, b) {
  const ra = scene.edges.find((e) => e.id === a).rel;
  const rb = scene.edges.find((e) => e.id === b).rel;
  return !!ra && !!rb && ra.type === rb.type && ra.target === rb.target;
}

/**
 * Moves a line end aside along the side of its box when another end meets the box too close: the
 * end and the point before it slide together, so the end segment stays at a right angle.
 */
export function spreadEnds(scene) {
  const boxes = new Map(scene.nodes.map((n) => [n.id, boxOf(n)]));
  const tried = new Set();
  for (let round = 0; round < 60; round++) {
    const clash = sharedEnds(scene).find((c) => !tried.has(c.edges.join()));
    if (!clash) return;
    tried.add(clash.edges.join());
    for (const id of [clash.edges[1], clash.edges[0]]) {
      const e = scene.edges.find((x) => x.id === id);
      const atEnd = e.target === clash.box;
      const pi = atEnd ? e.points.length - 1 : 0;
      const qi = atEnd ? e.points.length - 2 : 1;
      const p = e.points[pi];
      const q = e.points[qi];
      const r = boxes.get(clash.box);
      const vertical = Math.abs(p.x - q.x) < 0.01;
      const axis = vertical ? 'x' : 'y';
      const lo = (vertical ? r.x : r.y) + 8;
      const hi = (vertical ? r.x + r.w : r.y + r.h) - 8;
      const ends = scene.edges.filter((x) => x !== e).flatMap((x) => [[x.points[0], x.source], [x.points[x.points.length - 1], x.target]]).filter(([, b]) => b === clash.box).map(([pt]) => pt);
      const free = (v) => v >= lo && v <= hi && ends.every((o) => Math.abs(o[axis] - v) >= MARKER + 6 || Math.abs((vertical ? o.y : o.x) - (vertical ? p.y : p.x)) > 1);
      let moved = false;
      for (let d = MARKER + 6; d < 400 && !moved; d += 6) {
        for (const v of [p[axis] + d, p[axis] - d]) {
          if (moved || !free(v)) continue;
          const pts = e.points.map((x) => ({ ...x }));
          pts[pi][axis] = v;
          pts[qi][axis] = v;
          if (!cleanRoute(pts, scene.nodes, e)) continue;
          e.points.splice(0, e.points.length, ...simplify(pts));
          moved = true;
        }
      }
      if (moved) break;
    }
  }
}

/** Role and multiplicity labels that lie farther than LABEL_REACH from the end they name. */
export const LABEL_REACH = 140;
export function labelsFarFromEnd(scene) {
  const out = [];
  for (const e of scene.edges) {
    if (e.points.length < 2) continue;
    for (const l of e.labels) {
      const end = l.where === 'tail' ? e.points[0] : e.points[e.points.length - 1];
      const x = Math.min(Math.max(end.x, l.x), l.x + l.width);
      const y = Math.min(Math.max(end.y, l.y), l.y + l.height);
      if (Math.hypot(end.x - x, end.y - y) > LABEL_REACH) out.push({ edge: e.id, label: l.text });
    }
  }
  return out;
}
