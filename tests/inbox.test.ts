import assert from 'node:assert/strict';
import test from 'node:test';
import { bookingTab, inboxTabs } from '../lib/booking/inbox';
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
  for (const status of Object.keys(inboxTabs)) {
    const query = new URLSearchParams({ status, page: '2', q: 'Ada' });
    assert.equal(
      permittedQuery('GET', 'owner/businesses/1/trucks/2/bookings', query),
      '?' + query.toString(),
    );
  }
});
