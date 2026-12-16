import { api, ApiError } from './client';
import type { BookingRecord, Payment } from './types';
import type { PaymentSummary } from './owner-status';

export function paymentIds(
  rows: Pick<BookingRecord, 'id' | 'status' | 'endsAt' | 'paymentSummary'>[],
  now: number,
) {
  return [
    ...new Set(
      rows
        .filter(
          (row) =>
            row.paymentSummary === undefined &&
            (row.status === 'CANCELLED' ||
              (row.status === 'ACCEPTED' && Date.parse(row.endsAt) > now)),
        )
        .map((row) => row.id),
    ),
  ];
}

// Customer payments are separate from payouts to the business.
export async function loadPayments(ids: string[], signal: AbortSignal) {
  const result = new Map<string, PaymentSummary | null>();
  if (!ids.length) return result;
  try {
    const config = await api<{ enabled: boolean }>('payment-config', {
      signal,
    });
    if (!config.enabled) return result;
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return result;
    throw error;
  }
  const queue = [...ids];
  async function worker() {
    while (!signal.aborted && queue.length) {
      const id = queue.shift()!;
      try {
        const { data } = await api<{ data: Payment | null }>(
          'owner/payments/' + id,
          { signal },
        );
        result.set(
          id,
          data && {
            amountMinor: data.amountMinor,
            capturedMinor: data.capturedMinor,
            refundedMinor: data.refundedMinor,
          },
        );
      } catch (error) {
        if (!(error instanceof ApiError && error.status === 404)) throw error;
        result.set(id, null);
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(queue.length, 4) }, worker));
  return result;
}
