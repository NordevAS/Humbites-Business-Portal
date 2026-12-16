import type { BookingRecord } from '@/lib/booking/types';

type Visit = Pick<
  BookingRecord,
  'id' | 'businessId' | 'foodtruckId' | 'status' | 'endsAt'
>;

export function previousBooking<T extends Visit>(
  current: Pick<
    BookingRecord,
    'id' | 'businessId' | 'foodtruckId' | 'startsAt'
  >,
  visits: T[],
) {
  const start = Date.parse(current.startsAt);
  let best: T | undefined;
  let shortest = 24 * 60 * 60 * 1000;
  for (const visit of visits) {
    if (
      visit.id === current.id ||
      visit.businessId !== current.businessId ||
      visit.foodtruckId !== current.foodtruckId ||
      visit.status !== 'ACCEPTED'
    )
      continue;
    const gap = start - Date.parse(visit.endsAt);
    if (gap >= 0 && gap <= shortest) {
      shortest = gap;
      best = visit;
    }
  }
  return best;
}
