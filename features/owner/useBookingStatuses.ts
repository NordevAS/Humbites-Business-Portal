import { useEffect, useState } from 'react';
import { paymentIds, loadPayments } from '@/lib/booking/owner-payments';
import { ownerStatus, type PaymentSummary } from '@/lib/booking/owner-status';
import type { BookingRecord } from '@/lib/booking/types';

type Results = Map<string, PaymentSummary | null>;

export function useBookingStatuses(
  bookings: BookingRecord[],
  revision: number,
  delegated: boolean,
  onComplete?: () => void,
) {
  const [payments, setPayments] = useState<Results>(new Map());
  const [now, setNow] = useState(Date.now);
  const ends = bookings
    .filter((b) => b.status === 'ACCEPTED')
    .map((b) => Date.parse(b.endsAt))
    .filter((end) => end > now);
  const next = Math.min(...ends);
  useEffect(() => {
    if (!Number.isFinite(next)) return;
    const timer = setTimeout(
      () => {
        const time = Date.now();
        setNow(time);
        if (time >= next) onComplete?.();
      },
      Math.min(2_147_483_647, Math.max(0, next - Date.now()) + 1),
    );
    return () => clearTimeout(timer);
  }, [next, now, onComplete]);

  // Calendar entries can appear on multiple days. Fetch each booking only once.
  const ids = paymentIds(bookings, now).sort().join(',');
  useEffect(() => {
    if (!ids || delegated) return;
    const controller = new AbortController();
    const { signal } = controller;
    void loadPayments(ids.split(','), signal)
      .then((result) => {
        if (!signal.aborted) setPayments(result);
      })
      .catch(() => {
        // Keep the previous result on temporary payment service failures.
      });
    return () => controller.abort();
  }, [ids, revision, delegated]);

  return (booking: BookingRecord) =>
    ownerStatus(
      booking,
      booking.paymentSummary !== undefined
        ? booking.paymentSummary
        : delegated
          ? undefined
          : payments.get(booking.id),
      now,
    );
}
