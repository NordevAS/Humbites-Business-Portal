import type { BookingRecord, BookingStatus } from './types';
import { ownerStatus, type OwnerStatus } from './owner-status';

export const inboxTabs = {
  Ubesvart: 'PENDING',
  'Venter på betaling': 'UPCOMING',
  Betalt: 'UPCOMING',
  Avslått: 'DECLINED',
  Refundert: 'CANCELLED',
  Fullført: 'COMPLETED',
  Avlyst: 'CANCELLED',
} as const satisfies Record<OwnerStatus, string>;
export type InboxTab = keyof typeof inboxTabs;

export function inboxLabel(tab: InboxTab) {
  return tab === 'Betalt' ? 'Kommende' : tab;
}

export function paymentPage<
  T extends Pick<BookingRecord, 'status' | 'endsAt' | 'paymentSummary'>,
>(rows: T[], tab: InboxTab, page: number, now = Date.now()) {
  const matching = rows.filter(
    (booking) => ownerStatus(booking, booking.paymentSummary, now) === tab,
  );
  const total = matching.length;
  const totalPages = Math.max(1, Math.ceil(total / 10));
  const current = Math.min(page, totalPages);
  return {
    data: matching.slice((current - 1) * 10, current * 10),
    pagination: { total, totalPages },
  };
}

export function bookingTab(
  booking: { status: BookingStatus; endsAt: string },
  now = Date.now(),
) {
  if (booking.status === 'PENDING') return 'PENDING';
  if (booking.status !== 'ACCEPTED') return 'CLOSED';
  return Date.parse(booking.endsAt) <= now ? 'COMPLETED' : 'UPCOMING';
}
