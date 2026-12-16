import assert from 'node:assert/strict';
import test from 'node:test';
import {
  bookingTab,
  inboxTabs,
  inboxLabel,
  paymentPage,
  type InboxTab,
} from '../lib/booking/inbox';
import { permittedQuery } from '../lib/booking/proxy-policy';

test('accepted bookings move to completed at the end time', () => {
  const endsAt = '2026-12-16T15:00:00Z';
  const now = Date.parse(endsAt);
  const accepted = { status: 'ACCEPTED', endsAt } as const;
  assert.equal(bookingTab(accepted, now - 1), 'UPCOMING');
  assert.equal(bookingTab(accepted, now), 'COMPLETED');
  assert.equal(bookingTab({ status: 'PENDING', endsAt }, now), 'PENDING');
  for (const status of ['DECLINED', 'CANCELLED'] as const)
    assert.equal(bookingTab({ status, endsAt }, now), 'CLOSED');
});

test('all inbox tabs support paginated searches through the proxy', () => {
  for (const status of Object.values(inboxTabs)) {
    const query = new URLSearchParams({ status, page: '2', q: 'Ada' });
    assert.equal(
      permittedQuery('GET', 'owner/businesses/1/trucks/2/bookings', query),
      '?' + query.toString(),
    );
  }
});

test('Kommende precedes Avslått and contains only paid, unfinished bookings', () => {
  assert.deepEqual((Object.keys(inboxTabs) as InboxTab[]).map(inboxLabel), [
    'Ubesvart',
    'Venter på betaling',
    'Kommende',
    'Avslått',
    'Refundert',
    'Fullført',
    'Avlyst',
  ]);
  const endsAt = '2030-01-01T17:00:00Z';
  const now = Date.parse(endsAt) - 1;
  const paid = { amountMinor: 100, capturedMinor: 100, refundedMinor: 0 };
  const rows = Array.from({ length: 24 }, (_, id) => ({
    id,
    status: 'ACCEPTED' as const,
    endsAt,
    paymentSummary: id % 2 ? paid : null,
  }));
  const upcoming = paymentPage(rows, 'Betalt', 2, now);
  assert.deepEqual(upcoming.pagination, { total: 12, totalPages: 2 });
  assert.deepEqual(
    upcoming.data.map((row) => row.id),
    [21, 23],
  );
  assert.equal(paymentPage(rows, 'Venter på betaling', 1, now).data[0].id, 0);
  assert.equal(paymentPage(rows, 'Betalt', 1, now + 1).pagination.total, 0);
});
