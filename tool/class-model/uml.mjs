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
/**
 * A TypeScript type as UML writes it, used by the renderer and by check-code.mjs so the model and
 * the code compare through the same text. Decision 2: no {readOnly} (so no `readonly`,
 * `Readonly<…>`, `ReadonlyMap`, `ReadonlySet`); decision 14: the type alone, no optional mark (so no
 * `| null` or `| undefined`). A function type becomes `(A, B) → R`, an anonymous object type
 * `object`, and the spacing is normalized.
 */
export function umlType(t) {
  if (t === null || t === undefined) return t;
  let s = String(t).replace(/\s+/g, ' ').trim();
  if (s.startsWith('{')) return 'object';
  // Function types: (a: A, b: B) => R  →  (A, B) → R.
  const fn = s.match(/^\((.*)\)\s*=>\s*(.+)$/);
  if (fn) {
    const params = splitTop(fn[1]).filter(Boolean).map((p) => umlType(p.replace(/^[A-Za-z_$][\w$]*\??\s*:\s*/, '')));
    return `(${params.join(', ')}) → ${umlType(fn[2])}`;
  }
  let prev;
  do {
    prev = s;
    s = s
      .replace(/\bReadonly<([^<>]*(?:<[^<>]*(?:<[^<>]*>[^<>]*)*>[^<>]*)*)>/g, '$1')
      .replace(/\bReadonlyArray<([^<>]*(?:<[^<>]*>[^<>]*)*)>/g, '$1[]')
      .replace(/\bReadonlyMap</g, 'Map<')
      .replace(/\bReadonlySet</g, 'Set<')
      .replace(/\breadonly\s+/g, '')
      .replace(/\s*\|\s*(null|undefined)\b/g, '')
      .replace(/\b(null|undefined)\s*\|\s*/g, '');
  } while (s !== prev);
  return s.replace(/<\s+/g, '<').replace(/\s+>/g, '>').replace(/\s*,\s*/g, ', ').trim();
}

/** Splits a list at the commas that are not nested inside <>, () or {}. */
function splitTop(text) {
  const out = [];
  let depth = 0;
  let cur = '';
  for (const ch of text) {
    if ('<({['.includes(ch)) depth += 1;
    if ('>)}]'.includes(ch)) depth -= 1;
    if (ch === ',' && depth === 0) {
      out.push(cur.trim());
      cur = '';
    } else cur += ch;
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}

/** True when a drawn type still carries TypeScript-only syntax (rules.mjs rejects it). */
export const tsOnlySyntax = (t) => /\breadonly\b|\bReadonly(Map|Set|Array)?</.test(String(t)) || /\|\s*(null|undefined)\b|\b(null|undefined)\s*\|/.test(String(t)) || /=>/.test(String(t)) || /^\s*\{/.test(String(t));

export const roleText = (role) => String(role || '').replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase();

/** The text of a template parameter: its name only (decision 11; the bound is in docs/domain-model.md). */
export const templateParameter = (p) => p.name;

function attributeText(a) {
  return `${VIS[a.visibility] || '+'} ${a.name} : ${umlType(a.type)}`;
}

/** How far a wrapped line of a signature is indented, so the member reads as one. */
const CONTINUATION_INDENT = 22;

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
      cur = piece;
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
/**
 * A standalone note of the class diagram (model.notes), such as the composition root: drawn
 * where its layer and scope say, with a title and its lines, and no relations.
 */
function measureNote(c) {
  const width = Math.max(textWidth(c.title, SIZE.member, true), ...c.lines.map((t) => textWidth(t, SIZE.note))) + 24;
  const height = 12 + LINE.name + c.lines.length * LINE.note + 10;
  return { style: STYLE.frameworks, note: true, box: { x: 0, y: 0, width, height }, node: { width, height }, compartments: [], header: [] };
}

export function measureClass(c) {
  if (c.kind === 'note') return measureNote(c);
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
  for (const comp of compartments) for (const l of comp) width = Math.max(width, textWidth(l.text, SIZE.member) + 2 * PAD.x + (l.continuation ? CONTINUATION_INDENT : 0));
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
  if (m.note) {
    const { width: nw, height: nh } = m.box;
    const fold = 10;
    const out = [`<g class="note" data-id="${esc(id)}">`];
    out.push(`<path d="M${r2(x)},${r2(y)} h${r2(nw - fold)} l${fold},${fold} v${r2(nh - fold)} h${r2(-nw)} z M${r2(x + nw - fold)},${r2(y)} v${fold} h${fold}" fill="${PATTERN_STYLE.fill}" stroke="${PATTERN_STYLE.stroke}"/>`);
    out.push(textEl(x + 10, y + 8 + LINE.name - 3, c.title, { bold: true, fill: PATTERN_STYLE.text }));
    c.lines.forEach((t, i) => out.push(textEl(x + 10, y + 8 + LINE.name + (i + 1) * LINE.note - 3, t, { size: SIZE.note, fill: PATTERN_STYLE.text })));
    out.push('</g>');
    return out.join('');
  }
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
      // A static member is underlined on every line it takes (decision 5).
      out.push(textEl(bx + PAD.x + (l.continuation ? CONTINUATION_INDENT : 0), ly - 4, l.text, { underline: l.static, italic: l.abstract }));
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
  // Decision 4: the diamond on the whole's side only; the part's end shows its multiplicity alone.
  aggregation: { dashed: false, end: null, start: 'diamond', name: 'Aggregation' },
  composition: { dashed: false, end: null, start: 'filled-diamond', name: 'Composition' },
  // UML 2.5, 9.3.4: a template binding is a dashed line with an open arrowhead to the template.
  bind: { dashed: true, end: 'open', start: null, name: 'Template binding «bind» <T = Argument>' },
};

/** Line colors: dependencies stay grey to reduce noise, «bind» stands out, the rest is dark. */
export const RELATION_COLOR = { strong: '#333333', bind: '#B0306A', highlight: '#D9480F' };
const colorKey = (type) => (type === 'bind' ? 'bind' : 'strong');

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

/**
 * The labels of a relation: a «bind» names its arguments at the start of its line (decision 12);
 * an association shows the role and multiplicity of the target end; an aggregation or a
 * composition the multiplicity of the part only (decision 4).
 */
export function relationLabels(r) {
  const out = [];
  if (r.type === 'bind') out.push({ where: 'tail', text: `«bind» <${(r.bindings || []).map((b) => `${b.parameter} = ${umlType(b.argument)}`).join(', ')}>` });
  const end = r.type === 'association' ? [r.role, r.multiplicity].filter(Boolean).join(' ') : r.multiplicity || '';
  if (['association', 'aggregation', 'composition'].includes(r.type) && end) out.push({ where: 'head', text: end });
  return out.map((l) => ({ ...l, width: Math.ceil(textWidth(l.text, SIZE.small)) + 4, height: LINE.small }));
}

/** The SVG of one relation from its routed points. Colors in dependencies stay grey to reduce noise. */
/** The labels of one relation on an opaque ground, so a line that passes under one stays hidden. */
export function renderLabels(r, labels) {
  const key = colorKey(r.type);
  return labels.map((l) => `<rect x="${r2(l.x)}" y="${r2(l.y)}" width="${l.width}" height="${l.height}" fill="#FFFFFF"/>${textEl(l.x + 2, l.y + l.height - 3.5, l.text, { size: SIZE.small, fill: key === 'bind' ? '#B0306A' : '#444444' })}`).join('');
}

export function renderRelation(r, points, labels, { id = '', source = '', target = '', prefix = 'm' } = {}) {
  const k = RELATION[r.type];
  const d = points.map((p, i) => `${i ? 'L' : 'M'}${r2(p.x)},${r2(p.y)}`).join(' ');
  const key = colorKey(r.type, r);
  const color = RELATION_COLOR[key];
  const attrs = [`d="${d}"`, 'fill="none"', `stroke="${color}"`, `stroke-width="${r.type === 'bind' ? 1.6 : 1.1}"`];
  if (k.dashed) {
    // The pattern starts at the target end, so lines that share the run into one target show
    // one dash pattern there instead of two out of step (which reads as a solid line).
    const length = points.slice(1).reduce((s, p, i) => s + Math.hypot(p.x - points[i].x, p.y - points[i].y), 0);
    attrs.push('stroke-dasharray="6 4"', `stroke-dashoffset="${r2((10 - (length % 10)) % 10)}"`);
  }
  if (k.end) attrs.push(`marker-end="url(#${prefix}-${k.end}-${key})"`);
  if (k.start) attrs.push(`marker-start="url(#${prefix}-${k.start}-${key})"`);
  const out = [`<g class="rel rel-${r.type}" data-id="${esc(id)}" data-source="${esc(source)}" data-target="${esc(target)}">`, `<path ${attrs.join(' ')}/>`];
  out.push(renderLabels(r, labels));
  out.push('</g>');
  return out.join('');
}

// ------------------------------------------------------------------ the whole diagram

/** The margin around the diagram and the room the title takes above the legend. */
export const DIAGRAM_PAD = 30;
const TITLE_HEIGHT = 56;

/** The columns of the legend: a title and its rows (UML 2.5 notation and this diagram's profile). */
const LEGEND_NOTES = [
  'Constructor: the class name with its parameters, no return type',
  'Every other operation shows its return type, void included',
  '{exception E}: the operation raises E (no line to errors)',
  'Underlined (every line): static; italic: abstract',
  'Every attribute is private (-); a wrapped signature is indented',
  'Dashed box: template parameters',
  'Note: GoF pattern and the role of the class',
];
const LEGEND_PROFILE = [
  '«AggregateRoot»: root of an aggregate (tactical DDD, C-32)',
  '«Entity»: a domain object with identity; «ValueObject»: compared by value',
  '«Error»: a domain or application error',
  'Other stereotypes name the role of the class: «UseCase», «Aspect»,',
  '«Controller», «Adapter», «Mapper», read and request models …',
  '«interface» with ◄ is an input port, with ► an output port',
];
const LEGEND_LINES = [
  'Every line between bands points up: the Dependency Rule.',
  'An association whose end is a typed attribute of the box is a line',
  'inside its module and the attribute across modules (UML 2.5, 9.5.4).',
  'Lines into the same class and of the same kind share one entry.',
  'Errors and records appear as types in signatures, not as lines.',
];
const LEGEND_ROW = 17;

/** The legend's SVG and its height, so the bands start below it. */
function legendSvg(x0, y0, prefix) {
  const out = [];
  let x = x0;
  const title = (t) => out.push(textEl(x, y0 + 14, t, { size: 13, bold: true }));
  const heights = [];
  // Layers.
  title('Layer (color and mark)');
  const layerRows = [
    [STYLE.domain, 'Domain (entities)'], [STYLE.application, 'Application (use cases)'],
    [{ ...STYLE.input, mark: '◄ ►' }, 'Port: input ◄, output ►'], [STYLE.adapters, 'Interface adapters'], [STYLE.frameworks, 'Frameworks and drivers'],
  ];
  layerRows.forEach(([s, t], i) => {
    const yy = y0 + 26 + i * 22;
    out.push(`<rect x="${x}" y="${yy}" width="34" height="16" fill="${s.fill}" stroke="${s.stroke}"/>`);
    out.push(textEl(x + 17, yy + 12, s.mark, { size: SIZE.small, anchor: 'middle', fill: s.stroke }));
    out.push(textEl(x + 42, yy + 12, t, { size: 11.5 }));
  });
  heights.push(26 + layerRows.length * 22);
  x += 260;
  title('Relation');
  const rels = ['generalization', 'realization', 'association', 'aggregation', 'composition', 'bind'];
  rels.forEach((type, i) => {
    const yy = y0 + 34 + i * 22;
    const k = RELATION[type];
    const key = colorKey(type);
    const attrs = [`d="M${x + (k.start ? 0 : 4)},${yy} L${x + 70},${yy}"`, 'fill="none"', `stroke="${RELATION_COLOR[key]}"`, 'stroke-width="1.2"'];
    if (k.dashed) attrs.push('stroke-dasharray="6 4"');
    if (k.end) attrs.push(`marker-end="url(#${prefix}-${k.end}-${key})"`);
    if (k.start) attrs.push(`marker-start="url(#${prefix}-${k.start}-${key})"`);
    out.push(`<path ${attrs.join(' ')}/>`);
    out.push(textEl(x + 80, yy + 4, k.name, { size: 11.5 }));
  });
  heights.push(34 + rels.length * 22);
  x += 370;
  for (const [head, rows, width] of [['Notation (UML 2.5)', LEGEND_NOTES, 400], ['Stereotypes (the profile of this diagram)', LEGEND_PROFILE, 440], ['Reading the lines', LEGEND_LINES, 0]]) {
    title(head);
    rows.forEach((t, i) => out.push(textEl(x, y0 + 32 + i * LEGEND_ROW, t, { size: 11.5 })));
    heights.push(32 + rows.length * LEGEND_ROW);
    x += width;
  }
  return { svg: out.join(''), height: Math.max(...heights) + 10, width: x - x0 + 420 };
}

/** The height of the title and legend above the first band. */
export const headerHeight = () => TITLE_HEIGHT + legendSvg(0, 0, 'm').height + 24;

/**
 * The complete SVG of a scene from layout.mjs: header with title and legend, bands, scope
 * containers, classes and relations. Relations come after classes so a line is never hidden.
 */
export function renderDiagram(scene, { title = '', subtitle = '', prefix = 'm', legend = true } = {}) {
  const top = legend ? headerHeight() : 0;
  const pad = DIAGRAM_PAD;
  const legendBox = legendSvg(pad, pad + TITLE_HEIGHT, prefix);
  const width = Math.ceil(Math.max(scene.width, legend ? legendBox.width : 0) + 2 * pad);
  const height = Math.ceil(scene.height + top + 2 * pad);
  const out = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" font-family="${FONT_FAMILY.replace(/"/g, "'")}" font-size="11">`,
    `<defs>${markerDefs(prefix)}</defs>`,
    `<rect width="${width}" height="${height}" fill="#FFFFFF"/>`,
  ];
  if (legend) {
    out.push(textEl(pad, pad + 22, title, { size: 24, bold: true }));
    if (subtitle) out.push(textEl(pad, pad + 44, subtitle, { size: 12, fill: '#555555' }));
    out.push(legendBox.svg);
  }
  out.push(`<g transform="translate(${pad},${pad + top})">`);
  for (const c of scene.containers) {
    const s = STYLE[c.layer] || STYLE.adapters;
    if (c.kind === 'band') {
      out.push(`<g class="band" data-layer="${esc(c.layer)}"><rect x="${r2(c.x)}" y="${r2(c.y)}" width="${r2(c.width)}" height="${r2(c.height)}" rx="14" fill="${s.band}" stroke="${s.stroke}" stroke-width="1.5"/>`);
      out.push(textEl(c.x + 22 + (c.titleDx ?? 0), c.y + 34, `${s.mark}  ${c.title}`, { size: 22, bold: true, fill: s.text }), '</g>');
    } else {
      out.push(`<g class="scope" data-scope="${esc(c.scope)}"><rect x="${r2(c.x)}" y="${r2(c.y)}" width="${r2(c.width)}" height="${r2(c.height)}" rx="8" fill="#FFFFFF" fill-opacity="0.55" stroke="${s.stroke}" stroke-dasharray="7 4"/>`);
      out.push(textEl(c.x + 14 + (c.titleDx ?? 0), c.y + 28, c.title, { size: 16, bold: true, fill: s.text }), '</g>');
    }
  }
  for (const n of scene.nodes) out.push(renderClass(n.cls, n.m, n.x, n.y));
  // Lines first, then every label above all of them (A6).
  for (const e of scene.edges) out.push(renderRelation(e.rel, e.points, [], { id: e.id, source: e.source, target: e.target, prefix }));
  for (const e of scene.edges) out.push(`<g class="rel-labels" data-id="${esc(e.id)}">${renderLabels(e.rel, e.labels)}</g>`);
  out.push('</g></svg>');
  return out.join('\n');
}
