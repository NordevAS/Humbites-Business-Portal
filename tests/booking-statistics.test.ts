import test from 'node:test';
import assert from 'node:assert/strict';
import {
  bookingStatistics,
  loadStatistics,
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
  const rows = bookingStatistics(dates, new Date('2026-03-30T10:00Z'));
  assert.deepEqual(
    rows.map((row) => row.count),
    [1, 3, 5, 7, 8],
  );
});

test('counts unique accepted bookings across pages', async (t) => {
  const row = {
    id: 'a',
    status: 'ACCEPTED',
    createdAt: new Date().toISOString(),
  };
  const pages = [
    [row, { ...row, id: 'b', status: 'CANCELLED' }],
    [row, { ...row, id: 'c' }],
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
    rows.map((row) => row.count),
    [2, 2, 2, 2, 2],
  );
});
