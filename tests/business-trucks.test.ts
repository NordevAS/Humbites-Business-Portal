import assert from 'node:assert/strict';
import test from 'node:test';
import { businessTrucks } from '../features/owner/business-trucks';
import { permittedQuery } from '../lib/booking/proxy-policy';

test('the truck picker keeps logos and loads every page for the selected business', async (t) => {
  const rows = [
    { id: 12, logoUrl: 'https://example.com/logo.png' },
    { id: 17, logoUrl: null },
  ];
  let page = 0;
  t.mock.method(globalThis, 'fetch', async (url: string) => {
    page++;
    assert.equal(
      url,
      `/api/booking/owner/businesses/7/trucks?page=${page}&limit=100`,
    );
    return Response.json({
      data: [rows[page - 1]],
      pagination: { totalPages: 2 },
    });
  });
  assert.deepEqual(await businessTrucks('7'), rows);
  assert.equal(page, 2);
});

test('an empty business returns an empty picker', async (t) => {
  t.mock.method(globalThis, 'fetch', async () =>
    Response.json({ data: [], pagination: { totalPages: 0 } }),
  );
  assert.deepEqual(await businessTrucks('8'), []);
});

test('truck collection only accepts pagination on reads', () => {
  const path = 'owner/businesses/7/trucks';
  const query = new URLSearchParams('page=2&limit=100');
  assert.equal(permittedQuery('GET', path, query), '?page=2&limit=100');
  assert.equal(permittedQuery('POST', path, query), null);
  for (const invalid of ['q=test', 'page=0', 'page=1&page=2', 'limit=101']) {
    assert.equal(
      permittedQuery('GET', path, new URLSearchParams(invalid)),
      null,
    );
  }
});
