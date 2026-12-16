import { api } from '@/lib/booking/client';
import type { BookingRecord } from '@/lib/booking/types';
import { addCalendarDays, osloTime } from '@/lib/showcase/schedule';

export const periods = [
  { label: '1 dag', days: 1 },
  { label: '1 uke', days: 7 },
  { label: '1 mnd', days: 30 },
  { label: '1 år', days: 365 },
  { label: 'Alt', days: 0 },
] as const;

type Entry = Pick<BookingRecord, 'status' | 'createdAt' | 'endsAt'> & {
  amount: number;
  guests: number;
  dishes: { itemId: string; name: string }[];
};

export function bookingStatistics(
  entries: Entry[],
  days: number,
  now = new Date(),
) {
  const today = osloTime(now).date;
  const first = days ? addCalendarDays(today, 1 - days) : '';
  const counts = { ACCEPTED: 0, CANCELLED: 0, PENDING: 0, DECLINED: 0 };
  const dishes = new Map<string, { name: string; count: number }>();
  const completed = [];
  let amount = 0,
    guests = 0;
  for (const entry of entries) {
    const created = osloTime(new Date(entry.createdAt)).date;
    if (created >= first && created <= today) counts[entry.status]++;
    const end = new Date(entry.endsAt);
    if (entry.status !== 'ACCEPTED' || !(end <= now)) continue;
    const { date, minute } = osloTime(end);
    if (date < first) continue;
    completed.push({ date, minute, amount: entry.amount });
    amount += entry.amount;
    guests += entry.guests;
    const unique = new Map(entry.dishes.map((d) => [d.itemId, d.name]));
    for (const [id, name] of unique) {
      dishes.set(id, { name, count: (dishes.get(id)?.count ?? 0) + 1 });
    }
  }
  const start =
    first ||
    completed.reduce((min, row) => (row.date < min ? row.date : min), today);
  const monthly = days === 365 || !days;
  const buckets = new Map<string, number>();
  if (days === 1) {
    for (let hour = 0; hour <= Math.floor(osloTime(now).minute / 60); hour++)
      buckets.set(String(hour).padStart(2, '0') + ':00', 0);
  } else if (monthly) {
    for (
      let month = start.slice(0, 7);
      month <= today.slice(0, 7);
      month = addCalendarDays(month + '-01', 31).slice(0, 7)
    )
      buckets.set(month, 0);
  } else {
    for (let day = start; day <= today; day = addCalendarDays(day, 1))
      buckets.set(day, 0);
  }
  for (const row of completed) {
    const key =
      days === 1
        ? String(Math.floor(row.minute / 60)).padStart(2, '0') + ':00'
        : monthly
          ? row.date.slice(0, 7)
          : row.date;
    buckets.set(key, (buckets.get(key) ?? 0) + row.amount);
  }
  const trend = Array.from(buckets, ([key, value]) => ({
    label: days === 1 ? key : key.split('-').reverse().slice(0, 2).join('.'),
    value: value / 100,
  }));
  return {
    counts,
    amount,
    guests,
    completed: completed.length,
    trend,
    dishes: [...dishes.values()]
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'nb'))
      .slice(0, 5),
  };
}

export function estimateProfit(amount: number, cost: string) {
  if (!/^\d+(?:[.,]\d{1,2})?$/.test(cost.trim())) return null;
  const minor = Math.round(Number(cost.replace(',', '.')) * 100);
  return Number.isSafeInteger(minor) ? amount - minor : null;
}

export async function loadStatistics(base: string, signal: AbortSignal) {
  const entries = new Map<string, Entry>();
  for (let page = 1; ; page++) {
    const result = await api<{
      data: BookingRecord[];
      pagination?: { totalPages: number };
    }>(`${base}/bookings?limit=100&page=${page}`, { signal });
    for (const { id, status, createdAt, endsAt, quote, event } of result.data) {
      if (quote.isDemo) continue;
      entries.set(id, {
        status,
        createdAt,
        endsAt,
        amount: quote.totalMinor,
        guests: event.guestCount,
        dishes: quote.lines
          .filter((line) => line.itemId !== 'menu-base')
          .map(({ itemId, name }) => ({ itemId, name })),
      });
    }
    if (page >= (result.pagination?.totalPages ?? 1)) break;
  }
  return [...entries.values()];
}
