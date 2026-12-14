import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseInts, many, MAX_BATCH } from '../js/views/ds/common.js';

test('parseInts accepts commas, spaces and semicolons', () => {
  assert.deepEqual(parseInts('5'), [5]);
  assert.deepEqual(parseInts('5, 12, 8'), [5, 12, 8]);
  assert.deepEqual(parseInts(' 5 12   8 '), [5, 12, 8]);
  assert.deepEqual(parseInts('5,12;8'), [5, 12, 8]);
  assert.deepEqual(parseInts('0 99'), [0, 99]);
});

test('parseInts rejects empty, out-of-range, fractional and over-long input', () => {
  assert.equal(parseInts(''), null);
  assert.equal(parseInts(' , '), null);
  assert.equal(parseInts('5, x'), null);
  assert.equal(parseInts('100'), null);
  assert.equal(parseInts('-1'), null);
  assert.equal(parseInts('2.5'), null);
  assert.equal(parseInts(Array.from({ length: MAX_BATCH + 1 }, (_, i) => i).join(' ')), null);
  assert.deepEqual(parseInts('1 2 3', 0, 99, 3), [1, 2, 3]);
  assert.equal(parseInts('1 2 3 4', 0, 99, 3), null);
});

test('many tags each step with its value only when there are several', () => {
  const fn = (v) => [{ message: `a${v}` }, { message: `b${v}` }];
  assert.deepEqual(many('insert', [7], fn).map((f) => f.message), ['a7', 'b7']);
  assert.deepEqual(many('insert', [1, 2], fn).map((f) => f.message), [
    '<small>[insert 1]</small> a1', '<small>[insert 1]</small> b1',
    '<small>[insert 2]</small> a2', '<small>[insert 2]</small> b2',
  ]);
});
