import test from 'node:test';
import assert from 'node:assert/strict';
import {
  bookingStatistics,
  loadStatistics,
  periods,
} from '../features/owner/booking-statistics';

test('counts inclusive Oslo days across the daylight saving transition', () => {
  const dates = [
    '2026-03-29T22:00Z',
    '2026-03-29T21:59Z',
    '2026-03-24T12:00Z',
    '2026-03-23T12:00Z',
    '2026-03-01T12:00Z',
    '2026-02-28T12:00Z',
    '2025-03-31T12:00Z',
    '2025-03-30T12:00Z',
  ];
  const entries = dates.map((createdAt) => ({
    ...sample,
    createdAt,
    endsAt: createdAt,
  }));
  const results = periods.map(({ days }) =>
    bookingStatistics(entries, days, new Date('2026-03-30T10:00Z')),
  );
  assert.deepEqual(
    results.map((r) => r.counts.ACCEPTED),
    [1, 3, 5, 7, 8],
  );
  assert.deepEqual(
    results.map((r) => r.completed),
    [1, 3, 5, 7, 8],
  );
});

const dish = { itemId: '1', name: 'Taco' };
const sample = {
  status: 'ACCEPTED' as const,
  createdAt: '2026-01-01T00:00Z',
  startsAt: '2026-03-30T08:00Z',
  endsAt: '2026-03-30T09:00Z',
  payouts: [{ paidAt: '2026-03-30T09:30Z', amountMinor: 15000 }],
  guests: 4,
  dishes: [dish, dish],
};

test('separates creation and completion and excludes cancellations and future jobs', () => {
  const stats = bookingStatistics(
    [
      sample,
      { ...sample, status: 'CANCELLED', createdAt: sample.endsAt },
      { ...sample, endsAt: '2026-03-30T11:00Z' },
    ],
    1,
    new Date('2026-03-30T10:00Z'),
  );
  assert.equal(stats.counts.CANCELLED, 1);
  assert.equal(stats.counts.ACCEPTED, 0);
  assert.equal(stats.completed, 1);
  assert.equal(stats.guests, 4);
  assert.equal(stats.paidMinor, 15000);
  assert.equal(
    stats.trend.reduce((sum, p) => sum + p.value, 0),
    150,
  );
  assert.deepEqual(stats.dishes, [{ name: 'Taco', count: 1 }]);
});

test('groups by settlement time and excludes future payments', () => {
  const result = bookingStatistics(
    [
      {
        ...sample,
        endsAt: '2026-02-20T10:00Z',
        payouts: [
          ...sample.payouts,
          { paidAt: '2026-03-30T11:00Z', amountMinor: 5000 },
          { paidAt: '2026-03-29T21:59Z', amountMinor: 1000 },
        ],
      },
    ],
    1,
    new Date('2026-03-30T10:00Z'),
  );
  assert.equal(result.completed, 0);
  assert.equal(result.paidMinor, 15000);
  assert.equal(result.trend.find((p) => p.label === '11:00')?.value, 150);
});

test('missing settlement data differs from confirmed zero payouts', () => {
  const now = new Date('2026-04-01T00:00Z');
  const partial = bookingStatistics(
    [sample, { ...sample, payouts: undefined }],
    30,
    now,
  );
  assert.equal(partial.paidMinor, 15000);
  assert.equal(partial.partialHistory, true);
  const missing = bookingStatistics(
    [{ ...sample, payouts: undefined }],
    30,
    now,
  );
  assert.equal(missing.paidMinor, null);
  assert.deepEqual(missing.trend, []);
  assert.equal(
    bookingStatistics([{ ...sample, payouts: [] }], 30, now).paidMinor,
    0,
  );
});

test('loads all statuses once across pages without demo payouts or base fees', async (t) => {
  const row = {
    ...sample,
    id: 'a',
    event: { guestCount: 4 },
    quote: {
      totalMinor: 15000,
      lines: [dish, { itemId: 'menu-base', name: 'Grunnpris' }],
    },
  };
  const pages = [
    [row, { ...row, id: 'b', status: 'CANCELLED' }],
    [row, { ...row, id: 'c', quote: { ...row.quote, isDemo: true } }],
  ];
  t.mock.method(globalThis, 'fetch', async (url: string) => {
    const params = new URL(url, 'https://example.org').searchParams;
    return Response.json({
      data: pages[Number(params.get('page')) - 1],
      pagination: { totalPages: 2 },
    });
  });
  const rows = await loadStatistics('owner/test', new AbortController().signal);
  assert.deepEqual(
    rows.map((r) => r.status),
    ['ACCEPTED', 'CANCELLED', 'ACCEPTED'],
  );
  assert.deepEqual(rows[0].dishes, [dish]);
  assert.deepEqual(rows[0].payouts, sample.payouts);
  assert.equal(rows[2].payouts, undefined);
});

test('all time includes older requests for future jobs without counting them as completed or paid', () => {
  const future = { ...sample, payouts: undefined };
  const stats = bookingStatistics(
    [future, future, { ...future, status: 'DECLINED' }],
    0,
    new Date('2026-03-01'),
  );
  assert.equal(stats.counts.ACCEPTED, 2);
  assert.equal(stats.upcoming, 2);
  assert.equal(stats.completed, 0);
  assert.equal(stats.paidMinor, null);
});
