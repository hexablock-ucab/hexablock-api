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
import { measureClass, relationLabels } from './uml.mjs';

/** Bands from the top: the arrows of the Dependency Rule point up, to the domain. */
export const LAYER_ORDER = ['domain', 'application', 'adapters', 'frameworks'];

export const BAND_TITLE = {
  domain: 'Domain (entities)',
  application: 'Application (use cases)',
  adapters: 'Interface adapters',
  frameworks: 'Frameworks and drivers',
};

/** The title of a module's container: `shared` is the shared kernel, every other one a module. */
export const scopeTitle = (scope) => (scope === 'shared' ? 'shared (src/shared)' : `${scope} module`);

const STRUCTURAL = new Set(['association', 'aggregation', 'composition']);
const GUTTER = { margin: 28, track: 9, min: 70 };
const BAND = { padTop: 58, pad: 26 };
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
  text: l.text, width: l.width, height: l.height,
  layoutOptions: { 'elk.edgeLabels.placement': l.where === 'head' ? 'HEAD' : 'CENTER' },
}));

/**
 * Lays out the classes and returns the scene every renderer draws: bands, scope containers,
 * classes (with their measures) and relations (with their points and labels).
 * `elk` is an ELK instance (elkjs); `options` as in drawnRelations.
 */
export async function layoutDiagram(classes, elk, options = {}) {
  const byName = new Map(classes.map((c) => [c.name, c]));
  const measures = new Map(classes.map((c) => [c.name, measureClass(c)]));
  const layers = LAYER_ORDER.filter((l) => classes.some((c) => c.layer === l));
  const rowOf = (name) => layers.indexOf(byName.get(name).layer);
  const relations = drawnRelations(classes, options);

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
    const layer = layers[row];
    const cs = classes.filter((c) => c.layer === layer);
    const scopes = [...new Set(cs.map((c) => c.scope))];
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
      id: `band:${layer}`,
      layoutOptions: {
        ...ELK_OPTIONS,
        ...(fixed ? { 'elk.layered.crossingMinimization.semiInteractive': 'true' } : {}),
        'elk.padding': `[top=${BAND.padTop},left=${BAND.pad},bottom=${BAND.pad},right=${BAND.pad}]`,
      },
      children: [
        ...scopes.map((scope) => ({
          id: `scope:${layer}:${scope}`,
          layoutOptions: { 'elk.padding': '[top=46,left=18,bottom=18,right=18]', 'elk.layered.wrapping.strategy': 'MULTI_EDGE', 'elk.aspectRatio': '1.4', 'elk.layered.wrapping.additionalEdgeSpacing': '12' },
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
    bands[row] = { row, layer, laid, dx };
    for (const [id, n] of placed) {
      portX.set(id, n.x + PORT / 2 + dx);
      portY.set(id, { row, y: bandPorts[row].get(id).side === 'NORTH' ? n.y : n.y + PORT });
    }
  }

  // Stack the bands with room for the gutter tracks between them.
  const tracks = [];
  let y = 0;
  const minX = Math.min(...bands.map((b) => b.dx));
  for (const b of bands) b.dx -= minX;
  for (const [id, x] of portX) portX.set(id, x - minX);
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
  for (const b of bands) {
    const L = b.laid;
    // Bands span the whole width, so each layer reads as one stripe whatever its contents' offset.
    containers.push({ id: `band:${b.layer}`, kind: 'band', layer: b.layer, x: 0, y: b.dy, width, height: L.height, title: BAND_TITLE[b.layer] });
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
          labels: (e.labels || []).map((l) => ({ text: l.text, x: l.x + b.dx, y: l.y + b.dy, width: l.width, height: l.height })),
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
    const pts = simplify(points);
    const nodeOf = new Map(nodes.map((n) => [n.id, n]));
    snapEnd(pts, nodeOf.get(e.source), false);
    snapEnd(pts, nodeOf.get(e.target), true);
    orthogonalize(pts);
    edges.push({ id: e.id, source: e.source, target: e.target, rel: e.rel, points: pts, labels });
  }
  return { width, height, containers, nodes, edges };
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
        if (box.id === e.source || box.id === e.target) continue;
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
