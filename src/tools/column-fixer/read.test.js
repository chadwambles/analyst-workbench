import { describe, expect, test } from 'vitest';
import { cleanColumn } from './clean.js';
import { readValues, suggestKind } from './read.js';

const MORE_COLUMNS = "That's more than one column. Paste one at a time.";
const times = (count, make) =>
  Array.from({ length: count }, (_, nr) => make(nr));
const linesOf = (count) => times(count, (nr) => String(nr + 1)).join('\n');

describe('AC-6: what is pasted', () => {
  test.each([
    ['nothing', '', []],
    ['only spaces', '   ', []],
    ['one value', '14/3/2027', ['14/3/2027']],
    ['a line break at the end', '1\n2\n', ['1', '2']],
    ['line breaks of Windows', '1\r\n2\r\n', ['1', '2']],
    ['an empty line in the middle', '1\n\n2', ['1', '', '2']],
    ['an empty line at the start', '\n1', ['', '1']],
    ['an empty line at the end', '1\n\n', ['1', '']],
    ['empty lines of Windows', '1\r\n\r\n\r\n2', ['1', '', '', '2']],
    ['the same value twice', '5\n5', ['5', '5']],
    ['a comma is no new column', '1,5\n1;5', ['1,5', '1;5']],
    [
      'accents, emoji and signs',
      'Zürich\n👍\n=1+1\n@x',
      ['Zürich', '👍', '=1+1', '@x'],
    ],
  ])('%s', (_, text, values) => {
    expect(readValues(text)).toEqual({ values });
  });

  test('10,000 lines are read, also with a line break at the end', () => {
    expect(readValues(linesOf(10_000)).values).toHaveLength(10_000);
    expect(readValues(`${linesOf(10_000)}\n`).values).toHaveLength(10_000);
  });
  test('a line of 100 characters is read', () => {
    const long = 'x'.repeat(100);
    expect(readValues(`1\n${long}`)).toEqual({ values: ['1', long] });
  });
  test('10,000 values are clean within a second', () => {
    const text = times(
      10_000,
      (nr) => `${1 + (nr % 28)}/${1 + (nr % 12)}/${1900 + (nr % 200)}`,
    ).join('\n');
    const start = performance.now();
    const { values } = readValues(text);
    const kind = suggestKind(values);
    const { counts } = cleanColumn(values, {
      kind,
      order: '',
      mark: '',
      years: '',
      serial: '',
    });
    expect(performance.now() - start).toBeLessThan(1000);
    expect(counts).toEqual({ values: 10_000, clean: 10_000, left: 0 });
  });
});

describe('AC-7: what is refused', () => {
  test.each([
    ['two columns', '1\t2'],
    ['a tab on the last line only', '1\n2\n3\t4'],
  ])('%s', (_, text) => {
    expect(readValues(text)).toEqual({ problem: MORE_COLUMNS });
  });
  test('10,001 lines, and it says the limit', () => {
    const { values, problem } = readValues(linesOf(10_001));
    expect(values).toBe(undefined);
    expect(problem).toContain('10,000');
  });
  test('a line of 101 characters, and it says the limit', () => {
    const { values, problem } = readValues(`1\n${'x'.repeat(101)}\n2`);
    expect(values).toBe(undefined);
    expect(problem).toMatch(/\b100\b/);
  });
});

describe('AC-28: dates or numbers, by R7', () => {
  const dates = (count) => times(count, (nr) => `${13 + (nr % 15)}/3/2027`);
  const numbers = (count) => times(count, (nr) => `${nr + 1},234.56`);
  const words = (count) => times(count, () => 'unknown');

  test.each([
    ['nothing', [], ''],
    ['only empty lines', ['', ' '], ''],
    ['one date', ['14/3/2027'], 'date'],
    ['one number', ['1,234.56'], 'number'],
    ['names of months', ['4 March 2027', 'Mar 5 2027'], 'date'],
    ['amounts', ['$1,200.00', '12%', '1,5'], 'number'],
    ['only words', words(3), ''],
    ['9 dates of 10', [...dates(9), 'unknown'], 'date'],
    ['8 dates of 10', [...dates(8), ...words(2)], ''],
    ['90 dates of 100', [...dates(90), ...words(10)], 'date'],
    ['89 dates of 100', [...dates(89), ...words(11)], ''],
    ['9 numbers of 10', [...numbers(9), 'unknown'], 'number'],
    ['8 numbers of 10', [...numbers(8), ...words(2)], ''],
    ['half of each', [...dates(5), ...numbers(5)], ''],
    ['what can be both', ['45000', '45001'], ''],
  ])('%s', (_, values, kind) => {
    expect(suggestKind(values)).toBe(kind);
  });
  test('a heading and empty lines do not count', () => {
    const values = ['Order date', ...dates(9), '', '', ' ', 'unknown'];
    expect(suggestKind(values)).toBe('date');
  });
  test('a word further down does count', () => {
    expect(suggestKind([...dates(8), 'unknown'])).toBe('');
  });
});
