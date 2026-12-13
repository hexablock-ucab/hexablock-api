import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { readCode } from './code-model.mjs';
import { compare } from './check-code.mjs';

/** A tiny repository: src/modules/shop/{domain,application}/ with the given files. */
function repo(files) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'class-model-'));
  for (const [rel, text] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(root, rel)), { recursive: true });
    fs.writeFileSync(path.join(root, rel), text);
  }
  return root;
}

const CODE = {
  'src/modules/shop/domain/price.ts': `export class Price {
  private constructor(private readonly cents: number) {}
  public static of(cents: number): Price { return new Price(cents); }
  public plus(other: Price): Price { return new Price(this.cents + other.cents); }
}
`,
  'src/modules/shop/application/ports/price-repository.ts': `import { Price } from '../../domain/price';
export interface PriceRepository { load(): Promise<Price>; }
export interface PriceInput { readonly cents: number; }
`,
};

function model() {
  return {
    classes: [
      {
        name: 'Price', kind: 'class', stereotypes: ['Value Object'], layer: 'domain', port: null, package: 'shop', folder: 'domain', scope: 'shop', typeParameters: [],
        attributes: [{ name: 'cents', type: 'number', visibility: 'private', static: false }],
        operations: [
          { name: 'Price', parameters: [{ name: 'cents', type: 'number' }], returns: null, visibility: 'private', static: false, abstract: false, kind: 'constructor' },
          { name: 'of', parameters: [{ name: 'cents', type: 'number' }], returns: 'Price', visibility: 'public', static: true, abstract: false, kind: 'query' },
          { name: 'plus', parameters: [{ name: 'other', type: 'Price' }], returns: 'Price', visibility: 'public', static: false, abstract: false, kind: 'query' },
        ],
        literals: [], relations: [], patterns: [], traces: [], summary: 'A price.',
      },
      {
        name: 'PriceRepository', kind: 'interface', stereotypes: [], layer: 'application', port: 'output', package: 'shop', folder: 'application/ports', scope: 'shop', typeParameters: [],
        attributes: [], operations: [{ name: 'load', parameters: [], returns: 'Promise<Price>', visibility: 'public', static: false, abstract: false, kind: 'query' }],
        literals: [], relations: [], patterns: [], traces: [], summary: 'Loads prices.',
      },
    ],
    records: [{ name: 'PriceInput', package: 'shop', layer: 'application', folder: 'application/ports', fields: '{ cents: number }' }],
    exclusions: [],
  };
}

const run = (m, files = CODE) => compare(m, readCode(repo(files)));

test('should_report_no_difference_when_the_model_matches_the_code', () => {
  const differences = run(model());

  assert.deepEqual(differences, []);
});

test('should_report_a_missing_class_when_the_model_has_one_the_code_lacks', () => {
  const m = model();
  m.classes.push({ ...m.classes[1], name: 'Basket' });

  const differences = run(m);

  assert.ok(differences.some((d) => d.startsWith('model Basket: missing in the code')));
});

test('should_report_an_unmodelled_class_with_its_file_and_line_when_the_code_has_one_more', () => {
  const files = { ...CODE, 'src/modules/shop/domain/tax.ts': 'export class Tax {\n  public rate(): number { return 1; }\n}\n' };

  const differences = run(model(), files);

  assert.ok(differences.some((d) => d.startsWith('src/modules/shop/domain/tax.ts:1 Tax: class in the code, not in the model')));
});

test('should_report_the_attribute_type_when_the_model_and_the_code_disagree', () => {
  const m = model();
  m.classes[0].attributes[0].type = 'bigint';

  const differences = run(m);

  assert.ok(differences.some((d) => d.includes('Price.cents: type bigint in the model, number in the code')));
});

test('should_report_the_visibility_when_an_attribute_is_public_in_the_code', () => {
  const files = { ...CODE, 'src/modules/shop/domain/price.ts': CODE['src/modules/shop/domain/price.ts'].replace('private readonly cents', 'public readonly cents') };

  const differences = run(model(), files);

  assert.ok(differences.some((d) => d.includes('Price.cents: visibility private in the model, public in the code')));
});

test('should_report_the_return_type_when_an_operation_returns_another_type', () => {
  const m = model();
  m.classes[0].operations[2].returns = 'number';

  const differences = run(m);

  assert.ok(differences.some((d) => d.includes('Price.plus: returns number in the model, Price in the code')));
});

test('should_report_the_parameters_when_a_constructor_differs', () => {
  const m = model();
  m.classes[0].operations[0].parameters = [];

  const differences = run(m);

  assert.ok(differences.some((d) => d.includes('Price constructor: () in the model, (cents: number) in the code')));
});

test('should_report_a_realization_when_the_code_does_not_implement_the_port', () => {
  const m = model();
  m.classes[0].relations.push({ type: 'realization', target: 'PriceRepository', targetType: 'PriceRepository' });

  const differences = run(m);

  assert.ok(differences.some((d) => d.includes('realizes PriceRepository in the model, nothing in the code')));
});

test('should_report_an_unbacked_association_when_no_field_holds_the_target', () => {
  const m = model();
  m.classes[1].relations.push({ type: 'association', target: 'Price', role: 'current', multiplicity: '1' });

  const differences = run(m);

  assert.ok(differences.some((d) => d.includes('association current → Price has no field current')));
});

test('should_report_a_data_interface_when_it_is_not_among_the_records', () => {
  const m = model();
  m.records = [];

  const differences = run(m);

  assert.ok(differences.some((d) => d.includes('PriceInput: data interface in the code, not in the records of the model')));
});

test('should_accept_an_excluded_class_when_the_exclusion_gives_its_reason', () => {
  const files = { ...CODE, 'src/modules/shop/frameworks/shop.module.ts': 'export class ShopModule {}\n' };
  const m = model();
  m.exclusions = [{ name: 'ShopModule', reason: 'Nest module: wiring.' }];

  const differences = run(m, files);

  assert.deepEqual(differences, []);
});

const BOUND = {
  ...CODE,
  'src/modules/shop/application/ports/box.ts': `import { Price } from '../../domain/price';
export interface Box<T> { get(): T; }
export interface IPriceBox extends Box<Price> { get(): Price; }
`,
};
function boundModel() {
  const m = model();
  const port = { ...m.classes[1], relations: [], operations: [{ name: 'get', parameters: [], returns: 'T', visibility: 'public', static: false, abstract: false, kind: 'query' }] };
  m.classes.push({ ...port, name: 'Box', port: null, typeParameters: [{ name: 'T', bound: null }], summary: 'A box.' });
  m.classes.push({ ...port, name: 'IPriceBox', port: 'input', operations: [{ ...port.operations[0], returns: 'Price' }], relations: [{ type: 'bind', target: 'Box', targetType: 'Box<Price>', bindings: [{ parameter: 'T', argument: 'Price' }] }], summary: 'A port.' });
  return m;
}

test('should_accept_a_bind_as_the_heritage_clause_when_an_interface_extends_a_bound_template', () => {
  const differences = run(boundModel(), BOUND);

  assert.deepEqual(differences, []);
});

test('should_report_a_bind_when_neither_heritage_nor_a_member_uses_those_arguments', () => {
  const m = boundModel();
  m.classes[1].relations.push({ type: 'bind', target: 'Box', targetType: 'Box<number>', bindings: [{ parameter: 'T', argument: 'number' }] });

  const differences = run(m, BOUND);

  assert.ok(differences.some((d) => d.includes('«bind» to Box <number> is neither a heritage clause nor the type of a member')));
});

test('should_compare_types_through_the_uml_text_when_the_code_writes_readonly_and_null', () => {
  const files = { ...CODE, 'src/modules/shop/application/ports/price-repository.ts': CODE['src/modules/shop/application/ports/price-repository.ts'].replace('load(): Promise<Price>;', 'load(): Promise<Price | null>;') };

  const differences = run(model(), files);

  assert.deepEqual(differences, []);
});

test('should_name_a_destructured_parameter_after_its_type_when_reading_the_code', () => {
  const code = readCode(
    repo({
      'src/modules/board/domain/board.ts': `export type BoardCoordinate = readonly [number, number];
export class Board {
  public has([q, r]: BoardCoordinate): boolean { return q === r; }
}
`,
    }),
  );
  const has = code.find((c) => c.name === 'Board').methods.find((m) => m.name === 'has');
  assert.deepEqual(has.parameters.map((p) => p.name), ['boardCoordinate']);
});

test('should_report_a_private_static_constant_when_the_model_lacks_it', () => {
  const files = { ...CODE, 'src/modules/shop/domain/price.ts': CODE['src/modules/shop/domain/price.ts'].replace('export class Price {', 'export class Price {\n  private static readonly MIN_CENTS = 0;') };

  const differences = run(model(), files);

  assert.ok(differences.some((d) => d.includes('Price.MIN_CENTS: attribute in the code, not in the model')));
});

test('should_read_the_base_type_of_a_constant_when_its_type_is_inferred_from_a_literal', () => {
  const files = { ...CODE, 'src/modules/shop/domain/price.ts': CODE['src/modules/shop/domain/price.ts'].replace('export class Price {', 'export class Price {\n  private static readonly MIN_CENTS = 0;') };
  const m = model();
  m.classes[0].attributes.unshift({ name: 'MIN_CENTS', type: 'number', visibility: 'private', static: true });

  const differences = run(m, files);

  assert.deepEqual(differences, []);
});
