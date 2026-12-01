import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sci, num, term, superscript } from '../js/format.js';

test('scientific notation never shows e-notation', () => {
  assert.equal(sci(6.4e-23, 2), '6.4 × 10⁻²³');
  assert.equal(sci(6.022e23, 4), '6.022 × 10²³');
  assert.equal(sci(9.996e-5, 3), '1 × 10⁻⁴');
  assert.equal(sci(-2e-3, 2), '−2 × 10⁻³');
  assert.equal(sci(5, 2), '5');
  assert.equal(superscript(-12), '⁻¹²');
});

test('everyday numbers stay plain; tiny and huge ones go scientific', () => {
  assert.equal(num(12.5), '12.5');
  assert.equal(num(0.25), '0.25');
  assert.equal(num(-3), '−3');
  assert.equal(num(0.000012, 2), '1.2 × 10⁻⁵');
  assert.equal(num(2.5e7, 2), '2.5 × 10⁷');
  for (const x of [1e-9, 3.3e-7, 7.7e12, 123456789]) assert.ok(!/e[+-]?\d/.test(num(x)), num(x));
});

test('negative terms are bracketed', () => {
  assert.equal(term(-2), '(−2)');
  assert.equal(term(3), '3');
});
