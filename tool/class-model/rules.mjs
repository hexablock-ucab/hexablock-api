/**
 * The UML rules of the class model (decision 20 of the 2026-12-01 diagram corrections, which the
 * API applies with the same notation as the app). Each broken rule is one message naming the
 * class; `generate.mjs --check` fails on any of them.
 *
 * A rule the code itself breaks is listed in the model under `knownContradictions` with its
 * reason: the diagram draws the code as it is, and the message becomes a warning until the code
 * changes (the diagram never hides a contradiction).
 */

const LAYERS = ['domain', 'application', 'adapters', 'frameworks'];
/** Errors of the language that an operation may raise without a class in the model. */
export const BUILT_IN_ERRORS = new Set(['Error', 'RangeError', 'TypeError']);
/** Stereotypes of classes that legitimately only carry data and queries (D-2). */
export const DATA_STEREOTYPES = new Set(['Read Model', 'Request Model', 'Response Model', 'DTO', 'Error', 'Value Object']);

const typesOf = (c) => [
  ...c.attributes.map((a) => a.type),
  ...c.operations.flatMap((o) => [...(o.parameters || []).map((p) => p.type), o.returns || '']),
  ...c.relations.map((r) => r.targetType || ''),
];

/** Every rule the model breaks: [{ rule, cls, text }]. */
export function umlViolations(model) {
  const classes = model.classes;
  const byName = new Map(classes.map((c) => [c.name, c]));
  const out = [];
  const add = (rule, cls, text) => out.push({ rule, cls, text });
  const namedByOthers = (name) => classes.some((o) => o.name !== name && o.relations.some((r) => r.target === name));
  for (const c of classes) {
    for (const a of c.attributes) {
      if (a.visibility !== 'private') add('public-attribute', c.name, `${a.visibility} attribute ${a.name}`);
      if (/\{readOnly\}|\[0\.\.1\]|\?$/.test(a.type) || a.readOnly || a.derived || /^\//.test(a.name)) add('attribute-notation', c.name, `attribute ${a.name} uses readOnly, a derived mark, ? or [0..1]`);
    }
    if (c.kind === 'interface' && c.attributes.length) add('interface-attribute', c.name, `interface with attributes: ${c.attributes.map((a) => a.name).join(', ')}`);
    for (const o of c.operations) {
      if (/«create»/.test(o.name) || o.kind === 'factory') add('create-stereotype', c.name, `${o.name} uses «create»`);
      if (o.kind !== 'constructor' && !o.returns) add('missing-return-type', c.name, `${o.name}() has no return type`);
      if (o.kind === 'constructor' && o.returns) add('constructor-return-type', c.name, `constructor ${o.name} has a return type`);
      for (const p of o.parameters || []) if (/\?$|\[0\.\.1\]/.test(p.type)) add('attribute-notation', c.name, `parameter ${p.name} of ${o.name} uses ? or [0..1]`);
      for (const e of o.exceptions || []) if (!byName.has(e) && !BUILT_IN_ERRORS.has(e)) add('unknown-exception', c.name, `${o.name} raises ${e}, which is not in the model`);
    }
    for (const r of c.relations) {
      if (r.type === 'dependency') add('dependency', c.name, `dependency to ${r.target} (draw an association or nothing, decision 13)`);
      const t = byName.get(r.target);
      if (!t) {
        add('unknown-target', c.name, `relation to ${r.target}, which is not in the model`);
        continue;
      }
      if (t.stereotypes.includes('Error') && r.type !== 'generalization') add('line-to-error', c.name, `${r.type} to the error ${t.name} (use {exception}, D-1)`);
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
    if (!c.relations.length && !namedByOthers(c.name)) add('no-relations', c.name, 'class without relations');
    if (!c.summary) add('no-summary', c.name, 'class without a summary');
  }
  return out;
}

/** Splits the violations into errors and the warnings that `knownContradictions` explains. */
export function classify(model, violations) {
  const known = model.knownContradictions || [];
  const isKnown = (v) => known.some((k) => k.class === v.cls && k.rule === v.rule);
  return { errors: violations.filter((v) => !isKnown(v)), warnings: violations.filter(isKnown) };
}
