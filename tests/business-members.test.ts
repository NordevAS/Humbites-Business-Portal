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
