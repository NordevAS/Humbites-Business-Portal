import test from 'node:test';
import assert from 'node:assert/strict';
import {
  changed,
  saveGallery,
  selectCover,
  type Photo,
} from '../features/owner/gallery';

test('changing or clearing the cover leaves the saved selection intact until save', () => {
  const saved = [{ id: 1, isMain: true }, { id: 2 }];
  const draft = selectCover(saved, 2);
  assert.deepEqual(
    draft.map((p) => p.isMain),
    [false, true],
  );
  assert.equal(changed(saved, draft), true);
  assert.equal(changed(saved, selectCover(draft, 1)), false);
  assert.equal(
    selectCover(draft).some((p) => p.isMain),
    false,
  );
  assert.equal(saved[0].isMain, true);
});

test('retry after a cover error reuses uploads and deletes only after the cover succeeds', async (t) => {
  const calls: string[] = [];
  let saved: Photo[] = [{ id: 1, isMain: true }];
  let draft: Photo[] = [
    {
      id: 'new',
      pending: true,
      isMain: true,
      file: new File(['image'], 'new.png', { type: 'image/png' }),
    },
  ];
  t.mock.method(globalThis, 'fetch', async (url: string, init: RequestInit) => {
    calls.push(init.method + ' ' + url.split('/images')[1]);
    if (calls.length === 3)
      return Response.json({ message: 'Failed' }, { status: 502 });
    if (init.method === 'DELETE') return new Response(null, { status: 204 });
    return Response.json({ data: { id: 2 } });
  });
  const save = () =>
    saveGallery('media', saved, draft, (complete, next) => {
      saved = complete;
      draft = next;
    });
  await assert.rejects(save);
  assert.equal(saved.length, 2);
  assert.equal(changed(saved, draft), true);
  await save();
  assert.deepEqual(calls, [
    'POST ',
    'POST /2/complete',
    'PATCH /2/main',
    'PATCH /2/main',
    'DELETE /1',
  ]);
  assert.equal(changed(saved, draft), false);
  assert.equal(saved[0].id, 2);
});
