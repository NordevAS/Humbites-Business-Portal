import assert from 'node:assert/strict';
import test from 'node:test';
import { publishTruck } from '../features/owner/publish-truck';

const base = 'owner/businesses/1/trucks/2';

test('cancelling publication makes no changes and explains approval', async (t) => {
  const request = t.mock.method(globalThis, 'fetch', async () =>
    Response.json({}),
  );
  const result = await publishTruck(base, 'Taco', true, async (prompt) => {
    assert.match(prompt.title, /Taco/);
    assert.match(prompt.message, /godkjent/);
    return false;
  });
  assert.equal(result, null);
  assert.equal(request.mock.callCount(), 0);
});

test('publication enables requests before making the truck public', async (t) => {
  const calls: unknown[] = [];
  t.mock.method(
    globalThis,
    'fetch',
    async (path: string, init: RequestInit) => {
      calls.push([path, init.method, JSON.parse(String(init.body))]);
      return Response.json({ data: { enabled: true } });
    },
  );
  const result = await publishTruck(base, 'Taco', false, async (prompt) => {
    assert.match(prompt.message, /med én gang/);
    return true;
  });
  assert.equal(result?.enabled, true);
  assert.deepEqual(calls, [
    [`/api/booking/${base}/booking-settings`, 'PATCH', { enabled: true }],
    [`/api/booking/${base}`, 'PATCH', { isDraft: false }],
  ]);
});

test('the truck stays private if enabling requests fails', async (t) => {
  const request = t.mock.method(globalThis, 'fetch', async () =>
    Response.json({ data: { enabled: false } }),
  );
  await assert.rejects(
    publishTruck(base, 'Taco', false, async () => true),
    /utkast/,
  );
  assert.equal(request.mock.callCount(), 1);
});
