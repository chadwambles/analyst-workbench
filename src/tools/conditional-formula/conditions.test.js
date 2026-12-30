import { describe, expect, test } from 'vitest';
import { conditionProblem, daysOf, isFor, shiftDate } from './conditions.js';

const column = (kind) => ({ id: 'c1', name: 'Total', kind, cell: 'A2' });
const problemOf = (kind, op, a = '', b = '') =>
  conditionProblem(column(kind), op, a, b);
const expectProblem = (problem) => {
  expect(problem).toEqual(expect.any(String));
  expect(problem.trim()).not.toBe('');
};

const EVERY_KIND = ['any', 'is', 'not', 'blank', 'filled'];
const WITH_SIZE = ['under', 'most', 'over', 'least', 'between'];

describe('AC-6: the conditions for each kind', () => {
  test.each(['number', 'date'])('a %s has all of them', (kind) => {
    for (const op of [...EVERY_KIND, ...WITH_SIZE])
      expect(isFor(kind, op), op).toBe(true);
  });

  test.each(EVERY_KIND)('a text has "%s"', (op) => {
    expect(isFor('text', op)).toBe(true);
  });

  test.each(WITH_SIZE)('a text does not have "%s"', (op) => {
    expect(isFor('text', op)).toBe(false);
  });
});

describe('R8: a number', () => {
  test.each(['0', '100', '1200.50', '0.10', '-5', '-0.5', '1000000'])(
    '%s is fine',
    (value) => {
      expect(problemOf('number', 'under', value)).toBeNull();
    },
  );

  test.each([
    ['nothing', ''],
    ['only spaces', '   '],
    ['a dollar and a comma', '$1,200'],
    ['a dollar', '$1200'],
    ['a euro', '€5'],
    ['a comma for thousands', '1,200'],
    ['a comma for decimals', '1,5'],
    ['a percent sign', '10%'],
    ['a word', 'many'],
    ['a number and a word', '100 boxes'],
    ['two points', '1.2.3'],
    ['two minus signs', '--5'],
    ['a formula', '=5'],
    ['a number for programmers', '0x10'],
    ['a word that code reads as a number', 'Infinity'],
    ['an emoji', '🙂'],
  ])('%s is refused', (_, value) => {
    expectProblem(problemOf('number', 'under', value));
  });

  test('AC-8: "$1,200" says how to write it', () => {
    expect(problemOf('number', 'under', '$1,200')).toMatch(/1200/);
  });

  test('a percent says what the cell holds', () => {
    expect(problemOf('number', 'under', '10%')).toContain(
      'Write 0.10 for 10%, because that is what the cell holds.',
    );
  });
});

describe('R8: a date', () => {
  test.each([
    '2027-03-04',
    '2028-02-29',
    '2000-02-29',
    '1900-01-01',
    '9999-12-31',
  ])('%s is fine', (value) => {
    expect(problemOf('date', 'is', value)).toBeNull();
  });

  test.each([
    ['nothing', ''],
    ['only spaces', '   '],
    ['a year before 1900', '1850-05-01'],
    ['the last day before 1900', '1899-12-31'],
    ['29 February in another year', '2027-02-29'],
    ['29 February in 2100', '2100-02-29'],
    ['31 April', '2027-04-31'],
    ['month 13', '2027-13-01'],
    ['month 0', '2027-00-10'],
    ['day 0', '2027-03-00'],
    ['an order that can be two dates', '04/03/2027'],
    ['a year of five numbers', '10000-01-01'],
    ['a number', '46450'],
  ])('%s is refused', (_, value) => {
    expectProblem(problemOf('date', 'is', value));
  });

  test('AC-8: "Marhc 3" says how to write it', () => {
    expect(problemOf('date', 'under', 'Marhc 3')).toContain(
      `"Marhc 3" isn't a date. Write it as 2027-03-03.`,
    );
  });
});

describe('R8: a text', () => {
  test.each([
    ['a word', 'North'],
    ['a space at the end', 'North '],
    ['accents', 'Zürich'],
    ['an emoji', '🙂'],
    ['a formula', '=1+1'],
    ['signs', '*?~<>"'],
    ['what a number would refuse', '$1,200'],
    ['80 characters without a space', 'a'.repeat(80)],
  ])('%s is fine', (_, value) => {
    expect(problemOf('text', 'is', value)).toBeNull();
    expect(problemOf('text', 'not', value)).toBeNull();
  });

  test.each([
    ['nothing', ''],
    ['only spaces', '   '],
  ])('%s is refused', (_, value) => {
    expectProblem(problemOf('text', 'is', value));
    expectProblem(problemOf('text', 'not', value));
  });
});

describe('between', () => {
  test.each([
    ['two numbers', 'number', '100', '500'],
    ['the same number twice', 'number', '5', '5'],
    ['two dates', 'date', '2027-03-01', '2027-03-31'],
    // That is a rule that never counts (R10), not an unfinished one.
    ['the end before the start', 'number', '10', '5'],
    ['the last day before the first', 'date', '2027-03-31', '2027-03-01'],
  ])('%s is fine', (_, kind, a, b) => {
    expect(problemOf(kind, 'between', a, b)).toBeNull();
  });

  test.each([
    ['no end', 'number', '100', ''],
    ['no start', 'number', '', '500'],
    ['an end that is no number', 'number', '100', '5OO'],
    ['a start that is no number', 'number', '1,000', '5000'],
    ['an end that is no date', 'date', '2027-03-01', '2027-02-30'],
    ['no last day', 'date', '2027-03-01', ' '],
  ])('%s is refused', (_, kind, a, b) => {
    expectProblem(problemOf(kind, 'between', a, b));
  });
});

test.each(['any', 'blank', 'filled'])('"%s" needs no value', (op) => {
  for (const kind of ['number', 'date', 'text']) {
    expect(problemOf(kind, op)).toBeNull();
    // What was typed for another condition stays, and makes no difference.
    expect(problemOf(kind, op, 'what was there', 'and there')).toBeNull();
  }
});

describe('dates as Excel counts them', () => {
  test.each([
    ['2027-03-04', 46450],
    ['2027-03-05', 46451],
    ['2000-01-01', 36526],
    // 46450 + 27 days left in March + 275 from April to December + 31 + 29.
    ['2028-02-29', 46812],
    ['9999-12-31', 2958465],
    // Excel has a 29 February 1900, as day 60, that never was.
    ['1900-01-01', 1],
    ['1900-02-28', 59],
    ['1900-03-01', 61],
  ])('%s is day %i', (date, days) => {
    expect(daysOf(date)).toBe(days);
  });

  test.each([
    ['2027-03-04', 1, '2027-03-05'],
    ['2027-03-04', 0, '2027-03-04'],
    ['2027-03-04', -1, '2027-03-03'],
    ['2027-03-31', 1, '2027-04-01'],
    ['2027-12-31', 1, '2028-01-01'],
    ['2028-01-01', -1, '2027-12-31'],
    ['2027-02-28', 1, '2027-03-01'],
    ['2028-02-28', 1, '2028-02-29'],
    ['2028-03-01', -1, '2028-02-29'],
    ['2100-02-28', 1, '2100-03-01'],
    // The clock changes on these days in much of Europe and America.
    ['2027-03-28', 1, '2027-03-29'],
    ['2027-11-07', 1, '2027-11-08'],
  ])('%s and %i is %s', (date, days, shifted) => {
    expect(shiftDate(date, days)).toBe(shifted);
  });
});
