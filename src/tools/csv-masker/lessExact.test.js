import { expect, test } from 'vitest';
import { lessExact } from './lessExact.js';

test.each([
  ['year', ['2027-05-03'], ['2027']],
  ['year', ['3 May 2027', 'May 3, 2027'], ['2027', '2027']],
  ['year', ['3/4/2027', '25/3/2027'], ['2027', '2027']],
  ['year', ['1990-01-02 10:30'], ['1990']],
  // 29 February is only there in a leap year.
  ['year', ['2028-02-29', '2027-02-29'], ['2028', null]],
  // The year needs four digits.
  ['year', ['3/4/27', '3 May 27'], [null, null]],
  ['year', ['', '  ', 'soon', 'n/a'], ['', '', null, null]],

  ['month', ['2027-05-03', '3 May 2027'], ['2027-05', '2027-05']],
  ['month', ['25/3/2027'], ['2027-03']],
  ['month', ['3/25/2027'], ['2027-03']],
  // The other dates tell which one is the month.
  ['month', ['3/4/2027', '25/3/2027'], ['2027-04', '2027-03']],
  ['month', ['3/4/2027', '3/25/2027'], ['2027-03', '2027-03']],
  ['month', ['0987-05-03'], ['0987-05']],
  // Nothing tells.
  ['month', ['3/4/2027', '5/6/2027'], [null, null]],
  ['month', ['3/4/2027', '2027-05-03'], [null, '2027-05']],
  // They say different things.
  [
    'month',
    ['3/4/2027', '25/3/2027', '3/25/2027'],
    [null, '2027-03', '2027-03'],
  ],
  // The same in either order.
  ['month', ['4/4/2027'], ['2027-04']],
  ['month', ['', '3/4/27', '2027-13-01'], ['', null, null]],

  ['tens', ['34', '30', '9', '0'], ['30', '30', '0', '0']],
  ['tens', ['34.9', '12,5'], ['30', '10']],
  // Down is away from 0 for less than zero.
  ['tens', ['-34', '-30', '(34)'], ['-40', '-30', '-40']],
  ['tens', ['$34', '34%', '34 \u20AC'], ['30', '30', '30']],
  // 12.000 is twelve, until another number has a decimal comma.
  ['tens', ['12.000'], ['10']],
  ['tens', ['12.000', '3,5'], ['12000', '0']],
  // One with a decimal point as well, so nothing tells.
  ['tens', ['12.000', '3,5', '1.5'], ['10', '0', '0']],
  ['tens', ['123456789012345'], ['123456789012340']],
  ['tens', ['1234567890123456'], [null]],
  [
    'tens',
    ['', 'many', 'n/a', '10-20', '2027-05-03', '34 years'],
    ['', null, null, null, null, null],
  ],
  ['hundreds', ['1,234', '99', '100'], ['1200', '0', '100']],
  ['thousands', ['1,234', '999', '1.234,56'], ['1000', '0', '1000']],
  ['thousands', ['1,234,567', '-1'], ['1234000', '-1000']],

  ['start', ['10115', '1234', '123', '12'], ['101', '123', null, null]],
  ['start', [' 10115 ', ' 123 '], ['101', null]],
  ['start', ['', 'K\u00F6ln'], ['', 'K\u00F6l']],
  // The first of these three characters takes two places in the memory.
  ['start', ['\u{20BB7}\u91CE\u5BB6'], [null]],
])('AC-21, AC-22: "%s" of %j is %j', (use, values, texts) => {
  expect(lessExact(use, values)).toEqual(texts);
});
