import assert from 'node:assert/strict';
import test from 'node:test';
import {
  captureInvitation,
  linkToken,
  pendingInvitation,
  saveInvitation,
  watchInvitation,
} from '../features/owner/invitation-link';

const token = 'a1'.repeat(16);
test('accepts only an exact invitation fragment', () => {
  assert.equal(linkToken('#invitation=' + token), token);
  for (const hash of [
    '',
    '#invitation=bad',
    '#invitation=' + token + '&redirect=evil',
    '#other=' + token,
  ])
    assert.equal(linkToken(hash), null);
});

test('the login redirect retains the invitation until dismissal or acceptance', () => {
  const storage = new Map<string, string>();
  const location = {
    pathname: '/login',
    search: '?lang=no',
    hash: '#invitation=' + token,
  };
  const history = {
    state: {},
    replaceState(_state: unknown, _title: string, url: string) {
      assert.equal(url, '/login?lang=no');
      location.hash = '';
    },
  };
  const oldWindow = Object.getOwnPropertyDescriptor(globalThis, 'window');
  const oldStorage = Object.getOwnPropertyDescriptor(
    globalThis,
    'sessionStorage',
  );
  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    value: Object.assign(new EventTarget(), { location, history }),
  });
  Object.defineProperty(globalThis, 'sessionStorage', {
    configurable: true,
    value: {
      getItem: (k: string) => storage.get(k) ?? null,
      setItem: (k: string, v: string) => storage.set(k, v),
      removeItem: (k: string) => storage.delete(k),
    },
  });
  try {
    let updates = 0;
    const stop = watchInvitation(() => updates++);
    captureInvitation();
    assert.equal(location.hash, '');
    location.pathname = '/portal';
    captureInvitation();
    assert.equal(pendingInvitation(), token);
    saveInvitation(null);
    assert.equal(pendingInvitation(), null);
    assert.equal(updates, 2);
    stop();
  } finally {
    if (oldWindow) Object.defineProperty(globalThis, 'window', oldWindow);
    else Reflect.deleteProperty(globalThis, 'window');
    if (oldStorage)
      Object.defineProperty(globalThis, 'sessionStorage', oldStorage);
    else Reflect.deleteProperty(globalThis, 'sessionStorage');
  }
});
