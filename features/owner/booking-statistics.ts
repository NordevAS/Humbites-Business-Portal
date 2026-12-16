import { ownerStatus, type OwnerStatus } from '@/lib/booking/owner-status';
import { inboxTabs } from '@/lib/booking/inbox';
import { paymentIds, loadPayments } from '@/lib/booking/owner-payments';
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

type Entry = Pick<
  BookingRecord,
  'status' | 'createdAt' | 'startsAt' | 'endsAt' | 'paymentSummary'
> & {
  payouts?: BookingRecord['payouts'];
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
  const counts = Object.fromEntries(
    Object.keys(inboxTabs).map((key) => [key, 0]),
  ) as Record<OwnerStatus, number>;
  const dishes = new Map<string, { name: string; count: number }>();
  const payments = [];
  let available = false;
  let missingHistory = false;
  let completed = 0;
  let amount = 0,
    guests = 0;
  for (const entry of entries) {
    const created = osloTime(new Date(entry.createdAt)).date;
    const status = ownerStatus(entry, entry.paymentSummary, now.getTime());
    if (created >= first && created <= today) counts[status]++;
    if (status !== 'Fullført') continue;
    const end = new Date(entry.endsAt);
    if (entry.payouts) available = true;
    else missingHistory = true;
    for (const payout of entry.payouts ?? []) {
      const paid = new Date(payout.paidAt);
      if (
        !(paid <= now) ||
        !Number.isSafeInteger(payout.amountMinor) ||
        payout.amountMinor < 0
      )
        continue;
      const { date, minute } = osloTime(paid);
      if (date < first) continue;
      payments.push({ date, minute, amount: payout.amountMinor });
      amount += payout.amountMinor;
    }
    if (osloTime(end).date < first) continue;
    completed++;
    guests += entry.guests;
    const unique = new Map(entry.dishes.map((d) => [d.itemId, d.name]));
    for (const [id, name] of unique) {
      dishes.set(id, { name, count: (dishes.get(id)?.count ?? 0) + 1 });
    }
  }
  const start =
    first ||
    payments.reduce((min, row) => (row.date < min ? row.date : min), today);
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
  for (const row of payments) {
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
    partialHistory: available && missingHistory,
    paidMinor: available ? amount : null,
    guests,
    upcoming: counts.Betalt,
    completed,
    trend: available ? trend : [],
    dishes: [...dishes.values()]
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'nb'))
      .slice(0, 5),
  };
}

export async function loadStatistics(
  base: string,
  signal: AbortSignal,
  delegated = false,
) {
  const entries = new Map<string, Entry & { id: string }>();
  for (let page = 1; ; page++) {
    const result = await api<{
      data: BookingRecord[];
      pagination?: { totalPages: number };
    }>(`${base}/bookings?limit=100&page=${page}`, { signal });
    for (const {
      id,
      paymentSummary,
      status,
      createdAt,
      startsAt,
      endsAt,
      quote,
      event,
      payouts,
    } of result.data) {
      entries.set(id, {
        id,
        paymentSummary,
        status,
        createdAt,
        startsAt,
        endsAt,
        payouts: quote.isDemo ? undefined : payouts,
        guests: event.guestCount,
        dishes: quote.lines
          .filter((line) => line.itemId !== 'menu-base')
          .map(({ itemId, name }) => ({ itemId, name })),
      });
    }
    if (page >= (result.pagination?.totalPages ?? 1)) break;
  }
  const rows = [...entries.values()];
  if (!delegated) {
    const payments = await loadPayments(paymentIds(rows, Date.now()), signal);
    for (const row of rows) {
      if (payments.has(row.id)) row.paymentSummary = payments.get(row.id);
    }
  }
  return rows;
}
