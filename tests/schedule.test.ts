import test from 'node:test';
import assert from 'node:assert/strict';
import {
  scheduleSchema,
  normalizeSchedule,
  effectiveScheduleDay,
  localInstants,
  schedulePreview,
  bookingWindowReasons,
  isRealDate,
} from '../lib/booking/schedule';
import type { ScheduleInput } from '../lib/booking/types';

const baseline = () => normalizeSchedule({ openingHours: [], closedDates: [] });
const only = (openingHours: ScheduleInput['openingHours']) => ({
  ...baseline(),
  openingHours,
});
test('weekly split shifts allow adjacent boundaries and reject overlap across midnight/week boundaries', () => {
  assert.equal(
    scheduleSchema.safeParse(
      only([
        { weekday: 1, startMinute: 600, endMinute: 720 },
        { weekday: 1, startMinute: 720, endMinute: 900 },
      ]),
    ).success,
    true,
  );
  assert.equal(
    scheduleSchema.safeParse(
      only([
        { weekday: 6, startMinute: 1320, endMinute: 1560 },
        { weekday: 0, startMinute: 60, endMinute: 180 },
      ]),
    ).success,
    false,
  );
  assert.equal(
    scheduleSchema.safeParse(
      only([{ weekday: 1, startMinute: 600, endMinute: 600 }]),
    ).success,
    false,
  );
  assert.equal(
    scheduleSchema.safeParse(
      only([{ weekday: 1, startMinute: 600, endMinute: 2041 }]),
    ).success,
    false,
  );
  const overnight = only([{ weekday: 5, startMinute: 1320, endMinute: 1560 }]);
  assert.deepEqual(effectiveScheduleDay(overnight, '2040-06-02').intervals, [
    { startMinute: 0, endMinute: 120 },
  ]);
  assert.deepEqual(effectiveScheduleDay(overnight, '2040-06-01').intervals, [
    { startMinute: 1320, endMinute: 1440 },
  ]);
});
test('dated overrides replace incoming carry; inclusive vacations and legacy closed dates have priority', () => {
  const schedule = {
    ...only([{ weekday: 5, startMinute: 1320, endMinute: 1560 }]),
    dateOverrides: [
      {
        date: '2040-06-02',
        closed: false,
        intervals: [{ startMinute: 600, endMinute: 720 }],
        label: 'Sommerdag',
      },
    ],
  };
  assert.deepEqual(effectiveScheduleDay(schedule, '2040-06-02').intervals, [
    { startMinute: 600, endMinute: 720 },
  ]);
  schedule.vacationRanges = [
    { from: '2040-06-01', to: '2040-06-02', label: 'Ferie' },
  ];
  assert.equal(effectiveScheduleDay(schedule, '2040-06-02').source, 'vacation');
  assert.equal(effectiveScheduleDay(schedule, '2040-06-02').closed, true);
  assert.equal(effectiveScheduleDay(schedule, '2040-06-03').source, 'weekly');
  schedule.vacationRanges = [];
  schedule.closedDates = ['2040-06-02'];
  assert.equal(
    effectiveScheduleDay(schedule, '2040-06-02').source,
    'closed-date',
  );
});
test('real dates, duplicate exceptions, vacation overlap and override overnight overlap are validated', () => {
  assert.equal(isRealDate('2040-02-29'), true);
  assert.equal(isRealDate('2041-02-29'), false);
  assert.equal(
    scheduleSchema.safeParse({ ...baseline(), closedDates: ['2040-02-30'] })
      .success,
    false,
  );
  assert.equal(
    scheduleSchema.safeParse({
      ...baseline(),
      vacationRanges: [{ from: '2040-06-02', to: '2040-06-01' }],
    }).success,
    false,
  );
  assert.equal(
    scheduleSchema.safeParse({
      ...baseline(),
      vacationRanges: [
        { from: '2040-06-01', to: '2040-06-03' },
        { from: '2040-06-03', to: '2040-06-05' },
      ],
    }).success,
    false,
  );
  const override = { date: '2040-06-01', closed: true, intervals: [] };
  assert.equal(
    scheduleSchema.safeParse({
      ...baseline(),
      dateOverrides: [override, override],
    }).success,
    false,
  );
  assert.equal(
    scheduleSchema.safeParse({
      ...baseline(),
      dateOverrides: [
        { ...override, intervals: [{ startMinute: 600, endMinute: 720 }] },
      ],
    }).success,
    false,
  );
  assert.equal(
    scheduleSchema.safeParse({
      ...only([{ weekday: 6, startMinute: 60, endMinute: 180 }]),
      dateOverrides: [
        {
          date: '2040-06-01',
          closed: false,
          intervals: [{ startMinute: 1320, endMinute: 1560 }],
        },
      ],
    }).success,
    false,
  );
});
test('Oslo DST skips nonexistent times and repeats ambiguous local times', () => {
  assert.equal(localInstants('2027-03-28', 150).length, 0);
  assert.equal(localInstants('2027-10-31', 150).length, 2);
});
test('preview next opening uses Oslo boundaries including DST gaps and repeated opening times', () => {
  const spring = schedulePreview(
    only([{ weekday: 0, startMinute: 150, endMinute: 240 }]),
    '2027-03',
    true,
    new Date('2027-03-28T00:50:00Z'),
  );
  assert.equal(spring.nextOpening?.startsAt, '2027-03-28T01:00:00.000Z');
  assert.equal(spring.nextOpening?.minute, 180);
  const autumn = schedulePreview(
    only([{ weekday: 0, startMinute: 135, endMinute: 150 }]),
    '2027-10',
    true,
    new Date('2027-10-31T00:40:00Z'),
  );
  assert.equal(autumn.nextOpening?.startsAt, '2027-10-31T01:15:00.000Z');
  assert.equal(
    schedulePreview(baseline(), '2040-06', false, new Date('2040-06-01T10:00Z'))
      .nextOpening,
    null,
  );
  assert.equal(
    schedulePreview(only([]), '2040-06', true, new Date('2040-06-01T10:00Z'))
      .nextOpening,
    null,
  );
});
test('lead time and inclusive calendar-day horizon default to unchanged legacy behavior', () => {
  const parsed = baseline();
  assert.equal(parsed.minimumNoticeHours, 0);
  assert.equal(parsed.maximumAdvanceDays, null);
  const schedule = {
    ...baseline(),
    minimumNoticeHours: 12,
    maximumAdvanceDays: 2,
  };
  const now = new Date('2040-06-01T08:00:00Z');
  assert.deepEqual(
    bookingWindowReasons(schedule, new Date('2040-06-01T19:59:00Z'), now),
    ['MINIMUM_NOTICE'],
  );
  assert.deepEqual(
    bookingWindowReasons(schedule, new Date('2040-06-01T20:00:00Z'), now),
    [],
  );
  assert.deepEqual(
    bookingWindowReasons(schedule, new Date('2040-06-03T21:59:00Z'), now),
    [],
  );
  assert.deepEqual(
    bookingWindowReasons(schedule, new Date('2040-06-03T22:00:00Z'), now),
    ['MAXIMUM_ADVANCE'],
  );
});
