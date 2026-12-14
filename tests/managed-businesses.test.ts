import test from 'node:test';
import assert from 'node:assert/strict';
import { managedBusinesses } from '../features/owner/managed-businesses';

test('refresh keeps existing owners, including businesses without trucks', async (t) => {
  const calls: string[] = [];
  t.mock.method(globalThis, 'fetch', async (url: string) => {
    calls.push(url);
    return url.endsWith('/2/trucks')
      ? Response.json({ data: [] })
      : Response.json({ message: 'No business found' }, { status: 404 });
  });
  const businesses = [
    { id: 1, canManage: false },
    { id: 2 },
    { id: 3 },
    { id: 4, canManage: true, foodtruckCount: 3 },
  ];
  assert.deepEqual(await managedBusinesses(businesses), [
    { ...businesses[1], foodtruckCount: 0 },
    businesses[3],
  ]);
  assert.deepEqual(calls, [
    '/api/booking/owner/businesses/2/trucks',
    '/api/booking/owner/businesses/3/trucks',
  ]);
});

test('a failed permission lookup does not silently empty the dropdown', async (t) => {
  t.mock.method(globalThis, 'fetch', async () =>
    Response.json({}, { status: 503 }),
  );
  await assert.rejects(managedBusinesses([{ id: 1 }]), { status: 503 });
});

test('older servers report the total across all truck pages', async (t) => {
  t.mock.method(globalThis, 'fetch', async () =>
    Response.json({ data: [{ id: 1 }], pagination: { totalCount: 32 } }),
  );
  const [business] = await managedBusinesses([{ id: 1, canManage: true }]);
  assert.equal(business.foodtruckCount, 32);
});
