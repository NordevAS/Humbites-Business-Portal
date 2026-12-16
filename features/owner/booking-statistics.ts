import { api } from '@/lib/booking/client';
import type { BookingRecord } from '@/lib/booking/types';
import { addCalendarDays, osloTime } from '@/lib/showcase/schedule';

export function bookingStatistics(dates: Iterable<string>, now = new Date()) {
  const today = osloTime(now).date;
  const periods = [
    { label: '1 dag', detail: 'I dag', days: 1 },
    { label: '1 uke', detail: 'Siste 7 dager', days: 7 },
    { label: '1 mnd', detail: 'Siste 30 dager', days: 30 },
    { label: '1 år', detail: 'Siste 365 dager', days: 365 },
    { label: 'Alt', detail: 'Hele perioden', days: 0 },
  ].map(({ label, detail, days }) => ({
    label,
    detail,
    first: days ? addCalendarDays(today, 1 - days) : '',
    count: 0,
  }));
  for (const createdAt of dates) {
    const date = osloTime(new Date(createdAt)).date;
    for (const period of periods) {
      if (date >= period.first && date <= today) period.count++;
    }
  }
  return periods;
}

export async function loadStatistics(base: string, signal: AbortSignal) {
  const dates = new Map<string, string>();
  for (let page = 1; ; page++) {
    const result = await api<{
      data: BookingRecord[];
      pagination?: { totalPages: number };
    }>(`${base}/bookings?status=ACCEPTED&limit=100&page=${page}`, { signal });
    for (const row of result.data) {
      if (row.status === 'ACCEPTED') dates.set(row.id, row.createdAt);
    }
    if (page >= (result.pagination?.totalPages ?? 1)) break;
  }
  return bookingStatistics(dates.values());
}
