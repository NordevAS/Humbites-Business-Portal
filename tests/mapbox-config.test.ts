import test from 'node:test';
import assert from 'node:assert/strict';
import { GET } from '../app/api/mapbox/config/route';
test('public map configuration never uses a server token', async () => {
  const publicValue = process.env.MAPBOX_PUBLIC_TOKEN,
    serverValue = process.env.MAPBOX_ACCESS_TOKEN;
  try {
    delete process.env.MAPBOX_PUBLIC_TOKEN;
    process.env.MAPBOX_ACCESS_TOKEN = 'pk.server-fixture';
    assert.deepEqual(await GET().json(), { publicToken: '' });
    process.env.MAPBOX_PUBLIC_TOKEN = 'sk.never-public';
    assert.deepEqual(await GET().json(), { publicToken: '' });
    process.env.MAPBOX_PUBLIC_TOKEN = 'pk.browser-fixture';
    assert.deepEqual(await GET().json(), { publicToken: 'pk.browser-fixture' });
    assert.equal(GET().headers.get('cache-control'), 'no-store');
  } finally {
    if (publicValue === undefined) delete process.env.MAPBOX_PUBLIC_TOKEN;
    else process.env.MAPBOX_PUBLIC_TOKEN = publicValue;
    if (serverValue === undefined) delete process.env.MAPBOX_ACCESS_TOKEN;
    else process.env.MAPBOX_ACCESS_TOKEN = serverValue;
  }
});
