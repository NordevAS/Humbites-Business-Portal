import test from 'node:test';
import assert from 'node:assert/strict';
import {
  businessPhone,
  countryFor,
  splitInternational,
} from '../features/owner/business-phone';

test('phone accepts national numbers, spaces and pasted international numbers', () => {
  assert.equal(businessPhone('+47', '912 34 567', 'NO'), '+4791234567');
  assert.equal(businessPhone('+46', '070 123 45 67', 'SE'), '+46701234567');
  assert.equal(businessPhone('+1', '202 555 0123', 'US'), '+12025550123');
  assert.deepEqual(splitInternational('+47 912 34 567'), {
    country: 'NO',
    national: '91234567',
  });
  assert.deepEqual(splitInternational('00 46 70 123 45 67'), {
    country: 'SE',
    national: '701234567',
  });
  assert.equal(countryFor('+1', 'CA'), 'CA');
  assert.equal(countryFor('+1', 'NO'), 'US');
});
test('invalid prefixes, lengths, country codes and letters cannot be submitted', () => {
  for (const value of [
    '12345678',
    '91234',
    '912345678',
    '912ABC34567',
    'not a phone',
    '4791234567',
  ])
    assert.equal(businessPhone('+47', value, 'NO'), undefined);
  assert.equal(businessPhone('+999', '91234567', 'NO'), undefined);
});
