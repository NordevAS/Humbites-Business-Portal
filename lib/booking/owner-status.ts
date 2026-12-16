import type { BookingRecord, Payment } from './types';

export type PaymentSummary = Pick<
  Payment,
  'amountMinor' | 'capturedMinor' | 'refundedMinor'
>;

export function ownerStatus(
  booking: Pick<BookingRecord, 'status' | 'endsAt'>,
  payment?: PaymentSummary | null,
  now = Date.now(),
) {
  if (booking.status === 'PENDING') return 'Ubesvart';
  if (booking.status === 'DECLINED') return 'Avslått';
  if (booking.status === 'CANCELLED') {
    return payment &&
      payment.capturedMinor > 0 &&
      payment.refundedMinor >= payment.capturedMinor
      ? 'Refundert'
      : 'Avlyst';
  }
  if (Date.parse(booking.endsAt) <= now) return 'Fullført';
  if (
    payment &&
    payment.amountMinor > 0 &&
    payment.capturedMinor - payment.refundedMinor >= payment.amountMinor
  )
    return 'Betalt';
  return 'Venter på betaling';
}

export type OwnerStatus = ReturnType<typeof ownerStatus>;
