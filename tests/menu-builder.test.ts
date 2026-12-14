import test from 'node:test';
import assert from 'node:assert/strict';
import {
  amount,
  cleanTexts,
  includedFirst,
  optionMoves,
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

test('the booking minimum covers the first 40 guests at 125 kr each', () => {
  const plan = {
    basePriceMinor: amount('125'),
    minimumTotalMinor: amount('5.000'),
    groups: [],
  };
  assert.equal(plan.minimumTotalMinor, 500000);
  for (const guests of [5, 10, 20, 40, 41]) {
    const result = preview(plan, guests, []);
    assert.equal(result.included, 40);
    assert.equal(result.total, guests === 41 ? 512500 : 500000);
  }
  assert.equal(preview(plan, 1, [], 50000).included, 36);
  assert.equal(preview({ ...plan, basePriceMinor: 0 }, 10, []).total, 500000);
});

test('transport counts towards the minimum before extras', () => {
  const plan = {
    basePriceMinor: 12500,
    minimumTotalMinor: 500000,
    groups: [group],
  };
  const result = preview(plan, 30, [[0, 1]], 50000);
  assert.equal(result.included, 36);
  assert.equal(result.total, 605000);
  assert.equal(preview(plan, 10, [[0, 1]], 50000).total, 535000);
});

test('disabled seasonal groups do not affect prices or the position of active choices', () => {
  const seasonal: Group = {
    ...group,
    name: 'Jul',
    enabled: false,
    type: 'automatic',
    min: 2,
  };
  const plan = { basePriceMinor: 12500, groups: [seasonal, group] };
  const result = preview(plan, 10, [[0, 1]]);
  assert.equal(result.total, 160000);
  assert.deepEqual(
    result.rows.map((row) => row.group.name),
    ['Tilbehør'],
  );
  assert.equal(result.rows[0].valid, true);
  assert.equal(preview(plan, 10, []).total, 125000);
  seasonal.enabled = true;
  assert.equal(preview(plan, 10, []).total, 160000);
});

test('empty translations revert to the original and names stay distinct in each language', () => {
  assert.equal(cleanTexts({ en: '  ', nb: '' }), undefined);
  assert.deepEqual(cleanTexts({ en: '  Salad ', nb: '' }), { en: 'Salad' });
  assert.throws(() =>
    validate({
      ...group,
      options: [
        { ...group.options[0], names: { en: 'Brød' } },
        group.options[1],
      ],
    }),
  );
});

test('saving puts included options first, preserving manual order and translations', () => {
  const options = [
    { name: 'B', priceMinor: 3500, names: { en: 'Side B' } },
    { name: 'D', priceMinor: 0 },
    { name: 'A', priceMinor: 1000 },
    { name: 'C', priceMinor: 0 },
  ];
  const saved = includedFirst({ ...group, options });
  assert.deepEqual(saved.options, [
    options[1],
    options[3],
    options[0],
    options[2],
  ]);
  assert.deepEqual(includedFirst(saved), saved);
  assert.equal(options[0].name, 'B');
});
test('arrows skip other price tiers and incomplete prices', () => {
  const moves = optionMoves(
    ['0', '12,50', '', '0,00', '5'].map((price) => ({ price })),
  );
  assert.deepEqual(moves, [
    { up: -1, down: 3 },
    { up: -1, down: 4 },
    { up: -1, down: -1 },
    { up: 0, down: -1 },
    { up: 1, down: -1 },
  ]);
});

test('package and attendance examples use the configured prices', () => {
  const plan = { basePriceMinor: 15000, groups: [] };
  assert.equal(
    preview({ ...plan, pricing: { model: 'attendance', fee: 300000 } }, 40, [])
      .total,
    900000,
  );
  const pricing = {
    model: 'package' as const,
    fee: 600000,
    capacity: 40,
    extra: 15000,
  };
  assert.equal(preview({ ...plan, pricing }, 20, []).total, 600000);
  assert.equal(preview({ ...plan, pricing }, 41, []).total, 615000);
});
