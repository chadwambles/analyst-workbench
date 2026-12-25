import { describe, expect, test } from 'vitest';
import { readValue } from './values.js';

const kindOf = (text) => readValue(text).kind;

describe('R8: nothing, and words for it', () => {
  test.each(['', ' ', '    '])('"%s" is empty', (text) => {
    expect(kindOf(text)).toBe('empty');
  });

  test.each([
    'n/a',
    'na',
    'null',
    'none',
    'nan',
    'unknown',
    '-',
    '?',
    '#N/A',
    'N/A',
    'Na',
    'NULL',
    'None',
    'NaN',
    'UNKNOWN',
    '#n/a',
    '  n/a ',
  ])('"%s" is a word for empty', (text) => {
    expect(kindOf(text)).toBe('none');
  });

  test.each(['none left', 'nothing', '--', '??', 'N/A.', 'unknown person'])(
    '"%s" is text',
    (text) => {
      expect(kindOf(text)).toBe('text');
    },
  );
});

describe('R8: numbers', () => {
  test.each([
    ['0', 0],
    ['12', 12],
    ['-3', -3],
    ['-3.5', -3.5],
    ['0.5', 0.5],
    ['2.50', 2.5],
    ['3.1415', 3.1415],
    [' 12 ', 12],
    // One comma without exactly three digits after it is a decimal comma.
    ['12,5', 12.5],
    ['12,50', 12.5],
    ['-12,5', -12.5],
    ['1,2345', 1.2345],
    // Three digits after every comma: between thousands.
    ['1,234', 1234],
    ['0,125', 0.125],
    ['1.234,56', 1234.56],
    ['-1.234.567,8', -1234567.8],
    ['12,500', 12500],
    ['-1,234', -1234],
    ['1,234,567', 1234567],
    ['1,234.5', 1234.5],
    ['1,234,567.89', 1234567.89],
    ['00123', 123],
  ])('"%s" is %d', (text, number) => {
    expect(readValue(text)).toMatchObject({ kind: 'number', number });
  });

  test('a number can be longer than any amount', () => {
    expect(kindOf('12345678901234567890')).toBe('number');
  });

  test.each([
    '1,23,456',
    '1,234,56',
    '1.2.3',
    '+5',
    '5%%',
    '$',
    '%5',
    '12 kg',
    '1e5',
    '0x10',
    '--5',
    '5-',
    'Infinity',
    '=1+1',
    '12a',
  ])('"%s" is text', (text) => {
    expect(kindOf(text)).toBe('text');
  });

  test.each([
    ['12', true, false],
    ['0', true, false],
    ['100', true, false],
    ['00123', true, true],
    ['01', true, true],
    [' 007 ', true, true],
    ['-12', false, false],
    ['1.5', false, false],
    ['1,234', false, false],
  ])('"%s": only digits %s, a 0 in front %s', (text, isDigits, hasZero) => {
    const value = readValue(text);
    expect(value.kind).toBe('number');
    expect(Boolean(value.isDigits)).toBe(isDigits);
    expect(Boolean(value.hasZero)).toBe(hasZero);
  });
});

describe('R8 and R9: dates', () => {
  test.each([
    ['2027-05-03', 2027, 5, 3, 'year'],
    ['2027/05/03', 2027, 5, 3, 'year'],
    [' 2027-05-03 ', 2027, 5, 3, 'year'],
    ['1970-01-01', 1970, 1, 1, 'year'],
    ['9999-12-31', 9999, 12, 31, 'year'],
    // The day can only be the first one.
    ['25/3/2027', 2027, 3, 25, 'day'],
    ['25-3-2027', 2027, 3, 25, 'day'],
    ['25.3.2027', 2027, 3, 25, 'day'],
    ['13/12/2027', 2027, 12, 13, 'day'],
    ['31/01/2027', 2027, 1, 31, 'day'],
    // The day can only be the second one.
    ['3/25/2027', 2027, 3, 25, 'month'],
    ['3-25-2027', 2027, 3, 25, 'month'],
    ['3.25.2027', 2027, 3, 25, 'month'],
    ['12/13/2027', 2027, 12, 13, 'month'],
    // Both ways give the same day.
    ['3/3/2027', 2027, 3, 3, 'same'],
    ['12.12.2027', 2027, 12, 12, 'same'],
    // It can be either, so the month is taken as the first.
    ['3/4/2027', 2027, 3, 4, 'unclear'],
    ['3-4-2027', 2027, 3, 4, 'unclear'],
    ['3.4.2027', 2027, 3, 4, 'unclear'],
    ['03/04/2027', 2027, 3, 4, 'unclear'],
    ['12/11/2027', 2027, 12, 11, 'unclear'],
    // A time after it
    ['2027-05-03 14:30', 2027, 5, 3, 'year'],
    ['2027-05-03 14:30:59', 2027, 5, 3, 'year'],
    ['2027-05-03T14:30:00', 2027, 5, 3, 'year'],
    ['25/3/2027 14:30', 2027, 3, 25, 'day'],
    ['3/4/2027 09:05', 2027, 3, 4, 'unclear'],
    // 29 February, only in a leap year. 2000 was one, and 1900 was not.
    ['2028-02-29', 2028, 2, 29, 'year'],
    ['2000-02-29', 2000, 2, 29, 'year'],
    ['29/2/2028', 2028, 2, 29, 'day'],
    ['2/29/2028', 2028, 2, 29, 'month'],
  ])('"%s" is a date', (text, year, month, day, order) => {
    expect(readValue(text)).toMatchObject({
      kind: 'date',
      year,
      month,
      day,
      order,
    });
  });

  test.each([
    '2027-02-30',
    '2027-02-29',
    '1900-02-29',
    '2027-04-31',
    '2027-13-01',
    '2027-00-10',
    '2027-05-00',
    '30/2/2027',
    '2/30/2027',
    '29/2/2027',
    '31/4/2027',
    '13/13/2027',
    '0/5/2027',
    '32/1/2027',
    '3 Maj 2027',
    '31 Apr 2027',
    'May 2027',
    '3.5.27',
    '2027-05',
    '2027-05-03 or later',
    'on 2027-05-03',
  ])('"%s" is text, and no date', (text) => {
    expect(kindOf(text)).toBe('text');
  });
});

describe('R8: yes or no, and text', () => {
  test.each([
    'yes',
    'no',
    'y',
    'n',
    'true',
    'false',
    'YES',
    'No',
    'Y',
    'N',
    'True',
    'FALSE',
    ' yes ',
  ])('"%s" is yes or no', (text) => {
    expect(kindOf(text)).toBe('yesno');
  });

  test.each([
    'abc',
    'yes please',
    'not',
    'ja',
    'Caf\u00e9',
    '\u{1F680}',
    '@home',
    '- none',
    'one\ntwo',
    'x'.repeat(5000),
  ])('"%s" is text', (text) => {
    expect(kindOf(text)).toBe('text');
  });

  test('1 and 0 are numbers', () => {
    expect([kindOf('1'), kindOf('0')]).toEqual(['number', 'number']);
  });
});

describe('numbers and dates as people write them', () => {
  test.each([
    ['$5', 5],
    ['\u20ac 1.234,56', 1234.56],
    ['$99,999.00', 99999],
    ['-$5', -5],
    ['$-5', -5],
    ['5%', 5],
    ['12,5 %', 12.5],
    ['12 \u20ac', 12],
    ['($1,200.50)', -1200.5],
    ['(5)', -5],
    ['1.234.567', 1234567],
  ])('"%s" is the number %s', (text, number) => {
    expect(readValue(text)).toMatchObject({ kind: 'number', number });
  });

  test('12.000 is twelve, and can be twelve thousand', () => {
    expect(readValue('12.000')).toMatchObject({ number: 12, other: 12000 });
    expect(readValue('0.125').other).toBeUndefined();
    expect(readValue('12.00').other).toBeUndefined();
  });

  test.each([
    ['3 May 2027', 2027, 5, 3, 'named'],
    ['3-May-27', 2027, 5, 3, 'named'],
    ['May 3, 2027', 2027, 5, 3, 'named'],
    ['September 30 1999', 1999, 9, 30, 'named'],
    ['1 dec 69', 2069, 12, 1, 'named'],
    ['1 Dec 70', 1970, 12, 1, 'named'],
    ['25/3/27', 2027, 3, 25, 'day'],
    ['3/25/99', 1999, 3, 25, 'month'],
    ['1/3/27', 2027, 1, 3, 'unclear'],
  ])('"%s" is a date', (text, year, month, day, order) => {
    expect(readValue(text)).toEqual({ kind: 'date', order, year, month, day });
  });
});

test('brackets around a number that is below zero already', () => {
  expect(readValue('(-5)')).toMatchObject({ number: -5 });
  expect(readValue('x (5)').kind).toBe('text');
  expect(readValue('(5) x').kind).toBe('text');
});
