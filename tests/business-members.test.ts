import assert from 'node:assert/strict';
import test from 'node:test';
import { accessLabel, roster } from '../features/owner/business-members';
import { resolveTarget } from '../lib/booking/proxy-policy';

test('member routes require owner authentication and enforce collection and item methods', () => {
  const root = 'owner/businesses/3/members';
  for (const method of ['GET', 'POST', 'DELETE', 'PATCH', 'PUT']) {
    for (const suffix of ['', '/7']) {
      const allowed = suffix ? ['DELETE', 'PATCH'] : ['GET', 'POST'];
      assert.deepEqual(
        resolveTarget(method, root + suffix),
        allowed.includes(method)
          ? { auth: 'owner', path: 'me/businesses/3/members' + suffix }
          : null,
      );
    }
  }
  for (const suffix of ['/0', '/../4', '/7/email', '?all=true'])
    assert.equal(resolveTarget('DELETE', root + suffix), null);
});

test('pending invitations need no profile and malformed scopes never imply full access', () => {
  const invite = {
    id: 1,
    userId: null,
    email: 'person@example.org',
    status: 'invited',
    foodtruckIds: [2, 3],
  };
  const { data } = roster.parse({ data: [invite] });
  assert.equal(
    accessLabel(data[0].foodtruckIds, [{ id: '2', name: 'Taco' }]),
    'Taco, Matvogn 3',
  );
  assert.equal(accessLabel(null, []), 'Hele bedriften');
  assert.equal(accessLabel([], []), 'Ingen matvogner');
  for (const foodtruckIds of [undefined, [0], ['3'], false])
    assert.equal(
      roster.safeParse({ data: [{ ...invite, foodtruckIds }] }).success,
      false,
    );
});

test('owners and staff retain their roles and private profile thumbnails', () => {
  const photoUrl = 'data:image/jpeg;base64,YWJj';
  const owner = {
    id: 1,
    userId: 1,
    email: 'owner@example.org',
    photoUrl,
    role: 'OWNER',
    status: 'owner',
    foodtruckIds: null,
  };
  const employee = {
    ...owner,
    id: 2,
    userId: 2,
    email: 'staff@example.org',
    role: 'EMPLOYEE',
    status: 'active',
  };
  const result = roster.parse({ data: [owner, employee] });
  assert.deepEqual(result.data, [owner, employee]);
  assert.equal(result.canEditAccess, false);
});

test('ownership transfer only accepts an authenticated POST for one business', () => {
  const path = 'owner/businesses/9/transfer-ownership';
  assert.deepEqual(resolveTarget('POST', path), {
    auth: 'owner',
    path: 'me/businesses/9/transfer-ownership',
  });
  for (const method of ['GET', 'DELETE', 'PATCH', 'PUT'])
    assert.equal(resolveTarget(method, path), null);
  assert.equal(resolveTarget('POST', path + '/4'), null);
});

test('pending invitations are distinct from active users and may be edited or withdrawn', () => {
  const invite = {
    id: 'i7',
    userId: null,
    email: 'guest@example.org',
    status: 'invited',
    foodtruckIds: [4],
  };
  assert.deepEqual(roster.parse({ canEditAccess: true, data: [invite] }).data, [
    invite,
  ]);
  for (const method of ['PATCH', 'DELETE']) {
    assert.deepEqual(resolveTarget(method, 'owner/businesses/2/members/i7'), {
      auth: 'owner',
      path: 'me/businesses/2/members/i7',
    });
    assert.equal(resolveTarget(method, 'owner/businesses/2/members/i0'), null);
  }
});

test('invitation acceptance is an authenticated POST without a token in the URL', () => {
  const path = 'owner/invitations/accept';
  assert.deepEqual(resolveTarget('POST', path), {
    auth: 'owner',
    path: 'me/invitations/accept',
  });
  assert.equal(resolveTarget('GET', path), null);
  assert.equal(resolveTarget('POST', path + '/code'), null);
});

test('checking the invitation address requires the signed-in session', () => {
  const path = 'owner/invitations/check';
  assert.deepEqual(resolveTarget('POST', path), {
    auth: 'owner',
    path: 'me/invitations/check',
  });
  assert.equal(resolveTarget('GET', path), null);
  assert.equal(resolveTarget('POST', path + '/code'), null);
});
