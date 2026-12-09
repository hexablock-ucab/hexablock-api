/**
 * UML 2.5 class boxes and relations as SVG, shared by the static class diagram and the explorer.
 *
 * Pure and browser-safe: no imports, no I/O and no DOM. The generator imports it in Node, and it
 * inlines the same source in class-explorer.html, so the image and the explorer cannot draw a
 * class differently. Sizes come from a table of font widths, not from a browser, so the layout is
 * the same on every machine and `generate.mjs --check` can compare the output byte by byte.
 */

// ------------------------------------------------------------------ text metrics

/** Advance widths of Arial (per 1000 em), read from the font files; italic shares the regular ones. */
const CHARS = ' !"#$%&\'()*+,-./0123456789:;<=>?@ABCDEFGHIJKLMNOPQRSTUVWXYZ[\\]^_`abcdefghijklmnopqrstuvwxyz{|}~«»▲■◄►●→…áéíóúñ·—–';
const REGULAR = [278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556, 1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556, 333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556, 556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584, 556, 556, 990, 604, 990, 990, 604, 1000, 1000, 556, 556, 278, 556, 556, 556, 333, 1000, 556];
const BOLD = [278, 333, 474, 556, 556, 889, 722, 238, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 333, 333, 584, 584, 584, 611, 975, 722, 722, 722, 722, 667, 611, 778, 722, 278, 556, 722, 611, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 333, 278, 333, 584, 556, 333, 556, 611, 556, 611, 556, 333, 611, 611, 278, 278, 556, 278, 889, 611, 611, 611, 611, 389, 556, 333, 611, 556, 778, 556, 556, 500, 389, 280, 389, 584, 556, 556, 990, 604, 990, 990, 604, 1000, 1000, 556, 556, 278, 611, 611, 611, 333, 1000, 556];
const WIDTH_INDEX = new Map([...CHARS].map((ch, i) => [ch, i]));

export const FONT_FAMILY = "Arial, 'Liberation Sans', Helvetica, sans-serif";

/** Width in pixels of a text in Arial at a font size; unknown characters count as a digit. */
export function textWidth(text, size, bold = false) {
  const table = bold ? BOLD : REGULAR;
  let units = 0;
  for (const ch of text) {
    const i = WIDTH_INDEX.get(ch);
    units += i === undefined ? 556 : table[i];
  }
  return (units * size) / 1000;
}

/** Rounds to two decimals, so the SVG text is short and stable. */
export const r2 = (n) => Math.round(n * 100) / 100;

export function esc(text) {
  return String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

// ------------------------------------------------------------------ layer style (docs/diagrams/README.md, Legend)

/** The course convention (docs/diagrams/README.md): a color and a mark per layer; ports are green whatever their layer. */
export const STYLE = {
  domain: { mark: '▲', stroke: '#A67C00', fill: '#FFF1B8', band: '#FFFAE6', text: '#5C4500', name: 'Domain (entities)' },
  application: { mark: '■', stroke: '#6A44B0', fill: '#E9DDF8', band: '#F7F2FD', text: '#3E2370', name: 'Application (use cases)' },
  input: { mark: '◄', stroke: '#2E7D4F', fill: '#D5EFDD', band: null, text: '#1B4D30', name: 'Input port' },
  output: { mark: '►', stroke: '#2E7D4F', fill: '#D5EFDD', band: null, text: '#1B4D30', name: 'Output port' },
  adapters: { mark: '●', stroke: '#2F6DB5', fill: '#D9E8FA', band: '#F1F6FD', text: '#163D6B', name: 'Interface adapters' },
  frameworks: { mark: '●', stroke: '#2F6DB5', fill: '#D9E8FA', band: '#E8F0FB', text: '#163D6B', name: 'Frameworks and drivers' },
};

export function styleOf(c) {
  if (c.port === 'input' || c.port === 'output') return STYLE[c.port];
  return STYLE[c.layer] || STYLE.adapters;
}

export const PATTERN_STYLE = { stroke: '#8A6D3B', fill: '#FFFDF5', text: '#4A3A1A' };

// ------------------------------------------------------------------ class box

const SIZE = { name: 13, member: 11, small: 10.5, note: 10.5 };
const LINE = { name: 17, member: 15, small: 14, note: 14 };
const PAD = { x: 8, y: 5 };
/** Longest member line before it wraps; a wrapped line keeps every parameter, indented. */
const MAX_LINE = 330;
const MIN_WIDTH = 120;
const VIS = { public: '+', private: '-', protected: '#', package: '~' };

/** Height of a compartment of member lines (an empty one keeps a small gap, as UML draws it). */
export const compartmentHeight = (lines) => Math.max(lines.length * LINE.member + PAD.y * 2, 10);
/** Height of one member line and the space above the first one. */
export const MEMBER_LINE = LINE.member;
export const MEMBER_PAD = PAD;
/** A type as written in the code (decision 14: no `?` and no `[0..1]`). */
export const umlType = (t) => String(t);

export const roleText = (role) => String(role || '').replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase();

/** The text of a template parameter: its name only (decision 11; the bound is in docs/domain-model.md). */
export const templateParameter = (p) => p.name;

function attributeText(a) {
  return `${VIS[a.visibility] || '+'} ${a.name} : ${umlType(a.type)}`;
}

/**
 * An operation: a constructor carries the name of its class and no return type (decision 15);
 * every other operation shows its return type, `void` included (decision 6), and the errors it
 * raises as `{exception E}` (D-1, Larman 7.6).
 */
function operationParts(o) {
  const head = `${VIS[o.visibility] || '+'} ${o.name}(`;
  const params = (o.parameters || []).map((p) => `${p.name} : ${umlType(p.type)}`);
  const raises = (o.exceptions || []).length ? ` {exception ${o.exceptions.join(', ')}}` : '';
  const tail = `)${o.kind === 'constructor' ? '' : ` : ${umlType(o.returns)}`}${raises}`;
  return { head, params, tail };
}

/** Splits a member line into lines no wider than MAX_LINE, breaking only between parameters. */
function wrapOperation(o, size) {
  const { head, params, tail } = operationParts(o);
  const whole = head + params.join(', ') + tail;
  if (textWidth(whole, size) <= MAX_LINE || params.length < 2) return [whole];
  const lines = [];
  let cur = head;
  params.forEach((p, i) => {
    const piece = p + (i < params.length - 1 ? ',' : tail);
    const candidate = cur === head || cur.endsWith('(') ? cur + piece : `${cur} ${piece}`;
    if (textWidth(candidate, size) > MAX_LINE && cur.trim() !== head.trim()) {
      lines.push(cur);
      cur = `      ${piece}`;
    } else cur = candidate;
  });
  lines.push(cur);
  return lines;
}

function headerLines(c) {
  const keyword = { interface: 'interface', enum: 'enumeration' }[c.kind];
  const stereotypes = (c.stereotypes || []).filter((s) => s !== 'interface' && s !== keyword);
  const lines = [];
  if (keyword) lines.push(`«${keyword}»`);
  if (stereotypes.length) lines.push(`«${stereotypes.join(', ')}»`);
  return lines;
}

/**
 * The measured box of a class: compartments, sizes and the extra room its template box and its
 * pattern comment need. `node` is the rectangle the layout reserves; `box` is the class itself,
 * relative to the node.
 */
export function measureClass(c) {
  const style = styleOf(c);
  const abstract = c.kind === 'abstract' || c.kind === 'sealed';
  const header = headerLines(c);
  const nameWidth = textWidth(c.name, SIZE.name, true) + 2 * 18;
  const compartments = [];
  if (c.kind === 'enum') {
    compartments.push((c.literals || []).map((l) => ({ text: l })));
  } else {
    compartments.push((c.attributes || []).map((a) => ({ text: attributeText(a), static: !!a.static })));
    const ops = [];
    for (const o of c.operations || []) {
      const lines = wrapOperation(o, SIZE.member);
      lines.forEach((text, i) => ops.push({
        text,
        static: !!o.static,
        abstract: !!o.abstract && c.kind !== 'interface',
        continuation: i > 0,
      }));
    }
    compartments.push(ops);
  }
  let width = Math.max(MIN_WIDTH, nameWidth, ...header.map((h) => textWidth(h, SIZE.small) + 2 * PAD.x));
  for (const comp of compartments) for (const l of comp) width = Math.max(width, textWidth(l.text, SIZE.member) + 2 * PAD.x);
  width = Math.ceil(width);
  const headerHeight = PAD.y * 2 + header.length * LINE.small + LINE.name;
  let height = headerHeight;
  for (const comp of compartments) height += compartmentHeight(comp);
  height = Math.ceil(height);

  const tparams = (c.typeParameters || []).map(templateParameter);
  const template = tparams.length
    ? { lines: tparams, width: Math.ceil(Math.max(...tparams.map((t) => textWidth(t, SIZE.small))) + 12), height: tparams.length * LINE.small + 6 }
    : null;
  const notes = (c.patterns || []).map((p) => `${p.pattern}: ${roleText(p.role)}`);
  const comment = notes.length
    ? { lines: notes, width: Math.ceil(Math.max(...notes.map((t) => textWidth(t, SIZE.note))) + 22), height: notes.length * LINE.note + 10 }
    : null;

  // The template box overlaps the top-right corner (UML 2.5, 9.3.4); the comment sits to the right.
  const top = template ? template.height - 8 : 0;
  const right = Math.max(template ? 14 : 0, comment ? comment.width + 18 : 0);
  return {
    style, abstract, header, compartments, headerHeight, template, comment,
    box: { x: 0, y: top, width, height },
    node: { width: width + right, height: top + Math.max(height, comment ? comment.height : 0) },
  };
}

function textEl(x, y, text, { size = SIZE.member, bold = false, italic = false, underline = false, anchor = 'start', fill = '#1A1A1A' } = {}) {
  const attrs = [`x="${r2(x)}"`, `y="${r2(y)}"`];
  if (size !== SIZE.member) attrs.push(`font-size="${size}"`);
  if (bold) attrs.push('font-weight="bold"');
  if (italic) attrs.push('font-style="italic"');
  if (underline) attrs.push('text-decoration="underline"');
  if (anchor !== 'start') attrs.push(`text-anchor="${anchor}"`);
  if (fill !== '#1A1A1A') attrs.push(`fill="${fill}"`);
  return `<text ${attrs.join(' ')}>${esc(text)}</text>`;
}

/** The SVG of one class at (x, y), the top-left corner of its node. */
export function renderClass(c, m, x, y, { id = c.name } = {}) {
  const bx = x + m.box.x;
  const by = y + m.box.y;
  const w = m.box.width;
  const s = m.style;
  const out = [`<g class="cls" data-id="${esc(id)}">`];
  out.push(`<rect class="box" x="${r2(bx)}" y="${r2(by)}" width="${w}" height="${m.box.height}" fill="#FFFFFF" stroke="${s.stroke}" stroke-width="1.2"/>`);
  out.push(`<rect x="${r2(bx + 0.6)}" y="${r2(by + 0.6)}" width="${r2(w - 1.2)}" height="${r2(m.headerHeight - 0.6)}" fill="${s.fill}"/>`);
  out.push(textEl(bx + 5, by + 13, s.mark, { size: SIZE.small, fill: s.stroke }));
  let ty = by + PAD.y;
  for (const h of m.header) {
    ty += LINE.small;
    out.push(textEl(bx + w / 2, ty - 3, h, { size: SIZE.small, anchor: 'middle', fill: s.text }));
  }
  ty += LINE.name;
  out.push(textEl(bx + w / 2, ty - 4, c.name, { size: SIZE.name, bold: true, italic: m.abstract, anchor: 'middle' }));
  let cy = by + m.headerHeight;
  for (const comp of m.compartments) {
    out.push(`<line x1="${r2(bx)}" y1="${r2(cy)}" x2="${r2(bx + w)}" y2="${r2(cy)}" stroke="${s.stroke}" stroke-width="1"/>`);
    let ly = cy + PAD.y;
    for (const l of comp) {
      ly += LINE.member;
      out.push(textEl(bx + PAD.x, ly - 4, l.text, { underline: l.static && !l.continuation, italic: l.abstract }));
    }
    cy += compartmentHeight(comp);
  }
  if (m.template) {
    const tx = bx + w + 14 - m.template.width;
    const tyy = y;
    out.push(`<rect x="${r2(tx)}" y="${r2(tyy)}" width="${m.template.width}" height="${m.template.height}" fill="#FFFFFF" stroke="#333333" stroke-dasharray="4 2"/>`);
    m.template.lines.forEach((t, i) => out.push(textEl(tx + 6, tyy + 3 + (i + 1) * LINE.small - 3, t, { size: SIZE.small })));
  }
  if (m.comment) {
    const nx = bx + w + 18;
    const ny = by;
    const nw = m.comment.width;
    const nh = m.comment.height;
    const fold = 8;
    out.push(`<path class="note" d="M${r2(nx)},${r2(ny)} h${r2(nw - fold)} l${fold},${fold} v${r2(nh - fold)} h${r2(-nw)} z M${r2(nx + nw - fold)},${r2(ny)} v${fold} h${fold}" fill="${PATTERN_STYLE.fill}" stroke="${PATTERN_STYLE.stroke}"/>`);
    out.push(`<line x1="${r2(bx + w)}" y1="${r2(ny + 10)}" x2="${r2(nx)}" y2="${r2(ny + 10)}" stroke="${PATTERN_STYLE.stroke}" stroke-dasharray="3 2"/>`);
    m.comment.lines.forEach((t, i) => out.push(textEl(nx + 7, ny + 5 + (i + 1) * LINE.note - 3, t, { size: SIZE.note, fill: PATTERN_STYLE.text })));
  }
  out.push('</g>');
  return out.join('');
}

// ------------------------------------------------------------------ relations

/** How each relation of the model is drawn (UML 2.5, 9.9 and 7.8). */
export const RELATION = {
  generalization: { dashed: false, end: 'triangle', start: null, name: 'Generalization' },
  realization: { dashed: true, end: 'triangle', start: null, name: 'Realization' },
  association: { dashed: false, end: 'open', start: null, name: 'Association (navigable)' },
  aggregation: { dashed: false, end: 'open', start: 'diamond', name: 'Aggregation' },
  composition: { dashed: false, end: 'open', start: 'filled-diamond', name: 'Composition' },
  bind: { dashed: true, end: 'open', start: null, name: 'Template binding «bind»' },
};

/** Line colors: dependencies stay grey to reduce noise, «bind» stands out, the rest is dark. */
export const RELATION_COLOR = { strong: '#333333', bind: '#B0306A', highlight: '#D9480F' };
const colorKey = (type, r) => (type === 'bind' || (r && r.bindings && r.bindings.some((b) => b.parameter !== b.argument)) ? 'bind' : 'strong');

/** The markers every diagram defines once: one set per line color (renderers differ on context-stroke). */
export function markerDefs(prefix = 'm') {
  const out = [];
  for (const [key, c] of Object.entries(RELATION_COLOR)) {
    out.push(
      `<marker id="${prefix}-triangle-${key}" viewBox="0 0 16 14" refX="15" refY="7" markerWidth="16" markerHeight="14" markerUnits="userSpaceOnUse" orient="auto"><path d="M1,1 L15,7 L1,13 z" fill="#FFFFFF" stroke="${c}" stroke-width="1.2"/></marker>`,
      `<marker id="${prefix}-open-${key}" viewBox="0 0 12 12" refX="11" refY="6" markerWidth="12" markerHeight="12" markerUnits="userSpaceOnUse" orient="auto"><path d="M1,1 L11,6 L1,11" fill="none" stroke="${c}" stroke-width="1.2"/></marker>`,
      `<marker id="${prefix}-diamond-${key}" viewBox="0 0 20 10" refX="1" refY="5" markerWidth="20" markerHeight="10" markerUnits="userSpaceOnUse" orient="auto"><path d="M1,5 L10,1 L19,5 L10,9 z" fill="#FFFFFF" stroke="${c}" stroke-width="1.2"/></marker>`,
      `<marker id="${prefix}-filled-diamond-${key}" viewBox="0 0 20 10" refX="1" refY="5" markerWidth="20" markerHeight="10" markerUnits="userSpaceOnUse" orient="auto"><path d="M1,5 L10,1 L19,5 L10,9 z" fill="${c}" stroke="${c}" stroke-width="1.2"/></marker>`,
    );
  }
  return out.join('');
}

/** The labels of a relation: the middle one (keyword) and the one at the target end. */
export function relationLabels(r) {
  const out = [];
  const binds = r.bindings && r.bindings.some((b) => b.parameter !== b.argument);
  // Decision 12: each instantiation of a template is labelled «bind» with `=` and no arrow.
  if (r.type === 'bind' || binds) out.push({ where: 'center', text: `«bind» <${(r.bindings || []).map((b) => `${b.parameter} = ${b.argument}`).join(', ')}>` });
  const end = [r.role, r.multiplicity].filter(Boolean).join(' ');
  if (['association', 'aggregation', 'composition'].includes(r.type) && end) out.push({ where: 'head', text: end });
  return out.map((l) => ({ ...l, width: Math.ceil(textWidth(l.text, SIZE.small)) + 4, height: LINE.small }));
}

/** The SVG of one relation from its routed points. Colors in dependencies stay grey to reduce noise. */
export function renderRelation(r, points, labels, { id = '', source = '', target = '', prefix = 'm' } = {}) {
  const k = RELATION[r.type];
  const d = points.map((p, i) => `${i ? 'L' : 'M'}${r2(p.x)},${r2(p.y)}`).join(' ');
  const key = colorKey(r.type, r);
  const color = RELATION_COLOR[key];
  const attrs = [`d="${d}"`, 'fill="none"', `stroke="${color}"`, `stroke-width="${r.type === 'bind' ? 1.6 : 1.1}"`];
  if (k.dashed) attrs.push('stroke-dasharray="6 4"');
  if (k.end) attrs.push(`marker-end="url(#${prefix}-${k.end}-${key})"`);
  if (k.start) attrs.push(`marker-start="url(#${prefix}-${k.start}-${key})"`);
  const out = [`<g class="rel rel-${r.type}" data-id="${esc(id)}" data-source="${esc(source)}" data-target="${esc(target)}">`, `<path ${attrs.join(' ')}/>`];
  for (const l of labels) {
    out.push(`<rect x="${r2(l.x)}" y="${r2(l.y)}" width="${l.width}" height="${l.height}" fill="#FFFFFF" fill-opacity="0.85"/>`);
    out.push(textEl(l.x + 2, l.y + l.height - 3.5, l.text, { size: SIZE.small, fill: key === 'bind' ? '#B0306A' : '#444444' }));
  }
  out.push('</g>');
  return out.join('');
}

// ------------------------------------------------------------------ the whole diagram

/** Room above the bands for the title and the legend, and the margin around the diagram. */
export const HEADER_HEIGHT = 150;
export const DIAGRAM_PAD = 30;

function legendSvg(x0, y0, prefix) {
  const out = [];
  let x = x0;
  const title = (t) => out.push(textEl(x, y0 + 14, t, { size: 13, bold: true }));
  // Layers.
  title('Layer (color and mark)');
  const layerRows = [
    [STYLE.domain, 'Domain (entities)'], [STYLE.application, 'Application (use cases)'],
    [{ ...STYLE.input, mark: '◄ ►' }, 'Port: input ◄, output ►'], [STYLE.adapters, 'Interface adapters, frameworks and drivers'],
  ];
  layerRows.forEach(([s, t], i) => {
    const yy = y0 + 26 + i * 22;
    out.push(`<rect x="${x}" y="${yy}" width="34" height="16" fill="${s.fill}" stroke="${s.stroke}"/>`);
    out.push(textEl(x + 17, yy + 12, s.mark, { size: SIZE.small, anchor: 'middle', fill: s.stroke }));
    out.push(textEl(x + 42, yy + 12, t, { size: 11.5 }));
  });
  x += 300;
  title('Relation');
  const rels = ['generalization', 'realization', 'association', 'aggregation', 'composition', 'bind'];
  rels.forEach((type, i) => {
    const col = Math.floor(i / 4);
    const yy = y0 + 34 + (i % 4) * 22;
    const lx = x + col * 300;
    const k = RELATION[type];
    const key = colorKey(type);
    const attrs = [`d="M${lx + (k.start ? 0 : 4)},${yy} L${lx + 70},${yy}"`, 'fill="none"', `stroke="${RELATION_COLOR[key]}"`, 'stroke-width="1.2"'];
    if (k.dashed) attrs.push('stroke-dasharray="6 4"');
    attrs.push(`marker-end="url(#${prefix}-${k.end}-${key})"`);
    if (k.start) attrs.push(`marker-start="url(#${prefix}-${k.start}-${key})"`);
    out.push(`<path ${attrs.join(' ')}/>`);
    out.push(textEl(lx + 80, yy + 4, k.name, { size: 11.5 }));
  });
  x += 600;
  title('Notation (UML 2.5)');
  const notes = [
    'Constructor: the class name with its parameters, no return type',
    'Every other operation shows its return type, void included',
    '{exception E}: the operation raises E (no line to errors)',
    'Underlined: static; italic: abstract; attributes are private (-)',
    'Dashed box: template parameters; «bind» <T = Argument>',
    'Note: GoF pattern and the role of the class',
  ];
  notes.forEach((t, i) => out.push(textEl(x, y0 + 30 + i * 17, t, { size: 11.5 })));
  x += 470;
  title('Reading the lines');
  [
    'Every line between bands points up: the Dependency Rule.',
    'An association whose end is a typed attribute of the box is a line',
    'inside its module and the attribute across modules (UML 2.5, 9.5.4).',
    'Lines into the same class and of the same kind share one entry.',
    'Errors and records appear as types in signatures, not as lines.',
  ].forEach((t, i) => out.push(textEl(x, y0 + 30 + i * 17, t, { size: 11.5 })));
  return out.join('');
}

/**
 * The complete SVG of a scene from layout.mjs: header with title and legend, bands, scope
 * containers, classes and relations. Relations come after classes so a line is never hidden.
 */
export function renderDiagram(scene, { title = '', subtitle = '', prefix = 'm', legend = true } = {}) {
  const top = legend ? HEADER_HEIGHT : 0;
  const pad = DIAGRAM_PAD;
  const width = Math.ceil(Math.max(scene.width, legend ? 1800 : 0) + 2 * pad);
  const height = Math.ceil(scene.height + top + 2 * pad);
  const out = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" font-family="${FONT_FAMILY.replace(/"/g, "'")}" font-size="11">`,
    `<defs>${markerDefs(prefix)}</defs>`,
    `<rect width="${width}" height="${height}" fill="#FFFFFF"/>`,
  ];
  if (legend) {
    out.push(textEl(pad, pad + 22, title, { size: 24, bold: true }));
    if (subtitle) out.push(textEl(pad, pad + 44, subtitle, { size: 12, fill: '#555555' }));
    out.push(legendSvg(pad, pad + 56, prefix));
  }
  out.push(`<g transform="translate(${pad},${pad + top})">`);
  for (const c of scene.containers) {
    const s = STYLE[c.layer] || STYLE.adapters;
    if (c.kind === 'band') {
      out.push(`<g class="band" data-layer="${esc(c.layer)}"><rect x="${r2(c.x)}" y="${r2(c.y)}" width="${r2(c.width)}" height="${r2(c.height)}" rx="14" fill="${s.band}" stroke="${s.stroke}" stroke-width="1.5"/>`);
      out.push(textEl(c.x + 22, c.y + 34, `${s.mark}  ${c.title}`, { size: 22, bold: true, fill: s.text }), '</g>');
    } else {
      out.push(`<g class="scope" data-scope="${esc(c.scope)}"><rect x="${r2(c.x)}" y="${r2(c.y)}" width="${r2(c.width)}" height="${r2(c.height)}" rx="8" fill="#FFFFFF" fill-opacity="0.55" stroke="${s.stroke}" stroke-dasharray="7 4"/>`);
      out.push(textEl(c.x + 14, c.y + 28, c.title, { size: 16, bold: true, fill: s.text }), '</g>');
    }
  }
  for (const n of scene.nodes) out.push(renderClass(n.cls, n.m, n.x, n.y));
  for (const e of scene.edges) out.push(renderRelation(e.rel, e.points, e.labels, { id: e.id, source: e.source, target: e.target, prefix }));
  out.push('</g></svg>');
  return out.join('\n');
}
