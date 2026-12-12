/**
 * The editable sources of the diagrams, as draw.io files (diagrams.net, Apache-2.0).
 *
 * Why draw.io and not PlantUML: a PlantUML source is laid out again by PlantUML every time it is
 * rendered, so it could never reproduce the delivered image. A .drawio file keeps the positions
 * and routes ELK computed: opened in draw.io (desktop, web or the VS Code extension) it shows the
 * same diagram as the PNG and SVG, and every box, line and label can be moved or edited.
 * The class model stays the source of truth: an edit made only in draw.io is lost at the next
 * generation, so a lasting change goes into class-model.json.
 */
import {
  STYLE, PATTERN_STYLE, RELATION, RELATION_COLOR, headerHeight, DIAGRAM_PAD, MEMBER_LINE,
  compartmentHeight, textWidth, r2,
} from './uml.mjs';

const xmlAttr = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/\n/g, '&#xa;');
const html = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const FONT = 'fontFamily=Arial;';

function vertex(id, value, style, x, y, w, h, parent = '1') {
  return `<mxCell id="${xmlAttr(id)}" value="${xmlAttr(value)}" style="${xmlAttr(style)}" vertex="1" parent="${xmlAttr(parent)}"><mxGeometry x="${r2(x)}" y="${r2(y)}" width="${r2(w)}" height="${r2(h)}" as="geometry"/></mxCell>`;
}

function edge(id, style, points, { source, target, value = '' } = {}) {
  const ends = [source ? ` source="${xmlAttr(source)}"` : '', target ? ` target="${xmlAttr(target)}"` : ''].join('');
  const first = points[0];
  const last = points[points.length - 1];
  const middle = points.slice(1, -1).map((p) => `<mxPoint x="${r2(p.x)}" y="${r2(p.y)}"/>`).join('');
  return `<mxCell id="${xmlAttr(id)}" value="${xmlAttr(value)}" style="${xmlAttr(style)}" edge="1" parent="1"${ends}><mxGeometry relative="1" as="geometry"><mxPoint x="${r2(first.x)}" y="${r2(first.y)}" as="sourcePoint"/><mxPoint x="${r2(last.x)}" y="${r2(last.y)}" as="targetPoint"/>${middle ? `<Array as="points">${middle}</Array>` : ''}</mxGeometry></mxCell>`;
}

/** A text cell whose baseline sits at (x, y), as in the SVG. */
function textCell(id, t) {
  const size = t.size || 12;
  const w = Math.ceil(textWidth(t.text, size, !!t.bold)) + 8;
  const h = Math.ceil(size * 1.5);
  const x = t.anchor === 'middle' ? t.x - w / 2 : t.anchor === 'end' ? t.x - w + 4 : t.x - 4;
  const style = `text;html=1;${FONT}fontSize=${size};fontColor=${t.fill || '#1A1A1A'};fontStyle=${(t.bold ? 1 : 0) + (t.italic ? 2 : 0)};align=${t.anchor === 'middle' ? 'center' : t.anchor === 'end' ? 'right' : 'left'};verticalAlign=middle;spacing=0;spacingLeft=4;spacingRight=4;whiteSpace=nowrap;`;
  return vertex(id, html(t.text), style, x, t.y - size * 1.07, w, h);
}

/** One draw.io file with one page per diagram. */
export function drawioFile(pages) {
  const body = pages.map((p) => `<diagram id="${xmlAttr(p.id)}" name="${xmlAttr(p.name)}"><mxGraphModel dx="0" dy="0" grid="0" gridSize="10" guides="1" tooltips="1" connect="1" arrows="1" fold="1" page="1" pageScale="1" pageWidth="${Math.ceil(p.width)}" pageHeight="${Math.ceil(p.height)}" math="0" shadow="0"><root><mxCell id="0"/><mxCell id="1" parent="0"/>${p.cells.join('')}</root></mxGraphModel></diagram>`);
  return `<?xml version="1.0" encoding="UTF-8"?>\n<!-- Generated from docs/diagrams/class-model.json by tool/class-model/generate.mjs. Open with draw.io; see docs/diagrams/README.md. -->\n<mxfile host="hexablock tool/class-model" type="device">${body.join('')}</mxfile>\n`;
}

// ------------------------------------------------------------------ the class diagram

const ARROW = {
  triangle: 'block;endFill=0;endSize=14', open: 'open;endFill=0;endSize=10',
};

function relationStyle(type) {
  const k = RELATION[type];
  const color = type === 'bind' ? RELATION_COLOR.bind : RELATION_COLOR.strong;
  const parts = ['edgeStyle=none', 'html=1', 'rounded=0', `strokeColor=${color}`, `strokeWidth=${type === 'bind' ? 1.6 : 1.1}`];
  parts.push(k.end ? `endArrow=${ARROW[k.end]}` : 'endArrow=none');
  if (k.start === 'diamond') parts.push('startArrow=diamondThin;startFill=0;startSize=18');
  else if (k.start === 'filled-diamond') parts.push('startArrow=diamondThin;startFill=1;startSize=18');
  else parts.push('startArrow=none');
  if (k.dashed) parts.push('dashed=1;dashPattern=6 4');
  return `${parts.join(';')};`;
}

function memberHtml(line) {
  let t = html(line.text);
  if (line.abstract) t = `<i>${t}</i>`;
  if (line.static) t = `<u>${t}</u>`;
  return line.continuation ? `${'&nbsp;'.repeat(6)}${t}` : t;
}

function classCells(n, dx, dy) {
  const c = n.cls;
  const m = n.m;
  if (m.note) {
    const value = `<b>${html(c.title)}</b><br>${c.lines.map(html).join('<br>')}`;
    return [vertex(`note:${c.id}`, value, `shape=note;size=10;html=1;${FONT}fontSize=10.5;fillColor=${PATTERN_STYLE.fill};strokeColor=${PATTERN_STYLE.stroke};fontColor=${PATTERN_STYLE.text};align=left;verticalAlign=top;spacingLeft=8;whiteSpace=nowrap;`, n.x + dx, n.y + dy, m.box.width, m.box.height)];
  }
  const s = m.style;
  const bx = n.x + m.box.x + dx;
  const by = n.y + m.box.y + dy;
  const id = `class:${c.name}`;
  const header = [...m.header.map((h) => `<font style="font-size:10.5px" color="${s.text}">${html(h)}</font>`), m.abstract ? `<b><i>${html(c.name)}</i></b>` : `<b>${html(c.name)}</b>`].join('<br>');
  const cells = [];
  cells.push(vertex(id, `<font color="${s.stroke}" style="font-size:10.5px">${html(s.mark)}</font> ${header}`,
    `swimlane;html=1;${FONT}fontSize=13;startSize=${m.headerHeight};fillColor=${s.fill};swimlaneFillColor=#FFFFFF;strokeColor=${s.stroke};strokeWidth=1.2;align=center;verticalAlign=top;spacingTop=2;whiteSpace=nowrap;collapsible=0;container=1;recursiveResize=0;swimlaneLine=1;`,
    bx, by, m.box.width, m.box.height));
  let y = m.headerHeight;
  m.compartments.forEach((comp, k) => {
    const h = compartmentHeight(comp);
    const value = comp.length ? `<div style="line-height:${MEMBER_LINE}px">${comp.map(memberHtml).join('<br>')}</div>` : '';
    cells.push(vertex(`${id}:${k}`, value, `text;html=1;${FONT}fontSize=11;align=left;verticalAlign=top;spacingLeft=8;spacingTop=3;whiteSpace=nowrap;overflow=visible;fillColor=none;strokeColor=${s.stroke};`, 0, y, m.box.width, h, id));
    y += h;
  });
  if (m.template) {
    const tx = bx + m.box.width + 14 - m.template.width;
    cells.push(vertex(`template:${c.name}`, m.template.lines.map(html).join('<br>'), `rounded=0;html=1;${FONT}fontSize=10.5;dashed=1;dashPattern=4 2;fillColor=#FFFFFF;strokeColor=#333333;align=left;verticalAlign=top;spacingLeft=6;spacingTop=1;whiteSpace=nowrap;`, tx, n.y + dy, m.template.width, m.template.height));
  }
  if (m.comment) {
    const nx = bx + m.box.width + 18;
    cells.push(vertex(`note:${c.name}`, m.comment.lines.map(html).join('<br>'), `shape=note;size=8;html=1;${FONT}fontSize=10.5;fillColor=${PATTERN_STYLE.fill};strokeColor=${PATTERN_STYLE.stroke};fontColor=${PATTERN_STYLE.text};align=left;verticalAlign=top;spacingLeft=6;spacingTop=2;whiteSpace=nowrap;`, nx, by, m.comment.width, m.comment.height));
    cells.push(edge(`anchor:${c.name}`, `endArrow=none;html=1;dashed=1;dashPattern=3 2;strokeColor=${PATTERN_STYLE.stroke};`, [{ x: bx + m.box.width, y: by + 10 }, { x: nx, y: by + 10 }], { source: `note:${c.name}`, target: id }));
  }
  return cells;
}

/** The class diagram as a draw.io page, with the positions of the scene and the SVG's offsets. */
export function classDiagramPage(scene, { title = '' } = {}) {
  const dx = DIAGRAM_PAD;
  const dy = DIAGRAM_PAD + headerHeight();
  const cells = [];
  cells.push(textCell('title', { x: DIAGRAM_PAD, y: DIAGRAM_PAD + 22, text: title, size: 24, bold: true }));
  const legend = [
    `<b>Layer</b>: <font color="${STYLE.domain.stroke}">▲ domain</font> · <font color="${STYLE.application.stroke}">■ application</font> · <font color="${STYLE.input.stroke}">◄ input port ► output port</font> · <font color="${STYLE.adapters.stroke}">● interface adapters, frameworks and drivers</font>`,
    '<b>Relations</b>: generalization (solid, hollow triangle) · realization (dashed, hollow triangle) · association (open arrow) · aggregation (hollow diamond, no arrow) · composition (filled diamond, no arrow) · «bind» &lt;T = Argument&gt; (dashed, open arrow)',
    'Constructor: class name, no return type · {exception E} · underlined: static · italic: abstract · attributes private · dashed box: template parameters · note: GoF pattern and role',
    '<b>Stereotypes</b>: «AggregateRoot», «Entity», «ValueObject» (tactical DDD, C-32) · «Error» · the others name the role of the class (UseCase, Aspect, Controller, Adapter …)',
    'Every arrow between bands points up (the Dependency Rule). Associations across blocks appear as typed attributes in the box (UML 2.5, 9.5.4).',
  ];
  cells.push(vertex('legend', legend.join('<br>'), `text;html=1;${FONT}fontSize=12;align=left;verticalAlign=top;whiteSpace=nowrap;spacing=0;`, DIAGRAM_PAD, DIAGRAM_PAD + 56, 1700, 80));
  for (const c of scene.containers) {
    const s = STYLE[c.layer] || STYLE.adapters;
    if (c.kind === 'band') {
      cells.push(vertex(c.id, html(`${s.mark}  ${c.title}`), `rounded=1;absoluteArcSize=1;arcSize=28;html=1;${FONT}fillColor=${s.band};strokeColor=${s.stroke};strokeWidth=1.5;fontSize=22;fontStyle=1;fontColor=${s.text};align=left;verticalAlign=top;spacingLeft=${20 + (c.titleDx ?? 0)};spacingTop=6;`, c.x + dx, c.y + dy, c.width, c.height));
    } else {
      cells.push(vertex(c.id, html(c.title), `rounded=1;absoluteArcSize=1;arcSize=16;html=1;${FONT}fillColor=#FFFFFF;opacity=55;strokeColor=${s.stroke};dashed=1;dashPattern=7 4;fontSize=16;fontStyle=1;fontColor=${s.text};align=left;verticalAlign=top;spacingLeft=${14 + (c.titleDx ?? 0)};spacingTop=6;textOpacity=100;`, c.x + dx, c.y + dy, c.width, c.height));
    }
  }
  const boxes = new Map();
  for (const n of scene.nodes) {
    cells.push(...classCells(n, dx, dy));
    boxes.set(n.id, { x: n.x + n.m.box.x + dx, y: n.y + n.m.box.y + dy, w: n.m.box.width, h: n.m.box.height });
  }
  for (const e of scene.edges) {
    const pts = e.points.map((p) => ({ x: p.x + dx, y: p.y + dy }));
    const sb = boxes.get(e.source);
    const tb = boxes.get(e.target);
    const frac = (p, b) => `${r2((p.x - b.x) / b.w)};${r2((p.y - b.y) / b.h)}`;
    const [ex, ey] = frac(pts[0], sb).split(';');
    const [nx, ny] = frac(pts[pts.length - 1], tb).split(';');
    const style = `${relationStyle(e.rel.type)}exitX=${ex};exitY=${ey};exitDx=0;exitDy=0;exitPerimeter=0;entryX=${nx};entryY=${ny};entryDx=0;entryDy=0;entryPerimeter=0;`;
    cells.push(edge(`rel:${e.id}`, style, pts, { source: `class:${e.source}`, target: `class:${e.target}` }));
    e.labels.forEach((l, k) => {
      const color = e.rel.type === 'bind' ? RELATION_COLOR.bind : '#444444';
      cells.push(vertex(`label:${e.id}:${k}`, html(l.text), `text;html=1;${FONT}fontSize=10.5;fontColor=${color};labelBackgroundColor=#FFFFFF;align=left;verticalAlign=middle;spacing=0;spacingLeft=2;whiteSpace=nowrap;`, l.x + dx, l.y + dy, l.width, l.height));
    });
  }
  const width = Math.max(scene.width, 1800) + 2 * DIAGRAM_PAD;
  return { id: 'class-diagram', name: 'Class diagram', width, height: scene.height + headerHeight() + 2 * DIAGRAM_PAD, cells };
}

// ------------------------------------------------------------------ figures (layers, extensibility)

/** A figure from figures.mjs as a draw.io page. */
export function figurePage(fig, { id, name }) {
  const cells = [];
  fig.items.forEach((it, i) => {
    const key = `${id}:${i}`;
    const dash = it.dashed ? 'dashed=1;dashPattern=8 5;' : '';
    if (it.type === 'ellipse') {
      cells.push(vertex(key, '', `ellipse;html=1;fillColor=${it.fill};strokeColor=${it.stroke};strokeWidth=${it.strokeWidth || 2};${dash}`, it.cx - it.r, it.cy - it.r, 2 * it.r, 2 * it.r));
    } else if (it.type === 'rect' || it.type === 'chip') {
      const label = it.type !== 'chip' ? '' : it.lines ? it.lines.map(html).join('<br>') : it.sub ? `<font style="font-size:${(it.size || 12) - 2}px;font-weight:normal">${html(it.sub)}</font><br>${html(it.text)}` : html(it.text);
      cells.push(vertex(key, label, `rounded=1;absoluteArcSize=1;arcSize=${2 * (it.rx ?? 6)};html=1;${FONT}fillColor=${it.fill};strokeColor=${it.stroke};strokeWidth=${it.strokeWidth || 1.2};fontSize=${it.size || 12};fontColor=${it.color || '#1A1A1A'};fontStyle=${it.bold ? 1 : 0};align=center;verticalAlign=middle;whiteSpace=nowrap;spacing=0;${dash}`, it.x, it.y, it.w, it.h));
    } else if (it.type === 'text') {
      cells.push(textCell(key, it));
    } else if (it.type === 'arrow') {
      const end = it.head === 'triangle' ? 'block;endFill=0;endSize=14' : it.head === 'filled' ? 'block;endFill=1;endSize=12' : it.head === 'open' ? 'open;endFill=0;endSize=10' : 'none';
      cells.push(edge(key, `edgeStyle=none;html=1;rounded=0;strokeColor=${it.color};strokeWidth=${it.width || 1.4};endArrow=${end};startArrow=${it.tail === 'diamond' ? 'diamondThin;startFill=1;startSize=14' : 'none'};${it.dashed ? 'dashed=1;dashPattern=7 5;' : ''}`, it.points));
      if (it.label) cells.push(textCell(`${key}:label`, it.label));
    }
  });
  return { id, name, width: fig.width, height: fig.height, cells };
}
