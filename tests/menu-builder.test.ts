import test from 'node:test';
import assert from 'node:assert/strict';
import {
  amount,
  rule,
  preview,
  validate,
  type Group,
} from '../features/owner/menu-builder';

const group: Group = {
  name: 'Tilbehør',
  description: '',
  type: 'multiple',
  min: 1,
  max: 2,
  options: [
    { name: 'Salat', priceMinor: 0 },
    { name: 'Brød', priceMinor: 3500 },
  ],
};
test('preview separates the base, per-person extras and unit quantities', () => {
  const plan = {
    basePriceMinor: amount('249,00'),
    groups: [
      group,
      { ...group, type: 'quantity' as const, max: null },
      { ...group, type: 'automatic' as const, min: 2 },
    ],
  };
  const result = preview(plan, 10, [
    [1, 1],
    [0, 3],
  ]);
  assert.equal(result.total, 329500);
  assert.deepEqual(result.rows[2].counts, [1, 1]);
  assert.ok(result.rows.every((r) => r.valid));
});
test('optional single choice and required multiple choice enforce limits', () => {
  const plan = {
    basePriceMinor: 0,
    groups: [{ ...group, type: 'single' as const, min: 0, max: 1 }, group],
  };
  assert.deepEqual(
    preview(plan, 1, []).rows.map((r) => r.valid),
    [true, false],
  );
  assert.deepEqual(
    preview(plan, 1, [
      [1, 1],
      [0, 1],
    ]).rows.map((r) => r.valid),
    [false, true],
  );
  assert.equal(rule(group), 'Velg 1–2');
});
test('rejects impossible limits, empty options and ambiguous names', () => {
  assert.throws(() => validate({ ...group, options: [] }));
  assert.throws(() => validate({ ...group, min: 3, max: null }));
  assert.throws(() => validate({ ...group, max: 3 }));
  assert.throws(() =>
    validate({ ...group, options: [group.options[0], group.options[0]] }),
  );
  assert.doesNotThrow(() =>
    validate({ ...group, type: 'quantity', min: 10, max: null }),
  );
});
