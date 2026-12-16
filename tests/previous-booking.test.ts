import test from 'node:test';
import assert from 'node:assert/strict';
import { previousBooking } from '../features/owner/previous-booking';

const current = {
  id: 'now',
  businessId: '1',
  foodtruckId: '2',
  startsAt: '2026-10-25T12:00:00+01:00',
};
const prior = {
  ...current,
  id: 'prior',
  status: 'ACCEPTED' as const,
  endsAt: '2026-10-24T13:00:00+02:00',
};
test('includes exactly 24 elapsed hours across daylight saving and excludes older bookings', () => {
  assert.equal(previousBooking(current, [prior]), prior);
  assert.equal(
    previousBooking(current, [
      { ...prior, endsAt: '2026-10-24T12:59:59+02:00' },
    ]),
    undefined,
  );
});
test('picks the latest finished accepted booking for the same business and truck regardless of order', () => {
  const latest = { ...prior, id: 'latest', endsAt: current.startsAt };
  assert.equal(previousBooking(current, [latest, prior]), latest);
  assert.equal(
    previousBooking(current, [
      prior,
      { ...latest, id: 'now' },
      { ...latest, status: 'PENDING' },
      { ...latest, status: 'CANCELLED' },
      { ...latest, status: 'DECLINED' },
      { ...latest, foodtruckId: 'x' },
      { ...latest, businessId: 'x' },
      { ...latest, endsAt: '2026-10-25T12:01:00+01:00' },
    ]),
    prior,
  );
});
