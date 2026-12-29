import * as fc from 'fast-check';
import { describe, expect, test } from 'vitest';
import { dayOf } from './dates.js';
import { marksOf, zoomRange } from './draw/axis.js';

// The words of the marks between two days, { year, month, day } as a list.
const wordsOf = (from, to, zoom) =>
  marksOf({ from: dayOf(...from), to: dayOf(...to), zoom }).map(
    ({ words }) => words,
  );

describe('R11: the smallest step with room for its words', () => {
  test.each([
    // 88 pixels for days, and 72 for a month of 30 and a year of 365.
    [88, 'Jan 2'],
    [87, 'Jan 8'],
    [12.6, 'Jan 8'], // 7 x 12.6 = 88.2
    [12.5, 'Feb'], // 87.5
    [2.4, 'Feb'], // 30 x 2.4 = 72
    [2.39, 'Apr'],
    [0.8, 'Apr'], // 90 x 0.8 = 72
    [0.79, '2001'],
    [0.198, '2001'], // 365 x 0.198 = 72.3
    [0.197, '2002'], // 71.9
    [0.098, '2005'],
    [0.039, '2010'],
    [0.0197, '2025'],
    [0.0078, '2050'],
    [0.0039, '2100'],
    [0.00197, '2250'],
    [0.00078, '2500'],
    [0.00039, '3000'],
    // The largest there is.
    [0.00001, '3000'],
  ])('at %d pixels for a day, "%s" comes after 2000', (zoom, second) => {
    const [, mark] = marksOf({
      from: dayOf(2000, 1, 1),
      to: dayOf(zoom > 1 ? 2000 : 9999, 12, 31),
      zoom,
    });
    expect(mark.words).toBe(second);
  });
});

describe('DESIGN: which marks have the year', () => {
  test('of days: the first, and the first in each month', () => {
    // March 31 and 35 days later.
    expect(wordsOf([2027, 3, 31], [2027, 5, 5], 40)).toEqual([
      'Mar 31, 2027',
      'Apr 7, 2027',
      'Apr 14',
      'Apr 21',
      'Apr 28',
      'May 5, 2027',
    ]);
  });

  test('of months: the first, and each January', () => {
    expect(wordsOf([2026, 11, 1], [2027, 2, 1], 3)).toEqual([
      'Nov 2026',
      'Dec',
      'Jan 2027',
      'Feb',
    ]);
    // Not in the middle of a month.
    expect(wordsOf([2026, 11, 2], [2027, 2, 28], 3)).toEqual([
      'Dec 2026',
      'Jan 2027',
      'Feb',
    ]);
  });

  test('of three months, which start in January, April, July and October', () => {
    expect(wordsOf([2026, 2, 1], [2027, 4, 1], 1)).toEqual([
      'Apr 2026',
      'Jul',
      'Oct',
      'Jan 2027',
      'Apr',
    ]);
  });

  test('each knows its words with the year, for when the one before has no room', () => {
    const marks = marksOf({
      from: dayOf(2027, 3, 14),
      to: dayOf(2027, 3, 21),
      zoom: 40,
    });
    expect(marks.map(({ long }) => long)).toEqual([
      'Mar 14, 2027',
      'Mar 21, 2027',
    ]);
  });
});

test('years are round, and the first there is comes in front', () => {
  expect(wordsOf([1, 1, 1], [5, 12, 31], 0.2)).toEqual([
    '1',
    '2',
    '3',
    '4',
    '5',
  ]);
  expect(wordsOf([1, 1, 1], [300, 1, 1], 0.002)).toEqual([
    '1',
    '100',
    '200',
    '300',
  ]);
  expect(wordsOf([1801, 1, 1], [2000, 1, 1], 0.004)).toEqual([
    '1850',
    '1900',
    '1950',
    '2000',
  ]);
});

test('R11: a part of a drawing has the marks that all of it has there', () => {
  fc.assert(
    fc.property(
      fc.integer({ min: 1, max: 3_000_000 }),
      fc.constantFrom(40, 13, 3, 1, 0.2, 0.1, 0.04, 0.02),
      fc.integer({ min: 0, max: 100 }),
      fc.integer({ min: -20, max: 110 }),
      fc.integer({ min: 0, max: 60 }),
      (from, zoom, long, start, size) => {
        // Hundredths of about 5,000 pixels.
        const days = (part) => Math.round((part * 50) / zoom);
        const drawing = { from, to: from + days(long), zoom };
        const first = from + days(start);
        const last = Math.min(drawing.to, first + days(size));
        expect(marksOf(drawing, first, last)).toEqual(
          marksOf(drawing).filter(({ day }) => day >= first && day <= last),
        );
      },
    ),
  );
});

test('AC-29: from all of it in view to 40 pixels for a day', () => {
  expect(zoomRange(100, 1000)).toEqual({ least: 10, most: 40 });
  // A few days are never wider than that.
  expect(zoomRange(10, 1000)).toEqual({ least: 40, most: 40 });
  // As far as a browser can scroll: 16 million pixels.
  expect(zoomRange(1_600_000, 1000).most).toBe(10);
});
