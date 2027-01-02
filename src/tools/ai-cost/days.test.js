import { afterEach, describe, expect, test, vi } from 'vitest';
import { daysBetween, dayInWords, dayOfToday, isDay } from './days.js';

afterEach(() => {
  vi.useRealTimers();
});

describe('what a day is', () => {
  test.each(['2027-01-02', ' 2027-01-02 ', '2028-02-29', '2026-12-31'])(
    '"%s" is a day',
    (day) => {
      expect(isDay(day)).toBe(true);
    },
  );

  test.each([
    '',
    '   ',
    'yesterday',
    '2027-02-30',
    '2027-02-29',
    '2027-13-01',
    '2027-00-10',
    '2027-1-2',
    '02-01-2027',
    '2 January 2027',
    '2027-01-02T10:00:00Z',
    'x2027-01-02',
  ])('"%s" is no day', (day) => {
    expect(isDay(day)).toBe(false);
  });
});

test.each([
  ['2027-01-02', '2027-04-16', 104],
  // The clock changes in between, in many countries.
  ['2027-03-20', '2027-03-30', 10],
  ['2027-01-10', '2027-01-12', 2],
  ['2027-01-12', '2027-01-10', -2],
])('from %s to %s is %d days', (day, today, days) => {
  expect(daysBetween(day, today)).toBe(days);
});

test('today is the day where the visitor is, also just before midnight', () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2027, 2, 4, 23, 59));
  expect(dayOfToday()).toBe('2027-03-04');
  vi.setSystemTime(new Date(2027, 2, 5, 0, 1));
  expect(dayOfToday()).toBe('2027-03-05');
});

describe('R3: a day in words', () => {
  test('without the year, when that is this one', () => {
    expect(dayInWords('2027-01-02', '2027-04-16')).toBe('2 January');
    expect(dayInWords(' 2027-01-02 ', '2027-04-16')).toBe('2 January');
  });
  test('with the year, when that is another one', () => {
    expect(dayInWords('2026-12-31', '2027-04-16')).toBe('31 December 2026');
  });
});
