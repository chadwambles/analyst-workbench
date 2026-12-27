import * as fc from 'fast-check';
import { describe, expect, test } from 'vitest';
import {
  dateOfDay,
  dateWords,
  dayOf,
  firstDay,
  hasYear,
  lastDay,
  readDate,
  whenWords,
} from './dates.js';

const ok = (year, month = 0, day = 0) => ({ status: 'ok', year, month, day });

describe('AC-9, R7: what is typed is read as the table says', () => {
  test.each([
    ['2027', ok(2027)],
    ['March 2027', ok(2027, 3)],
    ['Mar 2027', ok(2027, 3)],
    ['2027-03', ok(2027, 3)],
    ['3/2027', ok(2027, 3)],
    ['March 14, 2027', ok(2027, 3, 14)],
    ['14 March 2027', ok(2027, 3, 14)],
    ['Mar 14 2027', ok(2027, 3, 14)],
    ['2027-03-14', ok(2027, 3, 14)],
    ['3/14/2027', ok(2027, 3, 14)],
    ['14/3/2027', ok(2027, 3, 14)],
    ['4/4/2027', ok(2027, 4, 4)],
  ])('%s', (typed, date) => {
    expect(readDate(typed)).toEqual(date);
  });

  test.each([
    ['letter case', 'MARCH 14, 2027', ok(2027, 3, 14)],
    ['letter case', 'mar 2027', ok(2027, 3)],
    ['a comma after the month', 'March, 2027', ok(2027, 3)],
    ['no comma', 'March 14 2027', ok(2027, 3, 14)],
    ['a comma after the day first', '14 March, 2027', ok(2027, 3, 14)],
    ['st', 'March 1st, 2027', ok(2027, 3, 1)],
    ['nd', 'March 2nd, 2027', ok(2027, 3, 2)],
    ['rd', '3rd March 2027', ok(2027, 3, 3)],
    ['th', '14th march 2027', ok(2027, 3, 14)],
    ['spaces around it', '  2027 ', ok(2027)],
    ['spaces around it', '\tMarch 2027  ', ok(2027, 3)],
  ])('%s makes no difference: %j', (_, typed, date) => {
    expect(readDate(typed)).toEqual(date);
  });

  test.each([
    ['January', 'Jan', 1],
    ['February', 'Feb', 2],
    ['March', 'Mar', 3],
    ['April', 'Apr', 4],
    ['May', 'May', 5],
    ['June', 'Jun', 6],
    ['July', 'Jul', 7],
    ['August', 'Aug', 8],
    ['September', 'Sep', 9],
    ['October', 'Oct', 10],
    ['November', 'Nov', 11],
    ['December', 'Dec', 12],
  ])('%s and %s are month %i', (full, short, month) => {
    expect(readDate(`${full} 2027`)).toEqual(ok(2027, month));
    expect(readDate(`${short} 5, 2027`)).toEqual(ok(2027, month, 5));
  });

  test.each(['', ' ', ' \n\t '])('%j is empty', (typed) => {
    expect(readDate(typed)).toEqual({ status: 'empty' });
  });
});

test('AC-11: 3/4/2027 has two readings, the month first', () => {
  expect(readDate('3/4/2027')).toEqual({
    status: 'either',
    options: [ok(2027, 3, 4), ok(2027, 4, 3)],
  });
});

test.each([
  // 12 can be a month, and 13 can't.
  ['12/11/2027', 'either'],
  ['12/13/2027', 'ok'],
  ['13/12/2027', 'ok'],
])('AC-11: %s is "%s"', (typed, status) => {
  expect(readDate(typed).status).toBe(status);
});

describe('AC-10, R7: a date that does not exist', () => {
  test.each([
    'February 30, 2027',
    '30 February 2027',
    '2027-02-30',
    '2/30/2027',
    '30/2/2027',
    '2027-13',
    'March 0, 2027',
    'March 32, 2027',
    'April 31, 2027',
    '31 Apr 2027',
  ])('%s', (typed) => {
    expect(readDate(typed)).toEqual({ status: 'impossible' });
  });

  test.each([
    ['February 28, 2027', 'ok'],
    ['February 29, 2027', 'impossible'],
    ['February 29, 2028', 'ok'],
    ['2/29/2028', 'ok'],
    ['2/29/2027', 'impossible'],
    // By 100 is no leap year, and by 400 is. For every year, also before 1582.
    ['February 29, 1900', 'impossible'],
    ['February 29, 2000', 'ok'],
    ['February 29, 1500', 'impossible'],
    ['February 29, 1200', 'ok'],
  ])('%s is "%s"', (typed, status) => {
    expect(readDate(typed).status).toBe(status);
  });
});

describe('R7: years', () => {
  test.each([
    ['1', ok(1)],
    ['27', ok(27)],
    ['850', ok(850)],
    ['9999', ok(9999)],
    ['March 850', ok(850, 3)],
    ['December 31, 9999', ok(9999, 12, 31)],
  ])('%s is read', (typed, date) => {
    expect(readDate(typed)).toEqual(date);
  });

  test.each(['10000', '3/14/850', '3/850', '850-03', '850-03-14'])(
    '%s is not a date here',
    (typed) => {
      expect(readDate(typed).status).not.toBe('ok');
    },
  );

  test.each([
    '0',
    '-5',
    '-500',
    '500 B.C.',
    '500 BC',
    '44 b.c.',
    'March 44 BC',
    'Some time in 500 BC',
  ])('%s is before the year 1', (typed) => {
    expect(readDate(typed)).toEqual({ status: 'early' });
  });
});

test.each([
  'soon',
  'Q3',
  'Mar 27',
  'next year',
  'March',
  '14 March',
  'Launch 2027',
  'm\u00e4rz 2027',
  '=1+1',
  '@home',
  '\u{1F680}',
  'x'.repeat(40),
])('AC-12, R7: %j is not a date', (typed) => {
  expect(readDate(typed)).toEqual({ status: 'unknown' });
});

describe('the numbers of days', () => {
  test.each([
    [1, 1, 1, 1],
    [1, 12, 31, 365],
    [2, 1, 1, 366],
    // Three years of 365, then 31 + 29.
    [4, 2, 29, 1155],
    // 4 x 365 + 1 leap day, and the next.
    [5, 1, 1, 1462],
    // 1999 x 365 + 499 - 19 + 4 leap days, and the next.
    [2000, 1, 1, 730120],
    // 2026 x 365 + 506 - 20 + 5 leap days, and the next.
    [2027, 1, 1, 739982],
    // 31 + 28 + 13 days later.
    [2027, 3, 14, 740054],
    // 9999 x 365 + 2499 - 99 + 24.
    [9999, 12, 31, 3652059],
  ])('%i-%i-%i is day %i', (year, month, day, number) => {
    expect(dayOf(year, month, day)).toBe(number);
    expect(dateOfDay(number)).toEqual(ok(year, month, day));
  });

  test.each([
    // January 1 is 739982. A year of 365 days.
    ['2027', ok(2027), 739982, 740346],
    ['a leap year', ok(2028), 740347, 740712],
    // 31 + 28 = 59 days after January 1, and 31 days long.
    ['March 2027', ok(2027, 3), 740041, 740071],
    ['February 2028', ok(2028, 2), 740378, 740406],
    ['December 2027', ok(2027, 12), 740316, 740346],
    ['a day', ok(2027, 3, 14), 740054, 740054],
  ])('AC-9: %s covers all its days', (_, date, first, last) => {
    expect(firstDay(date)).toBe(first);
    expect(lastDay(date)).toBe(last);
  });

  test('each day has its own number, as the calendar counts them', () => {
    const start = Date.UTC(2027, 0, 1);
    fc.assert(
      // From the year 1000 to 9999.
      fc.property(fc.integer({ min: 364878, max: 3652059 }), (number) => {
        const date = new Date(start + (number - 739982) * 86_400_000);
        const parts = [
          date.getUTCFullYear(),
          date.getUTCMonth() + 1,
          date.getUTCDate(),
        ];
        expect(dateOfDay(number)).toEqual(ok(...parts));
        expect(dayOf(...parts)).toBe(number);
      }),
    );
  });
});

describe('AC-9: a date in words', () => {
  test.each([
    ['2027', '2027'],
    ['3/2027', 'March 2027'],
    ['3/14/2027', 'March 14, 2027'],
    ['14th mar 2027', 'March 14, 2027'],
    ['2027-09-01', 'September 1, 2027'],
    ['850', '850'],
  ])('%s shows as "%s"', (typed, words) => {
    expect(dateWords(readDate(typed))).toBe(words);
  });

  test('is never more exact than what was given, and reads back the same', () => {
    const date = fc
      .record({
        // "March 27" could be a day, so the years start at 100.
        year: fc.integer({ min: 100, max: 9999 }),
        month: fc.integer({ min: 0, max: 12 }),
        day: fc.integer({ min: 0, max: 28 }),
      })
      .map(({ year, month, day }) => ok(year, month, month && day));
    fc.assert(
      fc.property(date, (one) => {
        expect(readDate(dateWords(one))).toEqual(one);
      }),
    );
  });
});

test.each(['March 14, 45', 'January 5, 1', '5 January 45'])(
  '"%s" is not read, because it could stand for another year',
  (typed) => expect(readDate(typed).status).toBe('unknown'),
);

test.each([
  ['spaces in between', 'March   14,  2027', ok(2027, 3, 14)],
  ['the year 0', 'March 0000', { status: 'early' }],
  ['the year 0', '0000-03-14', { status: 'early' }],
  ['a minus and a whole date', '-500-03-15', { status: 'early' }],
  ['a minus in front of something else', '-5 days', { status: 'unknown' }],
  ['no space', '500BC', { status: 'early' }],
  ['the other way to say it', '500 BCE', { status: 'early' }],
  ['the other way to say it', 'March 500 b.c.e.', { status: 'early' }],
  ['other letters after a number', 'Room 5 BCD', { status: 'unknown' }],
])('R7: %s: %j', (_, typed, date) => {
  expect(readDate(typed)).toEqual(date);
});

test('R7: a year under 100 has four digits next to a month, so it is never a day', () => {
  expect(dateWords(ok(27))).toBe('27');
  expect(dateWords(ok(27, 3))).toBe('March 0027');
  expect(dateWords(ok(99, 3, 14))).toBe('March 14, 0099');
  expect(dateWords(ok(100, 3))).toBe('March 100');
  expect(readDate('March 0027')).toEqual(ok(27, 3));
});

test('a day is "on", and a month or a year is "in"', () => {
  expect(whenWords(ok(2027, 3, 14))).toBe('on March 14, 2027');
  expect(whenWords(ok(2027, 3))).toBe('in March 2027');
  expect(whenWords(ok(2027))).toBe('in 2027');
});

// The callout asks for a year only when there is none.
test.each([
  ['14.3.2027', true],
  ['March 14, 45', true],
  ['March 14 45', true],
  ['14 March 45', true],
  ['  5 January, 45  ', true],
  ['soon', false],
  ['Q3', false],
  ['Mar 27', false],
  ['week 12', false],
  // A day and a time.
  ['March 14 10:30', false],
])('whether there is a year in "%s": %s', (typed, expected) => {
  expect(hasYear(typed)).toBe(expected);
});
