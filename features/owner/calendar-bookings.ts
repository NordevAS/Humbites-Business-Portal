import { api } from '@/lib/booking/client';
import type { BookingRecord } from '@/lib/booking/types';
import { osloTime } from '@/lib/showcase/schedule';
import { clockLabel, displayDate } from './schedule-helpers';

type Entry = Pick<BookingRecord, 'id' | 'status' | 'startsAt' | 'endsAt'> & {
  name: string;
};

export function calendarEntry({ id, status, name, startsAt, endsAt }: Entry) {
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
    time,
    firstDate: start.date,
    lastDate,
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
      entries.set(row.id, calendarEntry({ ...row, name: row.contact.name }));
    if (page >= result.pagination.totalPages) break;
  }
  return [...entries.values()].sort((a, b) => a.timestamp - b.timestamp);
}
