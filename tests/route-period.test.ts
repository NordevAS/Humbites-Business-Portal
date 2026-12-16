import test from 'node:test';
import assert from 'node:assert/strict';
import { pickPeriod } from '../features/owner/route-period';

const from = '2027-01-31';
const start = { from, to: '' };
const stops = [{ from: '2027-02-04', to: '2027-02-08' }];

test('one day and month boundaries are inclusive', () => {
  assert.deepEqual(pickPeriod(start, 'to', from, stops), { from, to: from });
  assert.deepEqual(pickPeriod(start, 'to', '2027-02-03', stops), {
    from,
    to: '2027-02-03',
  });
});

test('reserved days and ranges spanning another stop are blocked', () => {
  assert.equal(pickPeriod(start, 'from', '2027-02-04', stops), null);
  assert.equal(pickPeriod(start, 'to', '2027-02-08', stops), null);
  assert.equal(pickPeriod(start, 'to', '2027-02-09', stops), null);
});

test('a date before the start begins a new selection', () => {
  assert.deepEqual(pickPeriod(start, 'to', '2027-01-30', stops), {
    from: '2027-01-30',
    to: '',
  });
});
