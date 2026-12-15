import assert from 'node:assert/strict';
import test from 'node:test';
import { api, watchOwnerAccess } from '../lib/booking/client';

test('owner access failures reach the session even without a JSON body', async (t) => {
  const statuses: number[] = [];
  t.after(watchOwnerAccess((status) => statuses.push(status)));
  for (const status of [401, 403, 500]) {
    const mock = t.mock.method(
      globalThis,
      'fetch',
      async () => new Response('', { status }),
    );
    await assert.rejects(api('owner/businesses/2/trucks/1/images'), { status });
    mock.mock.restore();
  }
  assert.deepEqual(statuses, [401, 403]);
});

test('failed login and public calls do not invalidate the owner session', async (t) => {
  t.after(watchOwnerAccess(() => assert.fail('unexpected access event')));
  t.mock.method(globalThis, 'fetch', async () =>
    Response.json({}, { status: 401 }),
  );
  for (const path of ['owner/login', 'catalogue']) {
    await assert.rejects(api(path), { status: 401 });
  }
});

test('late 401 does not invalidate a subsequent session', async (t) => {
  const stop = watchOwnerAccess(() => assert.fail('old handler'));
  t.mock.method(globalThis, 'fetch', async () =>
    Response.json({}, { status: 401 }),
  );
  const pending = api('owner/businesses');
  stop();
  t.after(watchOwnerAccess(() => assert.fail('new handler')));
  await assert.rejects(pending, { status: 401 });
});
