import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calendarEntry,
  loadCalendarBookings,
} from '../features/owner/calendar-bookings';

const booking = {
  id: 'a',
  name: 'Ada',
  status: 'PENDING' as const,
  startsAt: '2026-06-30T21:00:00Z',
  endsAt: '2026-06-30T22:00:00Z',
};

test('midnight in Oslo ends the booking without marking tomorrow', () => {
  const row = calendarEntry(booking);
  assert.equal(row.firstDate, '2026-06-30');
  assert.equal(row.lastDate, '2026-06-30');
  assert.match(row.time, /23:00–.*00:00/);
  assert.equal(
    calendarEntry({ ...booking, endsAt: '2026-06-30T22:30:00Z' }).lastDate,
    '2026-07-01',
  );
});

test('calendar combines pages and sorts all statuses by service time', async (t) => {
  const rows = [
    { ...booking, contact: { name: 'Ada' } },
    {
      ...booking,
      id: 'b',
      status: 'CANCELLED',
      contact: { name: 'Bo' },
      startsAt: '2026-01-01T10:00:00Z',
      endsAt: '2026-01-01T11:00:00Z',
    },
  ];
  t.mock.method(globalThis, 'fetch', async (url: string) =>
    Response.json({
      data: [
        rows[
          Number(new URL(url, 'https://example.org').searchParams.get('page')) -
            1
        ],
      ],
      pagination: { totalPages: 2 },
    }),
  );
  const result = await loadCalendarBookings(
    'bookings',
    new AbortController().signal,
  );
  assert.deepEqual(
    result.map((row) => row.name),
    ['Bo', 'Ada'],
  );
  assert.match(result[0].time, /11:00–12:00/);
});
