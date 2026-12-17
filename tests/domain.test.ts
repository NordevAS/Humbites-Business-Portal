import test from 'node:test';
import assert from 'node:assert/strict';
import { formatNok, isCoordinates } from '../domain';

test('coordinates require finite longitude and latitude within map bounds', () => {
  assert.equal(isCoordinates({ longitude: 180, latitude: -90 }), true);
  assert.equal(isCoordinates({ longitude: Infinity, latitude: 60 }), false);
  assert.equal(isCoordinates({ longitude: 10, latitude: 91 }), false);
  assert.equal(isCoordinates({ longitude: 181, latitude: 60 }), false);
});
test('NOK formatting rejects negative, fractional and unsafe minor units', () => {
  for (const amount of [-1, 0.5, Number.MAX_SAFE_INTEGER + 1])
    assert.throws(() => formatNok(amount), RangeError);
  assert.match(formatNok(12345), /123,45/);
});
