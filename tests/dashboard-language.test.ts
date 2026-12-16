import assert from 'node:assert/strict';
import test from 'node:test';
import english from '../features/owner/i18n/en.json';
import { translator } from '../features/owner/i18n/translate';
import { inboxLabel, inboxTabs, type InboxTab } from '../lib/booking/inbox';
import { rule } from '../features/owner/menu-builder';
import { displayDate } from '../features/owner/schedule-helpers';
import { calendarTime } from '../features/owner/calendar-bookings';
import { formatNok } from '../domain';

const en = translator('en');
const nb = translator('nb');

test('translations preserve placeholders and Norwegian source text', () => {
  const placeholders = (value: string) => value.match(/\{\d+\}/g)?.sort() ?? [];
  for (const [key, value] of Object.entries(english)) {
    assert.ok(value.trim(), key);
    assert.equal(nb(key), key);
    assert.deepEqual(placeholders(value), placeholders(key), key);
  }
  assert.equal(en('Slette «{0}»?', 'Meny {1} $&'), 'Delete “Meny {1} $&”?');
  assert.equal(en('Unknown message'), 'Unknown message');
});
test('all inbox states and tab labels have English translations', () => {
  for (const key of Object.keys(inboxTabs) as InboxTab[]) {
    assert.notEqual(en(key), key);
    assert.notEqual(en(inboxLabel(key)), inboxLabel(key));
  }
  assert.equal(en(inboxLabel('Betalt')), 'Upcoming');
  assert.equal(en('Betalt'), 'Paid');
});
test('date and money formatting keep Oslo time and NOK', () => {
  assert.equal(displayDate('2026-12-19', undefined, 'en-GB'), '19 December');
  assert.match(displayDate('2026-12-19'), /desember/);
  assert.match(
    calendarTime(
      Date.parse('2026-12-19T23:00Z'),
      Date.parse('2026-12-20T00:00Z'),
      'en-GB',
    ),
    /20 Dec 00:00–01:00/,
  );
  assert.match(formatNok(123456, 'en-GB'), /NOK\s*1,234\.56/);
});
test('choice rules use the portal language independently of menu content', () => {
  const group = { type: 'quantity', min: 1, max: 3 } as const;
  assert.equal(rule(group), 'Velg 1–3 totalt');
  assert.equal(rule(group, en), 'Choose 1–3 total');
});
