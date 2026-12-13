/**
 * The UML rules of the class model (decision 20 of the 2026-12-01 diagram corrections, which the
 * API applies with the same notation as the app). Each broken rule is one message naming the
 * class; `generate.mjs --check` fails on any of them.
 *
 * A rule the code itself breaks is listed in the model under `knownContradictions` with its
 * reason: the diagram draws the code as it is, and the message becomes a warning until the code
 * changes (the diagram never hides a contradiction).
 */

import { tsOnlySyntax } from './uml.mjs';

const LAYERS = ['domain', 'application', 'adapters', 'frameworks'];
/** Errors of the language that an operation may raise without a class in the model. */
export const BUILT_IN_ERRORS = new Set(['Error', 'RangeError', 'TypeError']);
/** Stereotypes of classes that legitimately only carry data and queries (D-2). */
export const DATA_STEREOTYPES = new Set(['ReadModel', 'RequestModel', 'ResponseModel', 'DTO', 'Error', 'ValueObject']);

const typesOf = (c) => [
  ...c.attributes.map((a) => a.type),
  ...c.operations.flatMap((o) => [...(o.parameters || []).map((p) => p.type), o.returns || '']),
  ...c.relations.map((r) => r.targetType || ''),
];

/**
 * Every use of a generic class of the model with concrete arguments in a type:
 * `Promise<PaginatedResponse<X>>` gives { template: 'PaginatedResponse', args: ['X'] }.
 */
export function genericUses(type, generics) {
  const out = [];
  const text = String(type || '');
  const re = /\b([A-Z][A-Za-z0-9]*)</g;
  let m;
  while ((m = re.exec(text))) {
    if (!generics.has(m[1])) continue;
    let depth = 1;
    let i = m.index + m[0].length;
    const start = i;
    for (; i < text.length && depth > 0; i++) {
      if (text[i] === '<') depth += 1;
      if (text[i] === '>') depth -= 1;
    }
    const inner = text.slice(start, i - 1);
    const args = [];
    let d = 0;
    let cur = '';
    for (const ch of inner) {
      if (ch === '<') d += 1;
      if (ch === '>') d -= 1;
      if (ch === ',' && d === 0) {
        args.push(cur.trim());
        cur = '';
      } else cur += ch;
    }
    if (cur.trim()) args.push(cur.trim());
    out.push({ template: m[1], args });
  }
  return out;
}

/** Every rule the model breaks: [{ rule, cls, member, text }] (member is null for a class-level rule). */
export function umlViolations(model) {
  const classes = model.classes;
  const byName = new Map(classes.map((c) => [c.name, c]));
  const generics = new Map(classes.filter((c) => (c.typeParameters || []).length).map((c) => [c.name, c]));
  const out = [];
  const add = (rule, cls, text, member = null) => out.push({ rule, cls, member, text });
  const namedByOthers = (name) => classes.some((o) => o.name !== name && o.relations.some((r) => r.target === name));
  for (const c of classes) {
    for (const a of c.attributes) {
      if (a.visibility !== 'private') add('public-attribute', c.name, `${a.visibility} attribute ${a.name}`, a.name);
      if (/\{readOnly\}|\[0\.\.1\]|\?$/.test(a.type) || a.readOnly || a.derived || /^\//.test(a.name)) add('attribute-notation', c.name, `attribute ${a.name} uses readOnly, a derived mark, ? or [0..1]`, a.name);
      if (tsOnlySyntax(a.type)) add('typescript-syntax', c.name, `attribute ${a.name} : ${a.type} keeps TypeScript syntax (readonly, Readonly, | null, | undefined, =>, {…})`, a.name);
      if (c.kind === 'interface') add('interface-attribute', c.name, `interface with the attribute ${a.name}`, a.name);
    }
    for (const o of c.operations) {
      if (/«create»/.test(o.name) || o.kind === 'factory') add('create-stereotype', c.name, `${o.name} uses «create»`);
      if (o.kind !== 'constructor' && !o.returns) add('missing-return-type', c.name, `${o.name}() has no return type`);
      if (o.kind === 'constructor' && o.returns) add('constructor-return-type', c.name, `constructor ${o.name} has a return type`);
      for (const p of o.parameters || []) if (/\?$|\[0\.\.1\]/.test(p.type)) add('attribute-notation', c.name, `parameter ${p.name} of ${o.name} uses ? or [0..1]`, o.name);
      for (const t of [...(o.parameters || []).map((p) => p.type), o.returns]) if (t && tsOnlySyntax(t)) add('typescript-syntax', c.name, `${o.name} uses the type ${t}, with TypeScript syntax`, o.name);
      for (const e of o.exceptions || []) if (!byName.has(e) && !BUILT_IN_ERRORS.has(e)) add('unknown-exception', c.name, `${o.name} raises ${e}, which is not in the model`, o.name);
    }
    for (const r of c.relations) {
      if (r.type === 'dependency') add('dependency', c.name, `dependency to ${r.target} (draw an association or nothing, decision 13)`);
      const t = byName.get(r.target);
      if (!t) {
        add('unknown-target', c.name, `relation to ${r.target}, which is not in the model`);
        continue;
      }
      if (t.stereotypes.includes('Error') && r.type !== 'generalization') add('line-to-error', c.name, `${r.type} to the error ${t.name} (use {exception}, D-1)`);
      // Decision 12 and UML 2.5, 9.3.4: binding a template to arguments is a «bind», not a realization.
      if (r.type !== 'bind' && (r.bindings || []).some((b) => b.parameter !== b.argument)) add('bind-as-realization', c.name, `${r.type} to ${t.name} binds ${r.bindings.map((b) => `${b.parameter} = ${b.argument}`).join(', ')}: draw it as «bind»`, r.target);
      if (r.type === 'bind') for (const b of r.bindings || []) if (tsOnlySyntax(b.argument)) add('typescript-syntax', c.name, `«bind» to ${t.name} uses the argument ${b.argument}, with TypeScript syntax`, r.target);
      if (LAYERS.indexOf(c.layer) < LAYERS.indexOf(t.layer)) add('outward-dependency', c.name, `${c.layer} → ${t.layer}: ${r.type} to ${t.name}`);
    }
    const bindOnly = c.relations.length > 0 && c.relations.every((r) => r.type === 'bind');
    if (c.kind !== 'enum' && !c.attributes.length && !c.operations.length && !bindOnly) add('empty-class', c.name, 'class without members');
    if (c.kind === 'enum' && !(c.literals || []).length) add('empty-class', c.name, 'enumeration without literals');
    const behaviour = c.operations.some((o) => o.kind !== 'constructor');
    if (c.kind !== 'interface' && c.kind !== 'enum' && c.attributes.length && !behaviour && !c.stereotypes.some((s) => DATA_STEREOTYPES.has(s))) add('data-only', c.name, 'only data, without a legitimate data stereotype');
    if (c.kind === 'abstract' && !classes.some((o) => o.relations.some((r) => r.type === 'generalization' && r.target === c.name))) add('abstract-without-subclass', c.name, 'abstract class nothing specializes');
    if (c.kind === 'interface' && !classes.some((o) => o.relations.some((r) => (r.type === 'realization' || r.type === 'generalization') && r.target === c.name))) add('interface-unrealized', c.name, 'interface nothing realizes');
    for (const p of c.typeParameters || []) {
      const used = typesOf(c).some((t) => new RegExp(`\\b${p.name}\\b`).test(t));
      if (!used) add('unused-type-parameter', c.name, `type parameter ${p.name} is not used`);
    }
    // Every instantiation of a generic with concrete arguments is shown as a «bind» (decision 12).
    const own = new Set((c.typeParameters || []).map((p) => p.name));
    const members = [
      ...c.attributes.map((a) => [a.name, a.type]),
      ...c.operations.flatMap((o) => [...(o.parameters || []).map((p) => [o.name, p.type]), [o.name, o.returns]]),
    ];
    const bound = (template, args) => c.relations.some((r) => r.target === template && (r.bindings || []).length === args.length && r.bindings.every((b, i) => b.argument.replace(/\s/g, '') === args[i].replace(/\s/g, '')));
    const reported = new Set();
    for (const [member, type] of members) {
      for (const u of genericUses(type, generics)) {
        if (u.template === c.name) continue;
        if (u.args.some((a) => [...own].some((p) => new RegExp(`\\b${p}\\b`).test(a)))) continue;
        const key = `${u.template}<${u.args.join(',')}>`;
        if (reported.has(key) || bound(u.template, u.args)) continue;
        reported.add(key);
        add('generic-without-bind', c.name, `uses ${u.template}<${u.args.join(', ')}> in ${member} without a «bind» to it`, member);
      }
    }
    if (!c.relations.length && !namedByOthers(c.name)) add('no-relations', c.name, 'class without relations');
    if (!c.summary) add('no-summary', c.name, 'class without a summary');
  }
  return out;
}

/**
 * Splits the violations into errors and the warnings that `knownContradictions` explains. An entry
 * matches one violation by class, rule and member, so a new violation of the same rule in the same
 * class is still an error; an entry that matches nothing is stale and is an error too, so the list
 * shrinks as the code is fixed.
 */
export function classify(model, violations) {
  const known = model.knownContradictions || [];
  const matches = (k, v) => k.class === v.cls && k.rule === v.rule && (k.member ?? null) === (v.member ?? null);
  const isKnown = (v) => known.some((k) => matches(k, v));
  const stale = known.filter((k) => !violations.some((v) => matches(k, v)));
  return {
    errors: [
      ...violations.filter((v) => !isKnown(v)),
      ...stale.map((k) => ({ rule: 'stale-contradiction', cls: k.class, member: k.member ?? null, text: `the known contradiction [${k.rule}]${k.member ? ` on ${k.member}` : ''} no longer happens: remove it from knownContradictions` })),
    ],
    warnings: violations.filter(isKnown),
  };
}
