import { api } from '@/lib/booking/client';
import type { BookingRecord } from '@/lib/booking/types';
import {
  addCalendarDays,
  localInstants,
  osloTime,
} from '@/lib/showcase/schedule';
import { clockLabel, displayDate } from './schedule-helpers';

type Entry = Pick<BookingRecord, 'id' | 'status' | 'startsAt' | 'endsAt'> & {
  name: string;
  customerAvatarUrl?: string | null;
  guestCount?: number;
};

export function calendarEntry({
  id,
  status,
  name,
  customerAvatarUrl,
  guestCount,
  startsAt,
  endsAt,
}: Entry) {
  const start = osloTime(new Date(startsAt));
  const end = osloTime(new Date(endsAt));
  const lastDate = osloTime(new Date(Date.parse(endsAt) - 1)).date;
  const shortDate = (date: string) =>
    displayDate(date, { day: 'numeric', month: 'short' });
  const label = (date: string, minute: number) =>
    shortDate(date) + ' ' + clockLabel(minute);
  const time =
    label(start.date, start.minute) +
    '–' +
    (start.date === end.date
      ? clockLabel(end.minute)
      : label(end.date, end.minute));
  return {
    id,
    status,
    name,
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
  const entries = new Map<string, CalendarEntry>();
  for (let page = 1; ; page++) {
    const result = await api<{
      data: BookingRecord[];
      pagination: { totalPages: number };
    }>(path + '?limit=100&page=' + page, { signal });
    for (const row of result.data)
      entries.set(
        row.id,
        calendarEntry({
          ...row,
          name: row.contact.name,
          guestCount: row.event?.guestCount,
        }),
      );
    if (page >= result.pagination.totalPages) break;
  }
  return [...entries.values()].sort((a, b) => a.timestamp - b.timestamp);
}

// Measure elapsed time between Oslo midnights, including 23- and 25-hour days.
export function dayTimeline(rows: CalendarEntry[], date: string) {
  const start = localInstants(date, 0)[0].getTime();
  const end = localInstants(addCalendarDays(date, 1), 0)[0].getTime();
  const hour = 3600000;
  const entries = rows.filter(
    (row) => row.timestamp < end && row.until > start,
  );
  if (!entries.length) return { items: [], ticks: [] };
  const from = Math.max(
    start,
    Math.floor(
      entries.reduce((min, row) => Math.min(min, row.timestamp), end) / hour,
    ) *
      hour -
      hour,
  );
  const to = Math.min(
    end,
    Math.ceil(
      entries.reduce((max, row) => Math.max(max, row.until), start) / hour,
    ) *
      hour +
      hour,
  );
  const label = (instant: number) =>
    instant === end ? '24:00' : clockLabel(osloTime(new Date(instant)).minute);
  const ticks = Array.from({ length: (to - from) / hour + 1 }, (_, i) =>
    label(from + i * hour),
  );
  const items = entries.map((row) => {
    const left = Math.max(start, row.timestamp);
    const right = Math.min(end, row.until);
    return {
      ...row,
      left: (100 * (left - from)) / (to - from),
      width: (100 * (right - left)) / (to - from),
      interval: label(left) + '–' + label(right),
    };
  });
  return { items, ticks };
}
