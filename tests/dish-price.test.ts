import test from 'node:test';
import assert from 'node:assert/strict';
import { dishPrice } from '../features/owner/dish-price';
import { uploadImage } from '../features/owner/truck-photos';

test('included dishes ignore any previous surcharge', () => {
  assert.equal(dishPrice(false, '35'), 0);
});

test('surcharges accept Norwegian decimals and enforce price limits', () => {
  assert.equal(dishPrice(true, '35,50'), 35.5);
  assert.equal(dishPrice(true, '0.01'), 0.01);
  assert.equal(dishPrice(true, '100000'), 100000);
  for (const value of ['', '0', '-1', '35,502', '100000.01'])
    assert.throws(() => dishPrice(true, value));
});

test('dish images use the completed gallery URL', async (t) => {
  const file = new File(['test'], 'image.png', { type: 'image/png' });
  const url = 'https://example.org/image.png';
  t.mock.method(globalThis, 'fetch', async (path: string, init: RequestInit) => {
    if (path.endsWith('/images')) {
      assert.equal(init.body, file);
      assert.equal(new Headers(init.headers).get('X-Image-Purpose'), 'GALLERY');
      return Response.json({ data: { id: 7 } });
    }
    assert.ok(path.endsWith('/images/7/complete'));
    return Response.json({ data: { url } });
  });
  assert.deepEqual(await uploadImage('media', file), { id: 7, url });
});
