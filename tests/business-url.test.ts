import test from 'node:test';
import assert from 'node:assert/strict';
import {
  businessUrl,
  ownerRoute,
  portalDestination,
  permittedByUuid,
} from '../features/owner/business-url';
import { managedBusinesses } from '../features/owner/managed-businesses';

const owner = { id: 42, uuid: '075543b0-53be-42b0-81ad-d7d8c6c900cd' };
const truck = { id: 8, uuid: '8f301613-b520-45db-bf4e-1f5947c3050c' };

test('messages tab survives login for internal truck links only', () => {
  const path = businessUrl(owner, truck)!;
  assert.equal(
    portalDestination(path, false, null, true),
    '/login?next=' + encodeURIComponent(path) + '&tab=messages',
  );
  assert.equal(
    portalDestination('/login', true, path, true),
    path + '?tab=messages',
  );
  assert.equal(
    portalDestination('/login', true, '//other.example', true),
    '/portal',
  );
});

test('business and truck paths round-trip API UUIDs', () => {
  assert.equal(businessUrl(), '/portal');
  assert.equal(businessUrl(owner), '/portal/' + owner.uuid);
  assert.equal(
    businessUrl(owner, truck),
    '/portal/' + owner.uuid + '/' + truck.uuid,
  );
  const route = ownerRoute(businessUrl(owner, truck) + '/');
  assert.equal(permittedByUuid([owner], route.business), owner);
  assert.equal(permittedByUuid([truck], route.truck), truck);
  assert.equal(
    permittedByUuid([truck], ownerRoute(businessUrl(owner)!).truck),
    undefined,
  );
});

test('links only resolve within managed businesses and their own trucks', async () => {
  const managed = await managedBusinesses([
    { ...owner, canManage: false },
    {
      id: 7,
      uuid: '518035ad-b7c4-4f71-b6c4-b69d71a904bc',
      canManage: true,
      foodtruckCount: 0,
    },
  ]);
  const route = ownerRoute(businessUrl(owner, truck)!);
  assert.equal(permittedByUuid(managed, route.business), undefined);
  assert.equal(permittedByUuid(managed, '7'), undefined);
  assert.equal(
    permittedByUuid([{ uuid: 'oslo-taco' }], 'oslo-taco'),
    undefined,
  );
  assert.equal(permittedByUuid([{ uuid: owner.uuid }], route.truck), undefined);
});

test('missing or invalid API UUIDs never produce a dashboard path', () => {
  assert.equal(businessUrl({}), null);
  assert.equal(businessUrl(owner, {}), null);
  assert.equal(businessUrl({ uuid: 'undefined' }), null);
  assert.equal(businessUrl(owner, { uuid: '8' }), null);
});

test('login and registration lead to the portal, preserving only internal UUID bookmarks', () => {
  const bookmark = businessUrl(owner, truck)!;
  assert.equal(portalDestination('/portal', false, null), '/login');
  assert.equal(
    portalDestination(bookmark, false, null),
    '/login?next=' + encodeURIComponent(bookmark),
  );
  assert.equal(portalDestination('/login', true, bookmark), bookmark);
  for (const path of ['/login', '/register']) {
    assert.equal(portalDestination(path, false, null), null);
    for (const next of [
      null,
      '//example.org',
      '/portal/invalid',
      bookmark + '/extra',
    ]) {
      assert.equal(portalDestination(path, true, next), '/portal');
    }
  }
  assert.equal(portalDestination('/portal', true, null), null);
});

test('forgot password is public and redirects signed-in users to the portal', () => {
  assert.equal(portalDestination('/forgot-password', false, null), null);
  assert.equal(portalDestination('/forgot-password', true, null), '/portal');
});

test('personal settings require a session and survive login', () => {
  assert.equal(
    portalDestination('/account', false, null),
    '/login?next=%2Faccount',
  );
  assert.equal(portalDestination('/login', true, '/account'), '/account');
  assert.equal(portalDestination('/account', true, null), null);
});
