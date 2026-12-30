import { describe, expect, test } from 'vitest';
import { asTable, asText } from './copy.js';

const ISO = { show: 'iso', comma: false };
// value, what it becomes, and why not.
const rowsOf = (all) =>
  all.map(([value, becomes = '', reason = ''], nr) => ({
    line: nr + 1,
    value,
    becomes,
    reason,
  }));
const text = (all, looks = {}) => asText(rowsOf(all), { ...ISO, ...looks });

const unescape = (html) =>
  html
    .replace(/&(quot|#34|#x22);/g, '"')
    .replace(/&(#39|#x27|apos);/g, "'")
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&amp;', '&');
// Each cell of the table: what it shows, and whether it says that it is text.
const cellsOf = (html) =>
  [
    ...html.matchAll(
      /<td((?:\s+[\w-]+=(?:"[^"]*"|'[^']*'))*)\s*>([\s\S]*?)<\/td>/g,
    ),
  ].map(([, about, inside]) => ({
    shows: unescape(inside),
    isText: unescape(about)
      .replaceAll(' ', '')
      .includes('mso-number-format:"\\@"'),
  }));
const table = (all, looks = {}) =>
  cellsOf(asTable(rowsOf(all), { ...ISO, ...looks }));

const MIXED = [
  ['Order date', '', 'heading'],
  ['14/3/2027', '2027-03-14'],
  ['', '', 'empty'],
  ['3/4/2027', '', 'unclear'],
  ['14/3/2027 2:30 PM', '2027-03-14 14:30'],
];

describe('AC-23: the clean values as text', () => {
  test('each line keeps its place, and the last has no line break', () => {
    expect(text(MIXED)).toBe(
      'Order date\n2027-03-14\n\n3/4/2027\n2027-03-14 14:30',
    );
  });
  test('one value, and none', () => {
    expect(text([['14/3/2027', '2027-03-14']])).toBe('2027-03-14');
    expect(text([])).toBe('');
  });
  test.each([
    ['iso', '2027-03-04'],
    ['mdy', '3/4/2027'],
    ['dmy', '4/3/2027'],
  ])('shown as %s it is %s', (show, expected) => {
    expect(text([['4 March 2027', '2027-03-04']], { show })).toBe(expected);
    expect(table([['4 March 2027', '2027-03-04']], { show })).toEqual([
      { shows: expected, isText: false },
    ]);
  });
  test('"Show as" leaves an unclear date as it is', () => {
    for (const show of ['mdy', 'dmy'])
      expect(text([['03/04/2027', '', 'unclear']], { show })).toBe(
        '03/04/2027',
      );
  });
  test('"My sheet writes 1,5" gives a decimal comma', () => {
    const all = [
      ['1,234.56', '1234.56'],
      ['(0.5)', '-0.5'],
      ['1,200', '1200'],
    ];
    expect(text(all)).toBe('1234.56\n-0.5\n1200');
    expect(text(all, { comma: true })).toBe('1234,56\n-0,5\n1200');
    expect(table(all, { comma: true }).map(({ shows }) => shows)).toEqual([
      '1234,56',
      '-0,5',
      '1200',
    ]);
  });
  test('it leaves the values that are left as they are', () => {
    expect(text([['1.5 kg', '', 'letters']], { comma: true })).toBe('1.5 kg');
  });
});

describe('AC-24: in the text, nothing runs', () => {
  test.each([
    ['=1+1', ' =1+1'],
    ['=HYPERLINK("x")', ' =HYPERLINK("x")'],
    ['+abc', ' +abc'],
    ['-abc', ' -abc'],
    ['-1+1', ' -1+1'],
    ['-1,234', '-1,234'],
    ['@SUM(A1)', ' @SUM(A1)'],
    ['5 kg', '5 kg'],
    ['00123', '00123'],
    ['#N/A', '#N/A'],
  ])('%s', (value, expected) => {
    expect(
      text([
        ['x', '', 'heading'],
        [value, '', 'letters'],
      ]),
    ).toBe(`x\n${expected}`);
  });
  test('a clean number with a minus has no space in front', () => {
    expect(text([['(500)', '-500']])).toBe('-500');
  });
});

describe('AC-24: in the table, what is left is text', () => {
  test('one table, with one row and one cell for each line', () => {
    const html = asTable(rowsOf(MIXED), ISO);
    expect(html.match(/<table[\s>]/g)).toHaveLength(1);
    expect(html.match(/<tr[\s>]/g)).toHaveLength(5);
    expect(html.match(/<td[\s>]/g)).toHaveLength(5);
    expect(cellsOf(html).map(({ shows }) => shows)).toEqual([
      'Order date',
      '2027-03-14',
      '',
      '3/4/2027',
      '2027-03-14 14:30',
    ]);
  });
  test('a clean value is not text, or a sheet would not read it', () => {
    const cells = table([
      ['14/3/2027', '2027-03-14'],
      ['1,234.56', '1234.56'],
      ['(500)', '-500'],
    ]);
    expect(cells.map(({ isText }) => isText)).toEqual([false, false, false]);
  });
  test.each([
    ['00123', 'id'],
    ['1234567890123456', 'id'],
    ['3/4/2027', 'unclear'],
    ['31/4/2027', 'not-real'],
    ['1,234', 'unclear'],
    ['=1+1', 'letters'],
    ['+abc', 'letters'],
    ['-abc', 'letters'],
    ['@SUM(A1)', 'letters'],
    ['5 kg', 'letters'],
  ])('%s has not changed, and gets no apostrophe', (value, reason) => {
    expect(table([[value, '', reason]])).toEqual([
      { shows: value, isText: true },
    ]);
  });
  test('signs of a web page are only text', () => {
    const value = '<img src=x onerror="a()"> & \'b\' &lt;';
    const html = asTable(rowsOf([[value, '', 'letters']]), ISO);
    expect(html).not.toContain('<img');
    expect(cellsOf(html)).toEqual([{ shows: value, isText: true }]);
  });
  test('accents and emoji stay', () => {
    expect(table([['Zürich 👍', '', 'letters']])[0].shows).toBe('Zürich 👍');
  });
});
