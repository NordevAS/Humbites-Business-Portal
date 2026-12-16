import assert from 'node:assert/strict';
import test from 'node:test';
import { ownerStatus } from '../lib/booking/owner-status';

const endsAt = '2026-12-16T15:00:00Z';
const end = Date.parse(endsAt);
const accepted = { status: 'ACCEPTED', endsAt } as const;
const paid = { amountMinor: 500, capturedMinor: 500, refundedMinor: 0 };

test('only accepted bookings complete at the end time, regardless of payment', () => {
  assert.equal(ownerStatus(accepted, paid, end - 1), 'Betalt');
  assert.equal(ownerStatus(accepted, null, end - 1), 'Venter på betaling');
  assert.equal(ownerStatus(accepted, paid, end), 'Fullført');
  assert.equal(ownerStatus(accepted, null, end), 'Fullført');
  assert.equal(
    ownerStatus({ status: 'PENDING', endsAt }, null, end),
    'Ubesvart',
  );
  assert.equal(
    ownerStatus({ status: 'DECLINED', endsAt }, null, end),
    'Avslått',
  );
});

test('partial capture and cancelled reservations are not payments or refunds', () => {
  const cancelled = { status: 'CANCELLED', endsAt } as const;
  for (const capturedMinor of [0, 200]) {
    const payment = { ...paid, capturedMinor };
    assert.equal(ownerStatus(accepted, payment, end - 1), 'Venter på betaling');
    assert.equal(ownerStatus(cancelled, payment, end), 'Avlyst');
  }
  assert.equal(
    ownerStatus(cancelled, { ...paid, refundedMinor: 200 }, end),
    'Avlyst',
  );
  assert.equal(
    ownerStatus(cancelled, { ...paid, refundedMinor: 500 }, end),
    'Refundert',
  );
});

test('live payment lookup skips duplicate ids and keeps only booking amounts', async (t) => {
  const { loadPayments, paymentIds } = await import(
    '../lib/booking/owner-payments'
  );
  const calls: string[] = [];
  t.mock.method(globalThis, 'fetch', async (url: string) => {
    calls.push(url);
    return Response.json(
      url.endsWith('payment-config')
        ? { enabled: true }
        : { data: { ...paid, reference: 'private' } },
    );
  });
  const booking = {
    ...accepted,
    id: 'one',
  } as import('../lib/booking/types').BookingRecord;
  const ids = paymentIds(
    [booking, booking, { ...booking, id: 'two', status: 'DECLINED' }],
    end - 1,
  );
  const result = await loadPayments(ids, new AbortController().signal);
  assert.deepEqual(calls, [
    '/api/booking/payment-config',
    '/api/booking/owner/payments/one',
  ]);
  assert.deepEqual(result.get('one'), paid);
  assert.equal(ownerStatus(booking, result.get('one'), end - 1), 'Betalt');
});
