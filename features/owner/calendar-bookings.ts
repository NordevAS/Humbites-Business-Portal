import { api } from '@/lib/booking/client';
import type { BookingRecord } from '@/lib/booking/types';
import { addCalendarDays, osloTime } from '@/lib/showcase/schedule';
import { clockLabel, displayDate } from './schedule-helpers';

type Entry = Pick<BookingRecord, 'id' | 'status' | 'startsAt' | 'endsAt'> & {
  name: string;
  email?: string;
  customerColor?: string;
  customerAvatarUrl?: string | null;
  guestCount?: number;
};

function bookingColor(hex: string | undefined, fallback: string) {
  if (hex && /^#[0-9a-f]{6}$/i.test(hex)) return hex;
  // Keep older API responses and offline fixtures usable during rollout.
  const hash = [...fallback.trim().toLowerCase()].reduce(
    (value, c) => Math.imul(value ^ c.charCodeAt(0), 16777619),
    2166136261,
  );
  return '#' + (hash & 0xffffff).toString(16).padStart(6, '0');
}

export function calendarTime(startsAt: number, endsAt: number, locale: string) {
  const start = osloTime(new Date(startsAt));
  const end = osloTime(new Date(endsAt));
  const shortDate = (date: string) =>
    displayDate(date, { day: 'numeric', month: 'short' }, locale);
  const label = (date: string, minute: number) =>
    shortDate(date) + ' ' + clockLabel(minute);
  return (
    label(start.date, start.minute) +
    '–' +
    (start.date === end.date
      ? clockLabel(end.minute)
      : label(end.date, end.minute))
  );
}
export function calendarEntry({
  id,
  status,
  name,
  email,
  customerColor,
  customerAvatarUrl,
  guestCount,
  startsAt,
  endsAt,
}: Entry) {
  const start = osloTime(new Date(startsAt));

  const lastDate = osloTime(new Date(Date.parse(endsAt) - 1)).date;
  const time = calendarTime(Date.parse(startsAt), Date.parse(endsAt), 'nb-NO');
  return {
    id,
    status,
    name,
    color: bookingColor(customerColor, email || name),
    customerAvatarUrl,
    guestCount,
    time,
    firstDate: start.date,
    lastDate,
    until: Date.parse(endsAt),
    timestamp: Date.parse(startsAt),
  };
}

export type CalendarEntry = ReturnType<typeof calendarEntry>;

export async function loadCalendarBookings(path: string, signal: AbortSignal) {
  const entries = new Map<string, CalendarEntry & { booking: BookingRecord }>();
  for (let page = 1; ; page++) {
    const result = await api<{
      data: BookingRecord[];
      pagination: { totalPages: number };
    }>(path + '?limit=100&page=' + page, { signal });
    for (const row of result.data)
      entries.set(row.id, {
        booking: row,
        ...calendarEntry({
          ...row,
          name: row.contact.companyName || row.contact.name,
          email: row.contact.email,
          guestCount: row.event?.guestCount,
        }),
      });
    if (page >= result.pagination.totalPages) break;
  }
  return [...entries.values()].sort((a, b) => a.timestamp - b.timestamp);
}

export type AgendaView = 'week' | 'month';

export function agendaPeriod(selected: string, view: AgendaView) {
  const date = new Date(selected + 'T12:00:00Z');
  if (view === 'week') {
    const first = addCalendarDays(selected, -((date.getUTCDay() + 6) % 7));
    return {
      first,
      count: 7,
      previous: addCalendarDays(selected, -7),
      next: addCalendarDays(selected, 7),
    };
  }
  const first = selected.slice(0, 7) + '-01';
  date.setUTCMonth(date.getUTCMonth() + 1, 0);
  const count = date.getUTCDate();
  return {
    first,
    count,
    previous: addCalendarDays(first, -1).slice(0, 7) + '-01',
    next: addCalendarDays(first, count),
  };
}

// Align local clock times across dates, even in weeks with a DST change.
export function bookingTimeline<T extends CalendarEntry>(
  rows: T[],
  first: string,
  count = 7,
) {
  const days = Array.from({ length: count }, (_, i) => {
    const date = addCalendarDays(first, i);
    const ends: number[] = [];
    const items = rows
      .filter((r) => r.firstDate <= date && r.lastDate >= date)
      .sort((a, b) => a.timestamp - b.timestamp)
      .map((row) => {
        const start =
          row.firstDate < date ? 0 : osloTime(new Date(row.timestamp)).minute;
        const end = osloTime(new Date(row.until));
        const stop = end.date > date ? 1440 : end.minute;
        // A booking may end in the repeated hour when clocks go back.
        const right =
          stop > start
            ? stop
            : Math.min(1440, start + (row.until - row.timestamp) / 60000);

        let lane = ends.findIndex((time) => time <= start);
        if (lane < 0) lane = ends.length;
        ends[lane] = right;
        return {
          ...row,
          start,
          right,
          lane,
          columns: 1,
          interval: clockLabel(start) + '–' + clockLabel(stop),
        };
      });
    // Only bookings in the same overlapping group share the column width.
    for (let i = 0; i < items.length; ) {
      let j = i + 1,
        until = items[i].right,
        columns = 1;
      while (j < items.length && items[j].start < until) {
        until = Math.max(until, items[j].right);
        columns = Math.max(columns, items[j].lane + 1);
        j++;
      }
      while (i < j) items[i++].columns = columns;
    }
    return { date, items };
  });
  const ticks = Array.from({ length: 24 }, (_, i) => clockLabel(i * 60));
  // Compare Oslo wall times, including midnight for overnight bookings.
  const earliest = days.reduce(
    (min, day) =>
      day.items.reduce((time, item) => Math.min(time, item.start), min),
    Infinity,
  );
  const focusMinute = Number.isFinite(earliest)
    ? Math.max(0, earliest - 15)
    : 7 * 60;
  return { days, ticks, focusMinute };
}
