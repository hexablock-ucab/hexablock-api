#!/usr/bin/env node
/**
 * Generates, from docs/diagrams/class-model.json (the source of truth of the class model):
 *   - the class diagram (assignment §4.1): class-diagram.svg, .png and .drawio, one image with
 *     every class of the model;
 *   - the Clean Architecture layers diagram (§4.2): clean-architecture.svg, .png and .drawio;
 * Layout: ELK Layered (vendor/elk.bundled.js) through layout.mjs; drawing: uml.mjs and figures.mjs;
 * editable sources: drawio.mjs.
 * The renderer comes from hexablock-app PR #31 (feat/diagram-renderer), with the notation of the
 * 2026-12-01 diagram corrections.
 *
 * Usage: node tool/class-model/generate.mjs [--check] [--root <repo>]
 *   --check  writes nothing. It exits 1 and lists every generated file that differs from the
 *            repository (a PNG is compared through the hash of the SVG it was rendered from, so
 *            the check needs no rasterizer) and every UML rule the model breaks (rules.mjs).
 * Writing the PNG files needs the development dependency @resvg/resvg-js.
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { renderDiagram } from './uml.mjs';
import { layoutDiagram, linesThroughBoxes, linesThroughDecorations, linesAlongBorders, labelCollisions, linesThroughTitles, shortEnds, sharedEnds, labelsFarFromEnd } from './layout.mjs';
import { layersFigure, renderFigureSvg, overlappingChips, chipsOutsideRing, linesThroughChips, titlesOnRing, floatingChips } from './figures.mjs';
import { drawioFile, classDiagramPage, figurePage } from './drawio.mjs';
import { umlViolations, classify } from './rules.mjs';

const require = createRequire(import.meta.url);

/** The two diagrams: base path, title and the zoom of their PNG (1 = one SVG unit per pixel). */
export const DIAGRAMS = {
  class: { base: 'docs/diagrams/class-diagram', title: 'HexaBlock API — class diagram (UML 2.5)', png: 1.15 },
  layers: { base: 'docs/diagrams/clean-architecture', title: 'HexaBlock API — Clean Architecture layers', png: 0.8 },
};

/** The type arguments of a type such as `IUseCase<A, B<C>>`: ['A', 'B<C>']. */
export function typeArgs(type) {
  const i = type.indexOf('<');
  if (i < 0) return [];
  const inner = type.slice(i + 1, type.lastIndexOf('>'));
  const out = [];
  let depth = 0;
  let cur = '';
  for (const ch of inner) {
    if (ch === '<') depth += 1;
    if (ch === '>') depth -= 1;
    if (ch === ',' && depth === 0) {
      out.push(cur.trim());
      cur = '';
    } else cur += ch;
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}

/** Structural errors that make the model impossible to draw. */
export function structuralErrors(model) {
  const errors = [];
  const byName = new Map();
  for (const c of model.classes) {
    if (byName.has(c.name)) errors.push(`duplicate class ${c.name}`);
    byName.set(c.name, c);
  }
  for (const c of model.classes) {
    for (const r of c.relations) {
      const t = byName.get(r.target);
      if (!t) continue;
      const args = r.targetType ? typeArgs(r.targetType) : [];
      if (['realization', 'generalization', 'bind'].includes(r.type) && args.length && args.length !== t.typeParameters.length) {
        errors.push(`${c.name}: ${r.targetType} binds ${args.length} of ${t.typeParameters.length} parameters`);
      }
    }
  }
  return errors;
}

/**
 * Generates every derived file from a parsed class model.
 * Returns { files: Map<path, text>, svgs: Map<base path, svg>, errors, warnings, scene }.
 */
export async function generate(model, { elk } = {}) {
  const errors = structuralErrors(model);
  const { errors: broken, warnings } = classify(model, umlViolations(model));
  errors.push(...broken.map((v) => `[${v.rule}] ${v.cls}: ${v.text}`));
  const files = new Map();
  const svgs = new Map();
  if (structuralErrors(model).length || !elk) return { files, svgs, errors, warnings, scene: null };
  const classes = model.classes;
  // The notes of the model (the composition root) are laid out with the classes of their scope.
  const notes = (model.notes || []).map((n) => ({ ...n, name: `note:${n.id}`, kind: 'note', stereotypes: [], attributes: [], operations: [], relations: [], typeParameters: [], literals: [], patterns: [], traces: [], port: null }));
  const scene = await layoutDiagram([...classes, ...notes], elk);
  const subtitle = `Generated from docs/diagrams/class-model.json: ${classes.length} classes, ${scene.edges.length} relations drawn as lines, ${(model.records || []).length} records and type aliases listed in the model. Do not edit by hand.`;
  const classSvg = renderDiagram(scene, { title: DIAGRAMS.class.title, subtitle });
  svgs.set(DIAGRAMS.class.base, classSvg);
  files.set(`${DIAGRAMS.class.base}.svg`, `${classSvg}\n`);
  files.set(`${DIAGRAMS.class.base}.drawio`, drawioFile([classDiagramPage(scene, { title: DIAGRAMS.class.title })]));
  for (const x of linesThroughBoxes(scene)) errors.push(`[line-through-box] the line ${x.edge} crosses the box of ${x.box}`);
  for (const x of linesThroughDecorations(scene)) errors.push(`[line-through-box] the line ${x.edge} crosses the ${x.box}`);
  for (const x of shortEnds(scene)) errors.push(`[short-line-end] the line ${x.edge} turns less than a marker before the box of ${x.box}`);
  for (const x of sharedEnds(scene)) errors.push(`[shared-line-end] the lines ${x.edges.join(' and ')} end on one spot of the box of ${x.box}`);
  for (const x of labelsFarFromEnd(scene)) errors.push(`[label-far-from-end] the label "${x.label}" of ${x.edge} lies far from the end it names`);
  for (const x of linesAlongBorders(scene)) errors.push(`[line-on-border] the line ${x.edge} ${x.what} the box of ${x.box}`);
  for (const x of linesThroughTitles(scene)) errors.push(`[line-through-title] the line ${x.edge} crosses the ${x.box}`);
  // A label on its opaque ground may hide a line that passes under it when no free place exists
  // beside its own line; every other contact is an error.
  for (const x of labelCollisions(scene)) {
    if (x.with.startsWith('line ')) warnings.push({ rule: 'label-over-line', cls: x.edge, text: `the label "${x.label}" lies over the ${x.with} (no free place beside its own line; the label hides it)`, layout: true });
    else errors.push(`[label-collision] the label "${x.label}" of ${x.edge} touches ${x.with}`);
  }
  const drawn = new Set(scene.nodes.map((n) => n.id));
  classes.filter((c) => !drawn.has(c.name)).forEach((c) => errors.push(`${c.name} is missing from the class diagram`));
  const fig = layersFigure(model, { title: DIAGRAMS.layers.title });
  for (const o of overlappingChips(fig)) errors.push(`[layers-overlap] two boxes of the layers diagram overlap: ${o}`);
  for (const o of chipsOutsideRing(fig)) errors.push(`[layers-ring] a box of the layers diagram leaves its ring: ${o}`);
  for (const o of linesThroughChips(fig)) errors.push(`[layers-line-through-box] ${o}`);
  for (const o of floatingChips(fig)) errors.push(`[layers-floating-box] the box ${o} of the layers diagram has no line`);
  for (const o of titlesOnRing(fig)) errors.push(`[layers-title-on-ring] the outer ring crosses the sector title ${o}`);
  const layersSvg = renderFigureSvg(fig);
  svgs.set(DIAGRAMS.layers.base, layersSvg);
  files.set(`${DIAGRAMS.layers.base}.svg`, `${layersSvg}\n`);
  files.set(`${DIAGRAMS.layers.base}.drawio`, drawioFile([figurePage(fig, { id: 'layers', name: 'Clean Architecture layers' })]));
  return { files, svgs, errors, warnings, scene };
}

// ---------------------------------------------------------------- PNG files

/** The keyword of the PNG text chunk that records the hash of the SVG the image comes from. */
const PNG_KEY = 'hexablock:source-svg-sha256';
const sha256 = (text) => crypto.createHash('sha256').update(text).digest('hex');

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function crc32(buf) {
  let c = 0xffffffff;
  for (const b of buf) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

/** A PNG with a tEXt chunk (keyword, text) inserted after its IHDR chunk. */
export function withPngText(png, keyword, text) {
  const data = Buffer.concat([Buffer.from(keyword, 'latin1'), Buffer.from([0]), Buffer.from(text, 'latin1')]);
  const type = Buffer.from('tEXt', 'latin1');
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([type, data])));
  const ihdrEnd = 8 + 4 + 4 + 13 + 4;
  return Buffer.concat([png.subarray(0, ihdrEnd), len, type, data, crc, png.subarray(ihdrEnd)]);
}

/** The text of a PNG's tEXt chunk with the given keyword, or null. */
export function pngText(png, keyword) {
  let at = 8;
  while (at + 8 <= png.length) {
    const len = png.readUInt32BE(at);
    const type = png.toString('latin1', at + 4, at + 8);
    if (type === 'tEXt') {
      const data = png.subarray(at + 8, at + 8 + len);
      const zero = data.indexOf(0);
      if (data.toString('latin1', 0, zero) === keyword) return data.toString('latin1', zero + 1);
    }
    if (type === 'IEND') break;
    at += 12 + len;
  }
  return null;
}

/** Renders an SVG to PNG with resvg at a zoom, recording the SVG's hash in the image. */
export function renderPng(svg, zoom) {
  let Resvg;
  try {
    ({ Resvg } = require('@resvg/resvg-js'));
  } catch {
    throw new Error('Rendering the PNG files needs @resvg/resvg-js: run npm install at the repository root.');
  }
  const png = new Resvg(svg, { fitTo: { mode: 'zoom', value: zoom }, font: { loadSystemFonts: true, defaultFontFamily: 'Arial' } }).render().asPng();
  return withPngText(png, PNG_KEY, sha256(svg));
}

/** The PNG files that are missing or were rendered from another SVG. */
export function pngDifferences(root, svgs) {
  const out = [];
  for (const [base, svg] of svgs) {
    const p = path.join(root, `${base}.png`);
    if (!fs.existsSync(p)) out.push(`${base}.png (missing)`);
    else if (pngText(fs.readFileSync(p), PNG_KEY) !== sha256(svg)) out.push(`${base}.png (rendered from another SVG)`);
  }
  return out;
}

/** Reads the inputs from a repository and generates its derived files. */
export async function generateRepo(root, { model } = {}) {
  const json = model || JSON.parse(fs.readFileSync(path.join(root, 'docs/diagrams/class-model.json'), 'utf8'));
  const ELK = require('./vendor/elk.bundled.js');
  return generate(json, {
    elk: new ELK(),
  });
}

/** The generated files whose content differs from the files in the repository. */
export function differences(root, files) {
  const out = [];
  for (const [rel, text] of files) {
    const p = path.join(root, rel);
    if (!fs.existsSync(p)) out.push(`${rel} (missing)`);
    else if (fs.readFileSync(p, 'utf8').replace(/\r\n/g, '\n') !== text) out.push(rel);
  }
  return out;
}

async function main() {
  const args = process.argv.slice(2);
  const root = path.resolve(args.includes('--root') ? args[args.indexOf('--root') + 1] : '.');
  const { files, svgs, errors, warnings } = await generateRepo(root);
  for (const w of warnings) console.warn(`warning${w.layout ? '' : ' (known contradiction)'} [${w.rule}] ${w.cls}: ${w.text}`);
  if (args.includes('--check')) {
    const diff = [...differences(root, files), ...pngDifferences(root, svgs)];
    if (errors.length) console.error(`Class model errors:\n  ${errors.join('\n  ')}`);
    if (diff.length) console.error(`Generated files out of date; run node tool/class-model/generate.mjs and commit:\n  ${diff.join('\n  ')}`);
    if (errors.length || diff.length) process.exit(1);
    console.log(`Class model OK: ${files.size + svgs.size} generated files match docs/diagrams/class-model.json.`);
    return;
  }
  if (errors.length) {
    console.error(`Class model errors:\n  ${errors.join('\n  ')}`);
    process.exit(1);
  }
  for (const [rel, text] of files) fs.writeFileSync(path.join(root, rel), text);
  let pngs = 0;
  for (const [base, svg] of svgs) {
    // A PNG is rendered again only when its SVG changed: rasterizers differ between machines.
    if (pngDifferences(root, new Map([[base, svg]])).length === 0) continue;
    const key = Object.keys(DIAGRAMS).find((k) => DIAGRAMS[k].base === base);
    fs.writeFileSync(path.join(root, `${base}.png`), renderPng(svg, DIAGRAMS[key].png));
    pngs += 1;
  }
  console.log(`Wrote ${files.size} files and rendered ${pngs} PNG files.`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((e) => {
    console.error(e.stack || e.message || e);
    process.exit(1);
  });
}
