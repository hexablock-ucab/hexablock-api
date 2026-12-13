/**
 * Reads the TypeScript declarations of src/ with the TypeScript compiler API, the way the class
 * model describes them: classes, interfaces and enums with their type parameters, heritage,
 * attributes, constructors and methods. Used by check-code.mjs to compare the code with
 * docs/diagrams/class-model.json in both directions.
 *
 * The text of every type is the text written in the source (whitespace collapsed), not the type
 * the checker infers, so the comparison is stable across TypeScript versions.
 */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);

/** The four Clean Architecture layers, by folder (AGENTS.md §3). */
export const LAYER_OF_FOLDER = {
  domain: 'domain',
  application: 'application',
  'interface-adapters': 'adapters',
  frameworks: 'frameworks',
};

/** Collapses whitespace and drops trailing separators, so `{ a: x;\n b: y }` reads as one line. */
export const typeText = (text) => String(text).replace(/\s+/g, ' ').replace(/\s*([,;])\s*}/g, ' }').replace(/;\s*/g, '; ').replace(/\(\s+/g, '(').replace(/\s+\)/g, ')').trim();

/** Where a file sits: its module (accounts, levels, progress or shared), layer and folder. */
export function placeOf(rel) {
  const parts = rel.split('/');
  // src/shared/<layer>/... or src/modules/<module>/<layer>/... ; src/main.ts and src/app.module.ts are the root.
  if (parts[1] === 'shared') return { module: 'shared', layer: LAYER_OF_FOLDER[parts[2]] || null, folder: parts.slice(2, -1).join('/') };
  if (parts[1] === 'modules') return { module: parts[2], layer: LAYER_OF_FOLDER[parts[3]] || null, folder: parts.slice(3, -1).join('/') };
  return { module: 'root', layer: 'frameworks', folder: '' };
}

function visibilityOf(ts, node) {
  const mods = ts.getCombinedModifierFlags(node);
  if (mods & ts.ModifierFlags.Private) return 'private';
  if (mods & ts.ModifierFlags.Protected) return 'protected';
  if (node.name && ts.isPrivateIdentifier(node.name)) return 'private';
  return 'public';
}
const has = (ts, node, flag) => (ts.getCombinedModifierFlags(node) & flag) !== 0;

function paramsOf(ts, sf, params, inferred = () => 'unknown') {
  return params.map((p) => ({
    name: ts.isIdentifier(p.name) || !p.type ? p.name.getText(sf) : nameOfType(p.type.getText(sf)),
    type: p.type ? typeText(p.type.getText(sf)) : inferred(p),
    optional: !!p.questionToken || !!p.initializer,
  }));
}

/** A destructured parameter is named after its type: `[q, r]: BoardCoordinate` reads as `boardCoordinate`. */
function nameOfType(type) {
  const base = type.replace(/<.*$/s, '').replace(/^readonly\s+/, '').replace(/\W/g, '');
  return base ? base[0].toLowerCase() + base.slice(1) : 'value';
}

function typeParamsOf(sf, tps) {
  return (tps || []).map((t) => ({ name: t.name.getText(sf), bound: t.constraint ? typeText(t.constraint.getText(sf)) : null }));
}

/**
 * Every exported class, interface and enum under `src/` of `root`, in a stable order.
 * Each item: { name, kind, file, line, module, layer, folder, typeParameters, extends, implements,
 * attributes, constructors, methods, literals, properties }.
 */
export function readCode(root) {
  const ts = require('typescript');
  const files = [];
  const walk = (dir) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1))) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) walk(p);
      else if (e.name.endsWith('.ts') && !e.name.endsWith('.d.ts')) files.push(p);
    }
  };
  walk(path.join(root, 'src'));
  const out = [];
  const program = ts.createProgram(files, { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, strict: true, experimentalDecorators: true, skipLibCheck: true, noEmit: true, baseUrl: root });
  const checker = program.getTypeChecker();
  const inferred = (node) => {
    try {
      if (ts.isFunctionLike(node)) {
        const sig = checker.getSignatureFromDeclaration(node);
        return sig ? typeText(checker.typeToString(checker.getReturnTypeOfSignature(sig), undefined, ts.TypeFormatFlags.NoTruncation)) : 'unknown';
      }
      // A constant has the literal as its type (`= 50` is `50`); UML names the type, so it is widened.
      return typeText(checker.typeToString(checker.getBaseTypeOfLiteralType(checker.getTypeAtLocation(node)), undefined, ts.TypeFormatFlags.NoTruncation));
    } catch {
      return 'unknown';
    }
  };
  for (const file of files) {
    const rel = path.relative(root, file).split(path.sep).join('/');
    const sf = program.getSourceFile(file);
    const place = placeOf(rel);
    const line = (n) => sf.getLineAndCharacterOfPosition(n.getStart(sf)).line + 1;
    for (const st of sf.statements) {
      const exported = has(ts, st, ts.ModifierFlags.Export);
      if (!exported) continue;
      const doc = (ts.getJSDocCommentsAndTags(st) || []).filter((d) => ts.isJSDoc(d)).map((d) => (typeof d.comment === 'string' ? d.comment : ts.getTextOfJSDocComment(d.comment) || '')).join(' ').replace(/\s+/g, ' ').trim();
      const base = { file: rel, ...place, doc };
      if (ts.isClassDeclaration(st) && st.name) {
        const c = {
          ...base, name: st.name.text, kind: has(ts, st, ts.ModifierFlags.Abstract) ? 'abstract' : 'class', line: line(st),
          typeParameters: typeParamsOf(sf, st.typeParameters), extends: [], implements: [],
          attributes: [], constructors: [], methods: [], literals: [], decorators: (ts.getDecorators?.(st) || []).map((d) => typeText(d.expression.getText(sf))),
        };
        for (const h of st.heritageClauses || []) {
          const list = h.types.map((t) => typeText(t.getText(sf)));
          if (h.token === ts.SyntaxKind.ExtendsKeyword) c.extends.push(...list);
          else c.implements.push(...list);
        }
        for (const m of st.members) {
          if (ts.isPropertyDeclaration(m)) {
            c.attributes.push({ name: m.name.getText(sf).replace(/^#/, ''), type: m.type ? typeText(m.type.getText(sf)) : inferred(m), inferredType: !m.type, visibility: visibilityOf(ts, m), static: has(ts, m, ts.ModifierFlags.Static), readonly: has(ts, m, ts.ModifierFlags.Readonly), optional: !!m.questionToken, line: line(m) });
          } else if (ts.isConstructorDeclaration(m)) {
            c.constructors.push({ visibility: visibilityOf(ts, m), parameters: paramsOf(ts, sf, m.parameters, inferred), line: line(m) });
            for (const p of m.parameters) {
              const flags = ts.getCombinedModifierFlags(p);
              if (flags & (ts.ModifierFlags.Private | ts.ModifierFlags.Protected | ts.ModifierFlags.Public | ts.ModifierFlags.Readonly)) {
                c.attributes.push({ name: p.name.getText(sf), type: p.type ? typeText(p.type.getText(sf)) : 'unknown', visibility: visibilityOf(ts, p), static: false, readonly: !!(flags & ts.ModifierFlags.Readonly), optional: !!p.questionToken, line: line(p), parameterProperty: true });
              }
            }
          } else if (ts.isMethodDeclaration(m) || ts.isGetAccessorDeclaration(m)) {
            // (handled below)
            if (ts.isMethodDeclaration(m) && m.body === undefined && c.methods.some((x) => x.name === m.name.getText(sf))) continue;
            // An overload signature (no body) stands for the method; the implementation repeats it.
            const overloads = st.members.filter((x) => ts.isMethodDeclaration(x) && x.name.getText(sf) === m.name.getText(sf));
            if (ts.isMethodDeclaration(m) && overloads.length > 1 && m.body !== undefined) continue;
            c.methods.push({
              name: m.name.getText(sf).replace(/^#/, ''), getter: ts.isGetAccessorDeclaration(m), parameters: paramsOf(ts, sf, m.parameters, inferred),
              returns: m.type ? typeText(m.type.getText(sf)) : inferred(m), inferredReturn: !m.type, visibility: visibilityOf(ts, m), static: has(ts, m, ts.ModifierFlags.Static),
              abstract: has(ts, m, ts.ModifierFlags.Abstract), async: has(ts, m, ts.ModifierFlags.Async), typeParameters: typeParamsOf(sf, m.typeParameters), line: line(m),
            });
          }
        }
        c.throws = Object.create(null);
        const calls = new Map();
        c.references = [...new Set((st.getText(sf).match(/\b[A-Z][A-Za-z0-9]*\b/g) || []))].sort();
        for (const m of st.members) {
          if (!(ts.isMethodDeclaration(m) || ts.isConstructorDeclaration(m) || ts.isGetAccessorDeclaration(m)) || !m.body) continue;
          const key = ts.isConstructorDeclaration(m) ? 'constructor' : m.name.getText(sf).replace(/^#/, '');
          const body = m.body.getText(sf);
          const thrown = [...body.matchAll(/throw new ([A-Z][A-Za-z0-9]*)\(/g)].map((x) => x[1]);
          c.throws[key] = [...new Set([...(c.throws[key] || []), ...thrown])];
          calls.set(key, [...body.matchAll(new RegExp(`(?:this|${c.name})\\.#?([a-zA-Z0-9_]+)\\(`, 'g'))].map((x) => x[1]));
        }
        // An operation also raises what the operations of its own class that it calls raise.
        for (let changed = true; changed;) {
          changed = false;
          for (const [key, callees] of calls) {
            for (const callee of callees) {
              for (const e of c.throws[callee] || []) {
                if (!c.throws[key].includes(e)) {
                  c.throws[key].push(e);
                  changed = true;
                }
              }
            }
          }
        }
        for (const key of Object.keys(c.throws)) if (!c.throws[key].length) delete c.throws[key];
        out.push(c);
      } else if (ts.isInterfaceDeclaration(st)) {
        const c = { ...base, name: st.name.text, kind: 'interface', line: line(st), typeParameters: typeParamsOf(sf, st.typeParameters), extends: [], implements: [], attributes: [], constructors: [], methods: [], literals: [] };
        for (const h of st.heritageClauses || []) c.extends.push(...h.types.map((t) => typeText(t.getText(sf))));
        for (const m of st.members) {
          if (ts.isPropertySignature(m)) {
            const fn = m.type && ts.isFunctionTypeNode(m.type);
            if (fn) c.methods.push({ name: m.name.getText(sf), parameters: paramsOf(ts, sf, m.type.parameters), returns: typeText(m.type.type.getText(sf)), visibility: 'public', static: false, abstract: true, line: line(m), property: true });
            else c.attributes.push({ name: m.name.getText(sf), type: m.type ? typeText(m.type.getText(sf)) : 'unknown', visibility: 'public', static: false, readonly: has(ts, m, ts.ModifierFlags.Readonly), optional: !!m.questionToken, line: line(m) });
          } else if (ts.isMethodSignature(m)) {
            c.methods.push({ name: m.name.getText(sf), parameters: paramsOf(ts, sf, m.parameters), returns: m.type ? typeText(m.type.getText(sf)) : 'unknown', visibility: 'public', static: false, abstract: true, typeParameters: typeParamsOf(sf, m.typeParameters), line: line(m) });
          }
        }
        out.push(c);
      } else if (ts.isEnumDeclaration(st)) {
        out.push({ ...base, name: st.name.text, kind: 'enum', line: line(st), typeParameters: [], extends: [], implements: [], attributes: [], constructors: [], methods: [], literals: st.members.map((m) => m.name.getText(sf)) });
      } else if (ts.isTypeAliasDeclaration(st)) {
        out.push({ ...base, name: st.name.text, kind: 'type', line: line(st), typeParameters: typeParamsOf(sf, st.typeParameters), definition: typeText(st.type.getText(sf)), extends: [], implements: [], attributes: [], constructors: [], methods: [], literals: [] });
      }
    }
  }
  return out;
}
