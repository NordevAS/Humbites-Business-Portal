import test from 'node:test';
import assert from 'node:assert/strict';
import {
  agendaPeriod,
  bookingTimeline,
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
      contact: { name: 'Bo Hansen', companyName: 'Bo' },
      threadId: 42,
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
  assert.equal(result[0].booking.threadId, 42);
  assert.equal(result[0].booking.contact.name, 'Bo Hansen');
  assert.equal(result[1].booking.threadId, undefined);
  const [item] = singleDay(result, '2026-01-01').items;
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
  assert.deepEqual(singleDay(rows, '2026-12-08').items, []);
  for (const day of ['21', '22']) {
    const { items, ticks } = singleDay(rows, '2026-12-' + day);
    assert.deepEqual(
      items.map((row) => row.id),
      [day],
    );
    assert.equal(ticks[12], '12:00');
    assert.equal(items[0].start, 720);
    assert.equal(items[0].right, 840);
    assert.equal(items[0].interval, '12:00–14:00');
  }
});
test('overnight bookings are clipped to each Oslo day', () => {
  const rows = [
    calendarEntry(booking),
    calendarEntry({ ...booking, endsAt: '2026-06-30T22:30:00Z' }),
  ];
  assert.deepEqual(
    singleDay(rows, '2026-06-30').items.map((row) => row.interval),
    ['23:00–24:00', '23:00–24:00'],
  );
  assert.deepEqual(
    singleDay(rows, '2026-07-01').items.map((row) => row.interval),
    ['00:00–00:30'],
  );
});

function singleDay(rows: ReturnType<typeof calendarEntry>[], date: string) {
  const { days, ticks } = bookingTimeline(rows, date, 1);
  return { items: days[0].items, ticks };
}

test('overlaps share day width and later bookings regain full width', () => {
  const rows = ['09', '10', '11', '14'].map((hour, i) =>
    calendarEntry({
      ...booking,
      id: String(i),
      startsAt: '2026-12-21T' + hour + ':00:00Z',
      endsAt: '2026-12-21T' + (i === 3 ? 15 : 11 + i) + ':00:00Z',
    }),
  );
  const { days, ticks } = bookingTimeline(rows, '2026-12-21');
  assert.equal(days.length, 7);
  assert.deepEqual(
    days[0].items.map((r) => r.lane),
    [0, 1, 0, 0],
  );
  assert.deepEqual(
    days[0].items.map((r) => r.columns),
    [2, 2, 2, 1],
  );
  assert.equal(days[1].items.length, 0);
  assert.equal(ticks[0], '00:00');
  assert.equal(ticks.at(-1), '23:00');
});

test('week navigation includes Monday through Sunday across New Year', () => {
  const period = agendaPeriod('2027-01-03', 'week');
  assert.equal(period.first, '2026-12-28');
  assert.equal(agendaPeriod(period.next, 'week').first, '2027-01-04');
  assert.equal(agendaPeriod(period.previous, 'week').first, '2026-12-21');
});
test('calendar month navigation handles leap days, short months and year boundaries', () => {
  const jan = agendaPeriod('2028-01-31', 'month');
  assert.equal(jan.previous, '2027-12-01');
  const feb = agendaPeriod(jan.next, 'month');
  assert.equal(feb.count, 29);
  assert.equal(feb.next, '2028-03-01');
  const { days, ticks } = bookingTimeline([], feb.first, feb.count);
  assert.equal(days.at(-1)?.date, '2028-02-29');
  assert.equal(ticks.length, 24);
  assert.equal(agendaPeriod('2027-02-01', 'month').count, 28);
  assert.equal(agendaPeriod('2026-12-31', 'month').next, '2027-01-01');
});

test('vertical focus uses the earliest local time across the selected period', () => {
  const rows = ['21T12:00', '26T06:30', '30T03:00'].map((value, i) => {
    const startsAt = '2026-12-' + value + ':00Z';
    return calendarEntry({
      ...booking,
      id: String(i),
      startsAt,
      endsAt: new Date(Date.parse(startsAt) + 3600000).toISOString(),
    });
  });
  assert.equal(bookingTimeline(rows, '2026-12-21').focusMinute, 7 * 60 + 15);
  assert.equal(
    bookingTimeline(rows, '2026-12-01', 31).focusMinute,
    3 * 60 + 45,
  );
  assert.equal(bookingTimeline(rows, '2027-01-01').focusMinute, 7 * 60);
  const overnight = calendarEntry({
    ...booking,
    endsAt: '2026-06-30T22:30:00Z',
  });
  assert.equal(bookingTimeline([overnight], '2026-06-29').focusMinute, 0);
});

test('customer HEX takes priority over name, email and booking ID', () => {
  const customerColor = '#03AC8E';
  assert.equal(
    calendarEntry({ ...booking, customerColor }).color,
    customerColor,
  );
  assert.equal(
    calendarEntry({
      ...booking,
      id: 'other',
      name: 'Other',
      email: 'changed@example.org',
      customerColor,
    }).color,
    customerColor,
  );
  assert.match(
    calendarEntry({ ...booking, customerColor: 'invalid' }).color,
    /^#[0-9a-f]{6}$/i,
  );
});
