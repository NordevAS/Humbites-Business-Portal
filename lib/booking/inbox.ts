import type { BookingStatus } from './types';

export const inboxTabs = {
  PENDING: 'Nye',
  UPCOMING: 'Kommende',
  CLOSED: 'Kansellerte',
  COMPLETED: 'Fullførte',
} as const;
export type InboxTab = keyof typeof inboxTabs;

export function bookingTab(
  booking: { status: BookingStatus; endsAt: string },
  now = Date.now(),
): InboxTab {
  if (booking.status === 'PENDING') return 'PENDING';
  if (booking.status !== 'ACCEPTED') return 'CLOSED';
  return Date.parse(booking.endsAt) <= now ? 'COMPLETED' : 'UPCOMING';
}
