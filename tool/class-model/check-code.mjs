#!/usr/bin/env node
/**
 * Compares docs/diagrams/class-model.json with the TypeScript code of src/ in both directions.
 *
 *   Model → code: every class, interface and enum of the model exists in the module, layer and
 *   folder the model says, with the same type parameters and bounds, the same generalizations and
 *   realizations, the same attributes (type and visibility), the same constructors and the same
 *   public and protected methods (parameters and return type); every relation is backed by a field
 *   (an association with a role), a heritage clause, or a use in the class body.
 *   Code → model: every exported class and interface of src/ is in the model (a class, or a record
 *   when it only carries data), unless `exclusions` lists it with its reason.
 *
 * Usage: node tool/class-model/check-code.mjs [--root <repo>]   (exit 1 on any difference)
 * Each difference names what is missing, on which side, and the file and line.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readCode, typeText } from './code-model.mjs';
import { umlType } from './uml.mjs';
import { genericUses } from './rules.mjs';

const baseName = (t) => String(t).replace(/<.*$/s, '').trim();
// The model writes types as UML does; the code's types go through the same function (uml.mjs).
const norm = (t) => umlType(typeText(String(t)));
const sig = (params) => params.map((p) => `${p.name}: ${norm(p.type)}`).join(', ');
const isRecordDecl = (d) => d.kind === 'type' || (d.kind === 'interface' && d.methods.length === 0);

/** The differences between a parsed model and the declarations read from the code. */
export function compare(model, code) {
  const out = [];
  const diff = (where, text) => out.push(`${where}: ${text}`);
  const modelName = (d) => model.classes.find((c) => (c.codeName || c.name) === d.name && c.package === d.module);
  const byModelName = new Map(model.classes.map((c) => [c.name, c]));
  const codeOf = (c) => code.find((d) => d.name === (c.codeName || c.name) && d.module === c.package && !isRecordDecl(d));
  const nameInModel = (codeName, module) => {
    const exact = model.classes.find((c) => (c.codeName || c.name) === codeName && c.package === module);
    return exact ? exact.name : codeName;
  };

  // ---------------------------------------------------------------- model → code
  for (const c of model.classes) {
    const d = codeOf(c);
    if (!d) {
      diff(`model ${c.name}`, `missing in the code (no exported ${c.kind} ${c.codeName || c.name} in the ${c.package} module)`);
      continue;
    }
    const at = `${d.file}:${d.line} ${c.name}`;
    if (d.layer !== c.layer || d.folder !== c.folder) diff(at, `the model places it in ${c.layer} ${c.folder}, the code in ${d.layer} ${d.folder}`);
    const kind = d.kind === 'abstract' ? 'abstract' : d.kind;
    if (kind !== c.kind) diff(at, `kind ${c.kind} in the model, ${kind} in the code`);
    const tp = (xs) => xs.map((p) => `${p.name}${p.bound ? ` extends ${norm(p.bound)}` : ''}`).join(', ');
    if (tp(c.typeParameters) !== tp(d.typeParameters)) diff(at, `type parameters <${tp(c.typeParameters)}> in the model, <${tp(d.typeParameters)}> in the code`);
    // Heritage: generalizations and realizations to classes of the model.
    const inModel = (t) => byModelName.has(nameInModel(baseName(t), d.module)) || byModelName.has(baseName(t));
    const heritage = (xs) => xs.filter(inModel).map((t) => norm(t).replace(/\s/g, '')).sort().join(' ');
    // A «bind» to a template the code extends or implements is that heritage clause (an input port
    // extending IUseCase<A, B>); any other «bind» is a use of the template in a member's type.
    const targetCodeName = (r) => { const t = byModelName.get(r.target); return t ? t.codeName || t.name : r.target; };
    const inHeritage = (r, xs) => xs.some((x) => baseName(x) === targetCodeName(r));
    const heritageText = (r) => norm(r.targetType || r.target).replace(/\s/g, '').replace(/^[a-z]+::/, '');
    const binds = c.relations.filter((r) => r.type === 'bind');
    // An interface that extends another generalizes it (UML 2.5, 9.9.4); a class realizes what it implements.
    const codeGenList = d.extends;
    const codeRealList = d.kind === 'interface' ? [] : d.implements;
    const modelGen = [...c.relations.filter((r) => r.type === 'generalization'), ...binds.filter((r) => inHeritage(r, codeGenList))].map(heritageText);
    const modelReal = [...c.relations.filter((r) => r.type === 'realization'), ...binds.filter((r) => inHeritage(r, codeRealList))].map(heritageText);
    const generics = new Map(model.classes.filter((x) => (x.typeParameters || []).length).map((x) => [x.codeName || x.name, x]));
    const memberTypes = [...d.attributes.map((a) => a.type), ...d.constructors.flatMap((k) => k.parameters.map((p) => p.type)), ...d.methods.flatMap((m) => [...m.parameters.map((p) => p.type), m.returns])].map(norm);
    for (const r of binds.filter((x) => !inHeritage(x, [...codeGenList, ...codeRealList]))) {
      const args = (r.bindings || []).map((b) => b.argument.replace(/\s/g, ''));
      const used = memberTypes.some((t) => genericUses(t, generics).some((u) => u.template === targetCodeName(r) && u.args.map((a) => a.replace(/\s/g, '')).join(',') === args.join(',')));
      if (!used) diff(at, `«bind» to ${r.target} <${args.join(', ')}> is neither a heritage clause nor the type of a member`);
    }
    if (modelGen.sort().join(' ') !== heritage(codeGenList)) diff(at, `generalizes ${modelGen.join(', ') || 'nothing'} in the model, ${heritage(codeGenList) || 'nothing'} in the code`);
    if (modelReal.sort().join(' ') !== heritage(codeRealList)) diff(at, `realizes ${modelReal.join(', ') || 'nothing'} in the model, ${heritage(codeRealList) || 'nothing'} in the code`);
    // Attributes: every field but the private static ones (implementation constants).
    const codeAttrs = d.attributes.filter((a) => !(a.static && a.visibility === 'private'));
    for (const a of c.attributes) {
      const x = codeAttrs.find((y) => y.name === a.name);
      if (!x) diff(at, `attribute ${a.name} is in the model, not in the code`);
      else {
        const line = `${d.file}:${x.line} ${c.name}.${a.name}`;
        if (norm(x.type) !== norm(a.type)) diff(line, `type ${a.type} in the model, ${x.type} in the code`);
        if (x.visibility !== a.visibility) diff(line, `visibility ${a.visibility} in the model, ${x.visibility} in the code`);
        if (!!x.static !== !!a.static) diff(line, `static ${!!a.static} in the model, ${!!x.static} in the code`);
      }
    }
    for (const x of codeAttrs) if (!c.attributes.some((a) => a.name === x.name)) diff(`${d.file}:${x.line} ${c.name}.${x.name}`, 'attribute in the code, not in the model');
    // Constructors.
    const modelCtors = c.operations.filter((o) => o.kind === 'constructor');
    if (modelCtors.length !== d.constructors.length) diff(at, `${modelCtors.length} constructor(s) in the model, ${d.constructors.length} in the code`);
    modelCtors.forEach((o, i) => {
      const k = d.constructors[i];
      if (!k) return;
      const line = `${d.file}:${k.line} ${c.name} constructor`;
      if (sig(o.parameters) !== sig(k.parameters)) diff(line, `(${sig(o.parameters)}) in the model, (${sig(k.parameters)}) in the code`);
      if (o.visibility !== k.visibility) diff(line, `visibility ${o.visibility} in the model, ${k.visibility} in the code`);
    });
    // Public and protected methods (getters are queries without parameters).
    const codeOps = d.methods.filter((m) => m.visibility !== 'private');
    for (const o of c.operations.filter((x) => x.kind !== 'constructor')) {
      const m = codeOps.find((x) => x.name === o.name && !!x.static === !!o.static);
      if (!m) {
        diff(at, `operation ${o.name}() is in the model, not in the code`);
        continue;
      }
      const line = `${d.file}:${m.line} ${c.name}.${o.name}`;
      if (sig(o.parameters) !== sig(m.parameters)) diff(line, `parameters (${sig(o.parameters)}) in the model, (${sig(m.parameters)}) in the code`);
      if (norm(o.returns) !== norm(m.returns)) diff(line, `returns ${o.returns} in the model, ${m.returns} in the code`);
      if (o.visibility !== m.visibility) diff(line, `visibility ${o.visibility} in the model, ${m.visibility} in the code`);
    }
    for (const m of codeOps) if (!c.operations.some((o) => o.kind !== 'constructor' && o.name === m.name && !!o.static === !!m.static)) diff(`${d.file}:${m.line} ${c.name}.${m.name}`, 'operation in the code, not in the model');
    // Relations backed by a field, a heritage clause or a use in the body.
    for (const r of c.relations) {
      if (r.type === 'generalization' || r.type === 'realization' || r.type === 'bind') continue;
      const target = byModelName.get(r.target);
      const targetCode = target ? target.codeName || target.name : r.target;
      const mentions = (t) => new RegExp(`\\b${targetCode}\\b`).test(t || '');
      if (r.role) {
        const f = d.attributes.find((a) => a.name === r.role);
        if (!f || !mentions(f.type)) diff(at, `${r.type} ${r.role} → ${r.target} has no field ${r.role} of that type`);
      } else if (!(d.references || []).includes(targetCode) && !d.constructors.some((k) => k.parameters.some((p) => mentions(p.type)))) {
        diff(at, `${r.type} → ${r.target} is backed by no field, parameter or use in the class`);
      }
    }
  }

  // ---------------------------------------------------------------- code → model
  const excluded = new Map((model.exclusions || []).map((e) => [e.name, e.reason]));
  const records = new Set((model.records || []).map((r) => `${r.package}|${r.name}`));
  for (const d of code) {
    if (excluded.has(d.name)) continue;
    const where = `${d.file}:${d.line} ${d.name}`;
    if (isRecordDecl(d)) {
      if (!records.has(`${d.module}|${d.name}`)) diff(where, `${d.kind === 'type' ? 'type alias' : 'data interface'} in the code, not in the records of the model`);
    } else if (!modelName(d)) diff(where, `${d.kind} in the code, not in the model (add it, or list it in exclusions with the reason)`);
  }
  for (const r of model.records || []) {
    if (!code.some((d) => isRecordDecl(d) && d.name === r.name && d.module === r.package)) diff(`model record ${r.name}`, 'missing in the code');
  }
  for (const e of model.exclusions || []) {
    if (!e.reason) diff(`model exclusion ${e.name}`, 'an exclusion needs its reason');
    if (!code.some((d) => d.name === e.name)) diff(`model exclusion ${e.name}`, 'excluded, but not in the code');
  }
  return out;
}

function main() {
  const args = process.argv.slice(2);
  const root = path.resolve(args.includes('--root') ? args[args.indexOf('--root') + 1] : '.');
  const model = JSON.parse(fs.readFileSync(path.join(root, 'docs/diagrams/class-model.json'), 'utf8'));
  const differences = compare(model, readCode(root));
  if (differences.length) {
    console.error(`The class model and the code differ (${differences.length}):\n  ${differences.join('\n  ')}`);
    process.exit(1);
  }
  console.log(`Class model matches the code: ${model.classes.length} classes, ${(model.records || []).length} records, ${(model.exclusions || []).length} exclusions.`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
