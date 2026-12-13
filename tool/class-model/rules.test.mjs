import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { umlViolations, classify } from './rules.mjs';

const cls = (over = {}) => ({
  name: 'Price', kind: 'class', stereotypes: [], layer: 'domain', port: null, package: 'shop', folder: 'domain', scope: 'shop', typeParameters: [],
  attributes: [{ name: 'cents', type: 'number', visibility: 'private', static: false }],
  operations: [{ name: 'plus', parameters: [{ name: 'other', type: 'Price' }], returns: 'Price', visibility: 'public', static: false, abstract: false, kind: 'query' }],
  literals: [], relations: [], patterns: [], traces: [], summary: 'A price.', ...over,
});
const other = cls({ name: 'Basket', relations: [{ type: 'association', target: 'Price', role: 'price', multiplicity: '1' }], attributes: [{ name: 'price', type: 'Price', visibility: 'private', static: false }] });
const rules = (...classes) => umlViolations({ classes }).map((v) => v.rule);

test('should_find_no_violation_when_the_model_follows_the_rules', () => {
  const found = rules(cls(), other);

  assert.deepEqual(found, []);
});

test('should_reject_a_public_attribute_when_a_class_shows_one', () => {
  const found = rules(cls({ attributes: [{ name: 'cents', type: 'number', visibility: 'public', static: false }] }), other);

  assert.ok(found.includes('public-attribute'));
});

test('should_reject_readonly_and_optional_marks_when_an_attribute_uses_them', () => {
  const found = rules(cls({ attributes: [{ name: 'cents', type: 'number [0..1]', visibility: 'private', static: false }] }), other);

  assert.ok(found.includes('attribute-notation'));
});

test('should_reject_a_dependency_when_the_model_draws_one', () => {
  const found = rules(cls({ relations: [{ type: 'dependency', target: 'Basket' }] }), other);

  assert.ok(found.includes('dependency'));
});

test('should_reject_an_operation_without_return_type_when_it_is_not_a_constructor', () => {
  const found = rules(cls({ operations: [{ name: 'plus', parameters: [], returns: null, visibility: 'public', kind: 'query' }] }), other);

  assert.ok(found.includes('missing-return-type'));
});

test('should_reject_an_empty_class_when_it_has_no_members', () => {
  const found = rules(cls({ attributes: [], operations: [] }), other);

  assert.ok(found.includes('empty-class'));
});

test('should_reject_an_interface_with_attributes_when_it_declares_one', () => {
  const found = rules(cls({ kind: 'interface' }), other, cls({ name: 'Impl', relations: [{ type: 'realization', target: 'Price' }] }));

  assert.ok(found.includes('interface-attribute'));
});

test('should_reject_an_outward_relation_when_an_inner_layer_points_outward', () => {
  const found = rules(cls({ relations: [{ type: 'association', target: 'Basket', role: 'b' }] }), { ...other, layer: 'adapters' });

  assert.ok(found.includes('outward-dependency'));
});

test('should_reject_an_unused_type_parameter_when_no_member_uses_it', () => {
  const found = rules(cls({ typeParameters: [{ name: 'TUnused', bound: null }] }), other);

  assert.ok(found.includes('unused-type-parameter'));
});

test('should_reject_a_class_without_relations_when_nothing_points_to_it', () => {
  const found = rules(cls({ name: 'Lonely' }));

  assert.ok(found.includes('no-relations'));
});

test('should_reject_a_line_to_an_error_when_the_model_draws_an_association_to_it', () => {
  const error = cls({ name: 'PriceError', stereotypes: ['Error'] });

  const found = rules(cls({ relations: [{ type: 'association', target: 'PriceError', role: 'e' }] }), error, other);

  assert.ok(found.includes('line-to-error'));
});

test('should_turn_a_violation_into_a_warning_when_known_contradictions_explain_it', () => {
  const model = { classes: [cls({ attributes: [{ name: 'cents', type: 'number', visibility: 'public', static: false }] }), other], knownContradictions: [{ class: 'Price', rule: 'public-attribute', member: 'cents', reason: 'The code has it.' }] };

  const { errors, warnings } = classify(model, umlViolations(model));

  assert.equal(errors.length, 0);
  assert.equal(warnings.length, 1);
});

test('should_break_no_rule_except_the_known_contradictions_when_the_repository_model_is_checked', () => {
  const model = JSON.parse(fs.readFileSync(new URL('../../docs/diagrams/class-model.json', import.meta.url), 'utf8'));

  const { errors } = classify(model, umlViolations(model));

  assert.deepEqual(errors, []);
});

test('should_keep_a_new_violation_an_error_when_the_known_contradiction_names_another_member', () => {
  const model = { classes: [cls({ attributes: [{ name: 'cents', type: 'number', visibility: 'public', static: false }, { name: 'tax', type: 'number', visibility: 'public', static: false }] }), other], knownContradictions: [{ class: 'Price', rule: 'public-attribute', member: 'cents', reason: 'The code has it.' }] };

  const { errors, warnings } = classify(model, umlViolations(model));

  assert.deepEqual(errors.map((e) => [e.rule, e.member]), [['public-attribute', 'tax']]);
  assert.equal(warnings.length, 1);
});

test('should_fail_on_a_known_contradiction_when_it_no_longer_happens', () => {
  const model = { classes: [cls(), other], knownContradictions: [{ class: 'Price', rule: 'public-attribute', member: 'cents', reason: 'Fixed since.' }] };

  const { errors } = classify(model, umlViolations(model));

  assert.deepEqual(errors.map((e) => e.rule), ['stale-contradiction']);
});

test('should_reject_typescript_syntax_when_a_drawn_type_keeps_readonly_or_an_optional_union', () => {
  const found = rules(
    cls({ attributes: [{ name: 'cents', type: 'readonly number[]', visibility: 'private', static: false }], operations: [{ name: 'next', parameters: [], returns: 'Price | null', visibility: 'public', kind: 'query' }] }),
    other,
  );

  assert.equal(found.filter((r) => r === 'typescript-syntax').length, 2);
});

const template = cls({ name: 'Box', kind: 'interface', typeParameters: [{ name: 'T' }], attributes: [], operations: [{ name: 'get', parameters: [], returns: 'T', visibility: 'public', kind: 'query' }] });

test('should_require_a_bind_when_a_realization_binds_concrete_arguments', () => {
  const found = rules(cls({ relations: [{ type: 'realization', target: 'Box', bindings: [{ parameter: 'T', argument: 'number' }] }] }), other, template);

  assert.ok(found.includes('bind-as-realization'));
});

test('should_require_a_bind_when_a_member_uses_a_generic_with_concrete_arguments', () => {
  const user = cls({ operations: [{ name: 'boxed', parameters: [], returns: 'Promise<Box<Price>>', visibility: 'public', kind: 'query' }] });

  const without = rules(user, other, template);
  const withBind = rules({ ...user, relations: [{ type: 'bind', target: 'Box', bindings: [{ parameter: 'T', argument: 'Price' }] }] }, other, template);

  assert.ok(without.includes('generic-without-bind'));
  assert.ok(!withBind.includes('generic-without-bind'));
});
