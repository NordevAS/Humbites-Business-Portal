import test from 'node:test';
import assert from 'node:assert/strict';
import {
  dayTimeline,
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
      customerAvatarUrl: '/bo.png',
      event: { guestCount: 12 },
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
  const [item] = dayTimeline(result, '2026-01-01').items;
  assert.equal(item.customerAvatarUrl, '/bo.png');
  assert.equal(item.guestCount, 12);
  assert.equal(item.name, 'Bo');
  assert.match(result[0].time, /11:00–12:00/);
});

test('12–14 bookings on consecutive dates belong to separate day views', () => {
  const rows = ['21', '22'].map((day) =>
    calendarEntry({
      ...booking,
      id: day,
      startsAt: '2026-12-' + day + 'T11:00:00Z',
      endsAt: '2026-12-' + day + 'T13:00:00Z',
    }),
  );
  assert.deepEqual(dayTimeline(rows, '2026-12-08').items, []);
  for (const day of ['21', '22']) {
    const { items, ticks } = dayTimeline(rows, '2026-12-' + day);
    assert.deepEqual(
      items.map((row) => row.id),
      [day],
    );
    assert.deepEqual(ticks, ['11:00', '12:00', '13:00', '14:00', '15:00']);
    assert.equal(items[0].left, 25);
    assert.equal(items[0].width, 50);
    assert.equal(items[0].interval, '12:00–14:00');
  }
});
test('overnight bookings are clipped to each Oslo day', () => {
  const rows = [
    calendarEntry(booking),
    calendarEntry({ ...booking, endsAt: '2026-06-30T22:30:00Z' }),
  ];
  assert.deepEqual(
    dayTimeline(rows, '2026-06-30').items.map((row) => row.interval),
    ['23:00–24:00', '23:00–24:00'],
  );
  assert.deepEqual(
    dayTimeline(rows, '2026-07-01').items.map((row) => row.interval),
    ['00:00–00:30'],
  );
});
