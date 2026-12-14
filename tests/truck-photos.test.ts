import test from 'node:test';
import assert from 'node:assert/strict';
import { saveTruckPhotos } from '../features/owner/truck-photos';

const file = new File(['test'], 'image.png', { type: 'image/png' });
test('only the designated cover becomes primary after upload completes', async (t) => {
  const calls: string[] = [];
  let id = 0;
  t.mock.method(globalThis, 'fetch', async (url: string, init: RequestInit) => {
    calls.push(init.method + ' ' + url.split('/images')[1]);
    if (url.endsWith('/images')) id++;
    return Response.json({ data: { id } });
  });
  assert.equal(await saveTruckPhotos('media', [file, file]), 0);
  assert.deepEqual(calls, [
    'POST ',
    'POST /1/complete',
    'PATCH /1/main',
    'POST ',
    'POST /2/complete',
  ]);
});
test('skipping photos sends no request and a failed cover does not promote another photo', async (t) => {
  let calls = 0;
  const mock = t.mock.method(globalThis, 'fetch', async () => {
    calls++;
    return calls === 1
      ? Response.json({}, { status: 502 })
      : Response.json({ data: { id: 2 } });
  });
  assert.equal(await saveTruckPhotos('media', []), 0);
  assert.equal(mock.mock.callCount(), 0);
  assert.equal(await saveTruckPhotos('media', [file, undefined, file]), 1);
  assert.equal(mock.mock.callCount(), 3);
});
