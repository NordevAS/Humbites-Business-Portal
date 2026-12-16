import test from 'node:test';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { ownerStatus } from '../lib/booking/owner-status';
import { BookingPanel } from '../features/owner/BookingPanel';
import type { BookingRecord } from '../lib/booking/types';

import { LanguageContext } from '../features/owner/i18n/Language';

function panel(
  status: BookingRecord['status'],
  threadId?: number,
  language: 'nb' | 'en' = 'nb',
) {
  const booking: BookingRecord = {
    foodtruckId: '7',
    businessId: '9',
    foodtruckName: 'Test',
    startsAt: '2099-12-21T11:00:00Z',
    endsAt: '2099-12-21T13:00:00Z',
    createdAt: '2026-12-01T10:00:00Z',
    updatedAt: '2026-12-01T10:00:00Z',
    status,
    threadId,
    id: 'b1',
    contact: {
      customerType: 'business',
      companyName: 'Eksempel AS',
      name: 'Ada',
      phone: '+47 12345678',
      email: 'ada@example.org',
    },
    event: {
      date: '2099-12-21',
      startTime: '12:00',
      durationHours: 2,
      notes: '',
      location: {
        label: 'Torvet',
        source: 'manual',
        coordinates: { latitude: 63, longitude: 10 },
      },
      guestCount: 3,
    },
    quote: {
      currency: 'NOK',
      subtotalMinor: 15000,
      transportFeeMinor: 0,
      portionCount: 3,
      isDemo: true,
      lines: [],
      totalMinor: 15000,
    },
  };
  return renderToStaticMarkup(
    createElement(
      LanguageContext.Provider,
      { value: { language, change: () => {} } },
      createElement(BookingPanel, {
        booking,
        displayStatus: ownerStatus(booking),
        time: '12:00–14:00',
        busy: false,
        close: () => {},
        message: () => {},
        decide: async () => {},
        inspectPayment: async () => {},
      }),
    ),
  );
}

test('calendar panel shows the contact and only offers portal chat with a linked thread', () => {
  const html = panel('ACCEPTED', 42);
  for (const text of [
    'Eksempel AS',
    'Ada',
    'Torvet',
    '3 gjester',
    'sms:+4712345678',
    'mailto:ada@example.org',
    'Send melding',
    'Avlys booking',
    'Betalingsstatus',
  ])
    assert.ok(html.includes(text), text);
  assert.doesNotMatch(html, /Godkjenn|Avslå/);
  assert.doesNotMatch(panel('ACCEPTED'), /Send melding/);
});
test('pending bookings can be decided and terminal bookings have no status actions', () => {
  assert.match(panel('PENDING'), /Ubesvart.*Godkjenn.*Avslå/);
  assert.doesNotMatch(panel('PENDING'), /Avlys booking/);
  for (const status of ['CANCELLED', 'DECLINED'] as const)
    assert.doesNotMatch(panel(status), /Godkjenn|Avslå<|Avlys booking/);
});

test('order summary keeps the total visible and the reference inside the disclosure', () => {
  const html = panel('ACCEPTED');
  assert.match(
    html,
    /<details><summary>.*Bestilling.*150.*kr.*agenda-toggle.*<\/summary>.*Referanse b1.*<\/details>/,
  );
});

test('English panel preserves customer details and available booking actions', () => {
  const html = panel('ACCEPTED', 42, 'en');
  for (const text of [
    'Eksempel AS',
    'Torvet',
    '3 guests',
    'Send message',
    'Cancel booking',
    'Payment status',
    'Reference b1',
    'NOK',
  ])
    assert.ok(html.includes(text), text);
  assert.doesNotMatch(html, /Godkjenn|Avslå|Avlys booking|Accept<|Decline</);
  assert.match(
    panel('PENDING', undefined, 'en'),
    /Unanswered.*Accept.*Decline/,
  );
  assert.doesNotMatch(
    panel('CANCELLED', undefined, 'en'),
    /Accept<|Decline<|Cancel booking/,
  );
});
