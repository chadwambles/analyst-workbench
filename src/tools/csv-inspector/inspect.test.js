import { describe, expect, test } from 'vitest';
import {
  inspect,
  inspectInSteps,
  MOST_BYTES,
  MOST_COLUMNS,
  MOST_ROWS,
} from './inspect.js';

const LONG = 60_000; // For the largest files.

const inQuotes = (text) => `"${text.replaceAll('"', '""')}"`;
const times = (number, make) =>
  Array.from({ length: number }, (_, i) => make(i));
// A file with these values under "Price". A second column makes every row
// different, and keeps a row with an empty value from being skipped. Its texts
// have a space, so there is nothing odd in it. The first value is in row 2.
const fileOf = (values) =>
  [
    'Price,Note',
    ...values.map((value, index) => `${inQuotes(value)},note ${index}`),
  ].join('\n');
const asked = (text) =>
  inspect(text).questions.map(({ about, found, ask }) => [about, found, ask]);
const askedOf = (values) => asked(fileOf(values));
const columnOf = (values) => inspect(fileOf(values)).columns[0];
const namesOf = (text) => inspect(text).columns.map(({ name }) => name);

const WHOLE = 'The whole file';
const EMPTY = 'What does empty mean here: unknown, none or forgotten?';
const SAME_AS_EMPTY = 'Is that the same as empty?';
const SHOULD_BE = 'What should they be?';
const WHICH_KIND = 'Which kind should it be?';
const DAY_OR_MONTH = 'Does the day or the month come first?';
const MADE_UP = 'What do they mean?';
const IS_RIGHT = 'Is that right?';
const ARE_SAME = 'Are they the same?';
const ONLY_ONCE = 'Should each one appear only once?';
const ADDED_TWICE = 'Are they real, or were they added twice?';

test('the limits are those of the spec', () => {
  expect(MOST_BYTES).toBe(10 * 1024 * 1024);
  expect(MOST_ROWS).toBe(100_000);
  expect(MOST_COLUMNS).toBe(100);
});

describe('R7: what is no file to look into', () => {
  const NO_ROWS = 'This file has no rows under its headings.';
  const NO_CSV =
    'This is not a CSV file. In a spreadsheet, choose Save as, and then CSV.';

  test.each([
    ['an empty file', '', NO_ROWS],
    ['only headings', 'Order,Price', NO_ROWS],
    ['only headings and a line break', 'Order,Price\r\n', NO_ROWS],
    ['only empty rows under them', 'Order,Price\n,\n\n,\n', NO_ROWS],
    ['a character with code 0', 'PK\u0003\u0004\u0000\u0000,a\n1,2\n', NO_CSV],
    ['a code 0 far on', `Order,Price\n1,2\n3,\u0000\n`, NO_CSV],
  ])('AC-13: %s', (_, text, problem) => {
    expect(inspect(text)).toEqual({ problem });
  });

  test('AC-13: 100 columns fit, and 101 do not', () => {
    const wide = (number) => {
      const headings = times(number, (i) => `Field ${i + 1}`).join(',');
      const cells = times(number, (i) => `text ${i + 1}`).join(',');
      return `${headings}\n${cells}\n`;
    };
    expect(inspect(wide(100)).columns).toHaveLength(100);
    expect(inspect(wide(101))).toEqual({
      problem: 'This file has more than 100 columns. Nothing was kept.',
    });
  });

  test(
    '100,000 rows fit, and 100,001 do not',
    () => {
      const long = (number) =>
        `Kind,Note\n${times(number, (i) => `red,note ${i}\n`).join('')}`;
      expect(inspect(long(100_000)).rows).toBe(100_000);
      expect(inspect(long(100_001))).toEqual({
        problem: 'This file has more than 100,000 rows. Nothing was kept.',
      });
    },
    LONG,
  );
});

describe('R7: how a file is read', () => {
  test.each([
    ['commas', 'One,Two,Three\na b,c d,e f\n'],
    ['semicolons', 'One;Two;Three\na b;c d;e f\n'],
    ['tabs', 'One\tTwo\tThree\na b\tc d\te f\n'],
    ['"|"', 'One|Two|Three\na b|c d|e f\n'],
    ['Windows line ends', 'One,Two,Three\r\na b,c d,e f\r\n'],
    ['no line break at the end', 'One,Two,Three\na b,c d,e f'],
    ['quotes around every cell', '"One","Two","Three"\n"a b","c d","e f"\n'],
  ])('with %s', (_, text) => {
    expect(inspect(text)).toMatchObject({ rows: 1, questions: [] });
    expect(namesOf(text)).toEqual(['One', 'Two', 'Three']);
  });

  test('the separator is the one that comes most in the first row', () => {
    expect(namesOf('One;Two;Three, or four\na b;c d;e f\n')).toEqual([
      'One',
      'Two',
      'Three, or four',
    ]);
  });

  test('a separator between quotes does not count', () => {
    expect(namesOf('"One, two, three";Four\na b;c d\n')).toEqual([
      'One, two, three',
      'Four',
    ]);
  });

  test('without a separator there is one column', () => {
    expect(inspect('Name\nAnn Lee\nBob Ray\n')).toEqual({
      rows: 2,
      columns: [
        {
          name: 'Name',
          kind: 'text',
          empty: '0',
          different: '2',
          lowest: '',
          highest: '',
        },
      ],
      questions: [],
    });
  });

  test('a cell between quotes holds commas, line breaks and quotes', () => {
    const text =
      'Price,Note\n10,"one, ""two""\nthree"\nabc,b b\n20,c c\n30,d d\n40,e e\n';
    expect(inspect(text)).toMatchObject({ rows: 5 });
    // The line break does not count as a row: "abc" is in the second one.
    expect(asked(text)).toEqual([
      [
        'Price',
        '1 of 5 values isn\'t a number, such as "abc" in row 3.',
        SHOULD_BE,
      ],
    ]);
  });

  test('an empty row is skipped, but keeps its number', () => {
    const text =
      'Price,Note\n10,a a\n,\n\nabc,b b\n20,c c\n30,d d\n40,e e\n\n,\n';
    expect(inspect(text)).toMatchObject({ rows: 5 });
    expect(asked(text)).toEqual([
      [
        'Price',
        '1 of 5 values isn\'t a number, such as "abc" in row 5.',
        SHOULD_BE,
      ],
    ]);
  });

  test('empty columns at the end are left out when nothing is in them', () => {
    const text = 'One,Two,,\na b,c d,,\ne f,g h,,\n';
    expect(namesOf(text)).toEqual(['One', 'Two']);
    expect(asked(text)).toEqual([]);
  });

  test('an empty heading at the end stays when something is under it', () => {
    expect(namesOf('One,Two,,\na b,c d,,\ne f,g h,,i j\n')).toEqual([
      'One',
      'Two',
      'Column 3',
      'Column 4',
    ]);
  });

  test('the first row is never taken as a row', () => {
    expect(inspect('Price,Note\n5,a b\n').columns[0]).toMatchObject({
      kind: 'number',
      different: '1',
    });
  });
});

describe('R8: the columns', () => {
  test('AC-11: a file of 3 columns and 25 rows', () => {
    const rows = times(
      25,
      (i) => `${1001 + i},${((i % 5) + 1) * 10},${i % 2 ? 'no' : 'yes'}`,
    );
    expect(inspect(`Order,Price,Paid\n${rows.join('\n')}\n`)).toEqual({
      rows: 25,
      columns: [
        {
          name: 'Order',
          kind: 'number',
          empty: '0',
          different: '25',
          lowest: '1001',
          highest: '1025',
        },
        {
          name: 'Price',
          kind: 'number',
          empty: '0',
          different: '5',
          lowest: '10',
          highest: '50',
        },
        {
          name: 'Paid',
          kind: 'yesno',
          empty: '0',
          different: '2',
          lowest: '',
          highest: '',
        },
      ],
      questions: [],
    });
  });

  test.each([
    ['nothing at all', ['', ''], 'none'],
    ['only words for empty', ['n/a', '-', ''], 'none'],
    ['digits, one with a 0 in front', ['00123', '4567'], 'code'],
    ['the same, with empty ones and a word', ['00123', '', 'n/a'], 'code'],
    ['a 0 in front, and one with a comma', ['00123', '4,567'], 'number'],
    ['a 0 in front, and one with a minus', ['00123', '-5'], 'number'],
    ['a 0 alone', ['0', '10'], 'number'],
    ['a 0 before a period', ['0.5', '10'], 'number'],
    ['4 of 5 numbers', ['1', '2', '3', '4', 'red'], 'number'],
    ['3 of 4 numbers', ['1', '2', '3', 'red'], 'mixed'],
    ['4 of 5 dates', times(5, (i) => (i ? `2027-05-0${i}` : 'red')), 'date'],
    ['3 of 4 dates', times(4, (i) => (i ? `2027-05-0${i}` : 'red')), 'mixed'],
    ['4 of 5 yes or no', ['yes', 'no', 'Y', 'false', 'red'], 'yesno'],
    ['3 of 4 yes or no', ['yes', 'no', 'Y', 'red'], 'mixed'],
    ['4 of 5 texts', ['red', 'blue', 'pink', 'gold', '5'], 'text'],
    ['3 of 4 texts', ['red', 'blue', 'pink', '5'], 'mixed'],
    // Empty ones and words for it are not among the values.
    [
      '4 of 5, with 3 empty',
      ['1', '2', '', '3', '4', 'red', '', '?'],
      'number',
    ],
    ['3 of 4, with 1 empty', ['1', '2', '3', 'red', ''], 'mixed'],
    ['3 of 4, with a word for empty', ['1', '2', '3', 'red', '-'], 'mixed'],
    ['a code with a word', ['00123', 'red'], 'mixed'],
  ])('%s', (_, values, kind) => {
    expect(columnOf(values).kind).toBe(kind);
  });

  test.each([
    ['none', ['5', '6'], '0'],
    ['one', ['5', '', '6'], '1'],
    ['only spaces', ['5', '   ', '6'], '1'],
    ['a word for empty is not one', ['5', 'n/a', '', '-'], '1'],
    ['all', ['', '', ''], '3'],
  ])('"Empty": %s', (_, values, empty) => {
    expect(columnOf(values).empty).toBe(empty);
  });

  test.each([
    ['the same one twice', ['red', 'blue', 'red'], '2'],
    ['capitals make a difference', ['Red', 'red', 'RED'], '3'],
    ['spaces around it do not', ['red', ' red', 'red  '], '1'],
    ['words for empty count', ['red', 'n/a', 'N/A', '-'], '4'],
    ['empty ones do not', ['red', '', ''], '1'],
    ['nothing', ['', ''], '0'],
  ])('"Different": %s', (_, values, different) => {
    expect(columnOf(values).different).toBe(different);
  });

  test.each([
    ['by size, not by letters', ['10', '9', '-3.5', '1,234'], '-3.5', '1,234'],
    ['as they were written', ['2.50', '3', '180.0'], '2.50', '180.0'],
    ['a decimal comma', ['2,50', '12,5', '3'], '2,50', '12,5'],
    ['one number', ['7'], '7', '7'],
    ['0 and a minus', ['0', '-1', '-20'], '-20', '0'],
    ['only the numbers', ['5', '6', '7', '8', 'red', '-'], '5', '8'],
    [
      'dates in one form, without the time',
      ['2027-05-03 14:30', '2026/01/09', '2028-02-29'],
      '2026-01-09',
      '2028-02-29',
    ],
    // One date shows that the day is first, so 3/4/2027 is 3 April.
    ['the day first', ['25/3/2027', '3/4/2027'], '2027-03-25', '2027-04-03'],
    // And here it is March 4.
    ['the month first', ['3/25/2027', '3/4/2027'], '2027-03-04', '2027-03-25'],
    [
      'a day that is the month',
      ['3/3/2027', '5/5/2027'],
      '2027-03-03',
      '2027-05-05',
    ],
    ['AC-20: not clear', ['3/4/2027', '5/6/2027'], '', ''],
    ['not clear, with a clear one', ['3/4/2027', '2027-05-03'], '', ''],
    ['no lowest for a code', ['00123', '00456'], '', ''],
    ['nor for yes or no', ['yes', 'no'], '', ''],
    ['nor for text', ['red', 'blue'], '', ''],
    ['nor for mixed', ['1', '2', 'red', 'blue'], '', ''],
    ['nor for nothing', ['', ''], '', ''],
  ])('lowest and highest: %s', (_, values, lowest, highest) => {
    expect(columnOf(values)).toMatchObject({ lowest, highest });
  });

  test('a heading of 80 characters stays, and one of 81 is cut', () => {
    const named = (length) =>
      namesOf(`${'x'.repeat(length)},Note\na b,c d\n`)[0];
    expect(named(80)).toBe('x'.repeat(80));
    // At most 80 characters are saved, so the last one is the "\u2026".
    expect(named(81)).toBe(`${'x'.repeat(79)}\u2026`);
  });

  test('odd headings stay as they are', () => {
    expect(namesOf('=1+1,@home,Caf\u00e9 \u{1F680}\na b,c d,e f\n')).toEqual([
      '=1+1',
      '@home',
      'Caf\u00e9 \u{1F680}',
    ]);
  });
});

describe('R9: the whole file', () => {
  test.each([
    ['half of the headings are numbers', '1001,Ann\na b,c d\n', '1001'],
    ['the first number is the example', 'Ann,1001,17\na b,c d,e f\n', '1001'],
    [
      'one heading is a date',
      'One,Two,Three,Four,2027-05-03\na b,c d,e f,g h,i j\n',
      '2027-05-03',
    ],
  ])('%s', (_, text, example) => {
    expect(asked(text)).toEqual([
      [
        WHOLE,
        `The first row looks like data, such as "${example}".`,
        'What are the columns called?',
      ],
    ]);
  });

  test('fewer than half of the headings are numbers', () => {
    expect(asked('One,Two,1001\na b,c d,e f\n')).toEqual([]);
  });

  test.each([
    [
      'one row',
      'One,Two\na b,c d\ne f,g h,i j\n',
      '1 row has more cells than there are headings, such as row 3.',
    ],
    [
      'three rows',
      'One,Two\na b,c d\ne f,g h,i j\nk l,m n,,o p\nq r,s t,u v\n',
      '3 rows have more cells than there are headings, such as row 3.',
    ],
  ])('more cells than headings: %s', (_, text, found) => {
    expect(asked(text)).toEqual([
      [WHOLE, found, 'Is a value with a comma missing its quotes?'],
    ]);
  });

  test('empty cells after the last column are fine', () => {
    expect(asked('One,Two\na b,c d,,\ne f,g h\n')).toEqual([]);
  });

  test.each([
    [
      'one',
      ['a b,1 x', 'c d,2 x', 'a b,1 x'],
      '1 row is the same as an earlier one, such as rows 2 and 4.',
    ],
    [
      'the same one three times',
      ['a b,1 x', 'a b,1 x', 'a b,1 x'],
      '2 rows are the same as an earlier one, such as rows 2 and 3.',
    ],
    [
      // Row 4 is the first that is the same as an earlier one.
      'the first one that comes back',
      ['a b,1 x', 'c d,2 x', 'c d,2 x', 'a b,1 x'],
      '2 rows are the same as an earlier one, such as rows 3 and 4.',
    ],
  ])('rows that are the same: %s', (_, rows, found) => {
    expect(asked(`One,Two\n${rows.join('\n')}\n`)).toEqual([
      [WHOLE, found, ADDED_TWICE],
    ]);
  });

  test('one cell or one capital makes a row another one', () => {
    expect(asked('One,Two\na b,1 x\na b,2 x\nc d,1 x\n')).toEqual([]);
    const capital = asked('One,Two\na b,1 x\nA b,1 x\n');
    expect(capital.filter(([about]) => about === WHOLE)).toEqual([]);
  });

  test('they are in the order of the spec', () => {
    expect(
      asked('1001,1002\na b,c d\ne f,g h,i j\na b,c d\n').map(
        ([about, , ask]) => [about, ask],
      ),
    ).toEqual([
      [WHOLE, 'What are the columns called?'],
      [WHOLE, 'Is a value with a comma missing its quotes?'],
      [WHOLE, ADDED_TWICE],
    ]);
  });
});

describe('R9: headings and empty cells', () => {
  test('a column without a heading', () => {
    expect(asked('One,,Three\na b,c d,e f\n')).toEqual([
      ['Column 2', 'It has no heading.', 'What is in it?'],
    ]);
  });

  test('the same heading twice, said once, at the first one', () => {
    const text = 'Order,Price,Note,Shop, price \na b,c d,e f,g h,i j\n';
    expect(asked(text)).toEqual([
      [
        'Price',
        'Columns 2 and 5 have the same heading.',
        'What is the difference?',
      ],
    ]);
  });

  test.each([
    ['every row', ['', '', ''], ['Every row is empty.', 'Is it still used?']],
    [
      'one of three',
      ['5', '', '6'],
      ['1 of 3 rows is empty, such as row 3.', EMPTY],
    ],
    [
      'two of four',
      ['5', '', '6', ' '],
      ['2 of 4 rows are empty, such as row 3.', EMPTY],
    ],
    [
      'all but one',
      ['', '', '5'],
      ['2 of 3 rows are empty, such as row 2.', EMPTY],
    ],
    [
      'one word for empty',
      ['5', 'n/a', '6'],
      [
        '1 of 3 rows says "n/a" or something like it, such as row 3.',
        SAME_AS_EMPTY,
      ],
    ],
    [
      'two words for empty',
      ['5', 'n/a', '6', 'NULL'],
      [
        '2 of 4 rows say "n/a" or something like it, such as row 3.',
        SAME_AS_EMPTY,
      ],
    ],
    [
      // The kind is None, but the column is not empty.
      'only words for empty',
      ['n/a', 'n/a'],
      [
        '2 of 2 rows say "n/a" or something like it, such as row 2.',
        SAME_AS_EMPTY,
      ],
    ],
  ])('%s', (_, values, question) => {
    expect(askedOf(values)).toEqual([['Price', ...question]]);
  });

  test('empty ones come before words for it', () => {
    expect(askedOf(['n/a', '', 'n/a'])).toEqual([
      ['Price', '1 of 3 rows is empty, such as row 3.', EMPTY],
      [
        'Price',
        '2 of 3 rows say "n/a" or something like it, such as row 2.',
        SAME_AS_EMPTY,
      ],
    ]);
  });

  test('counts from 1,000 have a comma', () => {
    // 1,340 rows, of which the first 1,000 are empty.
    const values = times(1340, (i) => (i < 1000 ? '' : 'red'));
    expect(askedOf(values)).toEqual([
      ['Price', '1,000 of 1,340 rows are empty, such as row 2.', EMPTY],
    ]);
    expect(askedOf(values.slice(1, 1340))).toEqual([
      ['Price', '999 of 1,339 rows are empty, such as row 2.', EMPTY],
    ]);
  });
});

describe('R9: other kinds in a column', () => {
  test.each([
    [
      'one is no number',
      ['1', '2', 'abc', '3', '4'],
      '1 of 5 values isn\'t a number, such as "abc" in row 4.',
    ],
    [
      'two are no number, and the first is the example',
      ['1', '2', '3', '4', 'yes', '5', '6', '7', 'abc', '8'],
      '2 of 10 values aren\'t numbers, such as "yes" in row 6.',
    ],
    [
      'one is no date',
      ['2027-05-03', '2027-02-30', '2027-05-04', '2027-05-05', '2027-05-06'],
      '1 of 5 values isn\'t a date, such as "2027-02-30" in row 3.',
    ],
    [
      'two are no date',
      [...times(8, (i) => `2027-05-0${i + 1}`), '12', 'soon'],
      '2 of 10 values aren\'t dates, such as "12" in row 10.',
    ],
    [
      'one is no yes or no',
      ['yes', 'no', 'Yes', 'NO', 'maybe'],
      '1 of 5 values isn\'t yes or no, such as "maybe" in row 6.',
    ],
    [
      'two are no yes or no',
      ['yes', 'no', 'y', 'n', 'true', 'false', 'yes', 'no', 'maybe', '1'],
      '2 of 10 values aren\'t yes or no, such as "maybe" in row 10.',
    ],
  ])('%s', (_, values, found) => {
    expect(askedOf(values)).toEqual([['Price', found, SHOULD_BE]]);
  });

  test('empty rows and words for it are no values', () => {
    // 7 rows, of which 5 have a value.
    expect(askedOf(['1', '', 'n/a', '2', '3', '4', 'abc'])).toEqual([
      ['Price', '1 of 7 rows is empty, such as row 3.', EMPTY],
      [
        'Price',
        '1 of 7 rows says "n/a" or something like it, such as row 4.',
        SAME_AS_EMPTY,
      ],
      [
        'Price',
        '1 of 5 values isn\'t a number, such as "abc" in row 8.',
        SHOULD_BE,
      ],
    ]);
  });

  test('80 of 100 are numbers, or 79', () => {
    const values = (numbers) =>
      times(100, (i) => (i < numbers ? `${10 + (i % 7)}` : 'abc'));
    expect(askedOf(values(80))).toEqual([
      [
        'Price',
        '20 of 100 values aren\'t numbers, such as "abc" in row 82.',
        SHOULD_BE,
      ],
    ]);
    expect(askedOf(values(79))).toEqual([
      [
        'Price',
        'Different kinds of values are mixed: 79 numbers and 21 texts.',
        WHICH_KIND,
      ],
    ]);
  });

  test.each([
    ['two kinds', ['red', '1'], '1 number and 1 text'],
    [
      'one of each',
      ['red', 'yes', '2027-05-03', '1'],
      '1 number, 1 date, 1 yes or no and 1 text',
    ],
    [
      'two of each',
      ['red', 'blue', 'yes', 'no', '2027-05-03', '2027-05-04', '1', '2'],
      '2 numbers, 2 dates, 2 yes or no and 2 texts',
    ],
    [
      'three kinds',
      ['1', '2', '2027-05-03', 'red'],
      '2 numbers, 1 date and 1 text',
    ],
  ])('mixed: %s', (_, values, kinds) => {
    expect(askedOf(values)).toEqual([
      ['Price', `Different kinds of values are mixed: ${kinds}.`, WHICH_KIND],
    ]);
  });

  test('text with a few numbers in it is fine', () => {
    expect(askedOf(['red', 'blue', 'pink', 'gold', '5'])).toEqual([]);
  });

  test('an example of 40 characters is whole, and a longer one is cut', () => {
    const found = (example) => askedOf(['1', '2', '3', '4', example])[0][1];
    expect(found('x'.repeat(40))).toBe(
      `1 of 5 values isn't a number, such as "${'x'.repeat(40)}" in row 6.`,
    );
    // The spec does not say if the "\u2026" is one of the 40.
    expect(found('x'.repeat(41))).toMatch(
      /^1 of 5 values isn't a number, such as "x{39,40}\u2026" in row 6\.$/,
    );
    expect(found('\u{1F680}'.repeat(50)).isWellFormed()).toBe(true);
  });

  test('a line break in an example is a space', () => {
    expect(askedOf(['1', '2', '3', '4', 'one\ntwo'])[0][1]).toBe(
      '1 of 5 values isn\'t a number, such as "one two" in row 6.',
    );
  });
});

describe('R9: dates', () => {
  test('some have the day first and some the month', () => {
    expect(
      askedOf(['2027-05-03', '25/3/2027', '4/4/2027', '3/25/2027']),
    ).toEqual([
      [
        'Price',
        'Some dates put the day first and others the month, such as 25/3/2027 in row 3 and 3/25/2027 in row 5.',
        'Which one is right?',
      ],
    ]);
  });

  test.each([
    [
      'AC-20: nothing shows it',
      ['3/4/2027', '5/6/2027'],
      '3/4/2027 in row 2 can be March 4 or April 3.',
    ],
    [
      '3/3/2027 and 2027-05-25 do not show it',
      ['3/3/2027', '2027-05-25', '12/11/2027'],
      '12/11/2027 in row 4 can be December 11 or November 12.',
    ],
  ])('%s', (_, values, found) => {
    expect(askedOf(values)).toEqual([['Price', found, DAY_OR_MONTH]]);
  });

  test.each([
    ['one shows that the day is first', ['3/4/2027', '25/3/2027']],
    ['one shows that the month is first', ['3/4/2027', '3/25/2027']],
    ['both ways give the same day', ['3/3/2027', '4/4/2027']],
    ['the year is first', ['2027-03-04', '2027/05/06']],
  ])('nothing to ask when %s', (_, values) => {
    expect(askedOf(values)).toEqual([]);
  });

  test.each([
    '1899-12-31',
    '1900-01-01',
    '1970-01-01',
    '2101-01-01',
    '9999-12-31',
  ])('%s looks made up', (date) => {
    expect(askedOf(['2027-05-03', date, '2027-05-04'])).toEqual([
      ['Price', `1 date looks made up, such as ${date} in row 3.`, MADE_UP],
    ]);
  });

  test('two dates look made up', () => {
    expect(askedOf(['2027-05-03', '9999-12-31', '1900-01-01'])).toEqual([
      ['Price', '2 dates look made up, such as 9999-12-31 in row 3.', MADE_UP],
    ]);
  });

  test('dates just inside the limits are fine', () => {
    expect(
      askedOf(['1900-01-02', '1969-12-31', '1970-01-02', '2100-12-31']),
    ).toEqual([]);
  });

  test('the day or the month comes before the dates that look made up', () => {
    const questions = askedOf(['3/4/2027', '9999-12-31']);
    expect(questions.map(([, , ask]) => ask)).toEqual([DAY_OR_MONTH, MADE_UP]);
  });
});

describe('R9: numbers far from the others', () => {
  const upTo = (number) => times(number, (i) => `${i + 1}`);

  test.each([
    // 1 to 19 and one above. 20 numbers, so Q1 is at place 4 (4.75, down), which
    // is 5, and Q3 at place 15 (14.25, up), which is 16. 16 + 3 x 11 = 49.
    ['above, 20 numbers', 19, '49', '50', 20],
    // 1 to 20 and one above. Q1 is at place 5, which is 6, and Q3 at place 15,
    // which is 16. 16 + 3 x 10 = 46.
    ['above, 21 numbers', 20, '46', '47', 21],
    // One below 1 to 19. Q1 is 4 and Q3 is 15. 4 - 3 x 11 = -29.
    ['below, 20 numbers', 19, '-29', '-30', 20],
    // The same border, with a decimal.
    ['just above', 19, '49.0', '49.1', 20],
  ])('%s', (_, last, near, far, all) => {
    expect(askedOf([...upTo(last), near])).toEqual([]);
    // The extra one is under the others, so its row is the number of them + 1.
    expect(askedOf([...upTo(last), far])).toEqual([
      [
        'Price',
        `1 of ${all} numbers is far from the others, such as ${far} in row ${all + 1}.`,
        IS_RIGHT,
      ],
    ]);
  });

  test('more than one, and the first in the file is the example', () => {
    // 22 numbers: -500, 1 to 20 and 99999. Q1 is at place 5, which is 5, and Q3 at
    // place 16 (15.75, up), which is 16.
    expect(askedOf(['99999', ...upTo(20), '-500'])).toEqual([
      [
        'Price',
        '2 of 22 numbers are far from the others, such as 99999 in row 2.',
        IS_RIGHT,
      ],
    ]);
  });

  test('19 numbers are too few', () => {
    expect(askedOf([...upTo(18), '99999'])).toEqual([]);
  });

  test('a word does not make them 20', () => {
    expect(askedOf([...upTo(18), '99999', 'abc'])).toEqual([
      [
        'Price',
        '1 of 20 values isn\'t a number, such as "abc" in row 21.',
        SHOULD_BE,
      ],
    ]);
  });

  test('nothing is far when the middle half is all the same', () => {
    expect(askedOf([...times(29, () => '5'), '99999'])).toEqual([]);
  });
});

describe('R9: texts that are nearly the same', () => {
  test.each([
    ['capitals', ['Paid', 'Open', 'paid'], '"Paid" and "paid"'],
    [
      'two spaces between words',
      ['in progress', 'Open', 'in  progress'],
      '"in progress" and "in  progress"',
    ],
  ])('%s', (_, values, both) => {
    expect(askedOf(values)).toEqual([
      [
        'Price',
        `Some values differ only in capital letters or spaces, such as ${both}.`,
        ARE_SAME,
      ],
    ]);
  });

  test('the same text again, or another one, is fine', () => {
    expect(askedOf(['Paid', 'Paid', 'Unpaid', 'Open'])).toEqual([]);
  });

  test('is asked with 1,000 different values, and not with 1,001', () => {
    const values = (number) => [
      'Paid',
      'paid',
      ...times(number - 2, (i) => `word${i}x`),
    ];
    expect(askedOf(values(1000))).toEqual([
      [
        'Price',
        'Some values differ only in capital letters or spaces, such as "Paid" and "paid".',
        ARE_SAME,
      ],
    ]);
    expect(askedOf(values(1001))).toEqual([]);
  });
});

describe('R9: nearly every value is there once', () => {
  // 1001, 1002 and so on. again: { [place]: the place it repeats }.
  const ids = (number, again, make = (id) => `${id}`) =>
    times(number, (i) => make(1001 + (again[i] ?? i)));
  const once = (words) => [
    ['Price', `Nearly every value appears once, but ${words}.`, ONLY_ONCE],
  ];

  test.each([
    ['numbers', (id) => `${id}`, '1001'],
    ['codes', (id) => `0${id}`, '01001'],
    ['texts', (id) => `A${id}`, 'A1001'],
  ])('one of the %s comes back', (_, make, first) => {
    // 40 values, of which 38 are there once. 38 / 40 = 95 percent.
    expect(askedOf(ids(40, { 17: 0 }, make))).toEqual(
      once(`1 repeats, such as "${first}" in rows 2 and 19`),
    );
  });

  test('three come back, and the first in the file is the example', () => {
    // 120 values, of which 114 are there once. 114 / 120 = 95 percent.
    expect(askedOf(ids(120, { 17: 0, 50: 1, 60: 2 }))).toEqual(
      once('3 repeat, such as "1001" in rows 2 and 19'),
    );
  });

  test('just under 95 percent is not nearly', () => {
    // 39 values, of which 37 are there once. 37 / 39 = 94.9 percent.
    expect(askedOf(ids(39, { 17: 0 }))).toEqual([]);
    // 20 values, of which 16 are there once.
    expect(askedOf(ids(20, { 17: 0, 18: 1 }))).toEqual([]);
  });

  test('19 values are too few, and all different is fine', () => {
    expect(askedOf(ids(19, { 17: 0 }))).toEqual([]);
    expect(askedOf(ids(40, {}))).toEqual([]);
  });

  test.each([['a space', 'A 1']])(
    '%s in one value means that they are no ids',
    (_, odd) => {
      const values = ids(60, { 17: 0 }, (id) => `A${id}`);
      expect(askedOf(values)).toHaveLength(1);
      expect(askedOf([...values, odd])).toEqual([]);
    },
  );

  test('dates are no ids', () => {
    // 40 days, of which 2027-01-01 is there twice.
    const day = (i) =>
      i < 31
        ? `2027-01-${`${i + 1}`.padStart(2, '0')}`
        : `2027-02-${`${i - 30}`.padStart(2, '0')}`;
    expect(askedOf([...times(39, day), '2027-01-01'])).toEqual([]);
  });
});

test('AC-19: each odd thing is a question, with its row', () => {
  // Rows 2 to 26 have amounts from 10 to 19. Row 27 is row 3 again.
  const rows = times(25, (i) => {
    const row = i + 2;
    const amount = { 8: 'abc', 11: '99999' }[row] ?? 10 + (i % 10);
    return `order ${row},${amount},${row === 5 ? '' : 'Utrecht'}`;
  });
  const text = `Order,Amount,City\n${[...rows, rows[1]].join('\n')}\n`;
  // 25 numbers. Q1 is at place 6, which is 11, and Q3 at place 18, which is 16.
  expect(asked(text)).toEqual([
    [
      WHOLE,
      '1 row is the same as an earlier one, such as rows 3 and 27.',
      ADDED_TWICE,
    ],
    [
      'Amount',
      '1 of 26 values isn\'t a number, such as "abc" in row 8.',
      SHOULD_BE,
    ],
    [
      'Amount',
      '1 of 25 numbers is far from the others, such as 99999 in row 11.',
      IS_RIGHT,
    ],
    ['City', '1 of 26 rows is empty, such as row 5.', EMPTY],
  ]);
});

test('AC-21: semicolons and decimal commas', () => {
  const { columns, questions } = inspect(
    'Caf\u00e9;Prijs\r\nZo\u00eb;12,50\r\nRen\u00e9;2,5\r\n',
  );
  expect(columns).toEqual([
    {
      name: 'Caf\u00e9',
      kind: 'text',
      empty: '0',
      different: '2',
      lowest: '',
      highest: '',
    },
    {
      name: 'Prijs',
      kind: 'number',
      empty: '0',
      different: '2',
      lowest: '2,5',
      highest: '12,50',
    },
  ]);
  expect(questions).toEqual([]);
});

describe('reading in steps', () => {
  function readAll(text) {
    const steps = inspectInSteps(text);
    const seen = [];
    let step = steps.next();
    while (!step.done) {
      seen.push(step.value);
      step = steps.next();
    }
    return { seen, result: step.value };
  }

  test('AC-14: says how far it is, at least every 5,000 rows', () => {
    const text = `Price,Note\n${times(12_000, (i) => `${i % 50},note ${i}\n`).join('')}`;
    const { seen, result } = readAll(text);
    expect(result).toEqual(inspect(text));
    expect(result.rows).toBe(12_000);
    expect(seen.length).toBeGreaterThanOrEqual(2);
    // From one to the next, and from the last one to the end.
    const gaps = [...seen, 12_000].map((row, i) => row - (seen[i - 1] ?? 0));
    expect(Math.min(...gaps)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...gaps)).toBeLessThanOrEqual(5000);
  });

  test.each([
    ['a small file', 'One,Two\na b,c d\n'],
    ['a file with a problem', 'One,Two\n'],
  ])('%s ends the same', (_, text) => {
    expect(readAll(text).result).toEqual(inspect(text));
  });
});

const foundIn = (text) =>
  inspect(text).questions.map((question) => [question.about, question.found]);

describe('files that are not neat', () => {
  test('empty rows on top are passed over, and count in row numbers', () => {
    expect(inspect('\n;;\nName;Price\nAnna;\n').columns).toMatchObject([
      { name: 'Name', different: '1' },
      { name: 'Price', empty: '1' },
    ]);
    expect(foundIn('\n\nName,Price\nAnna,\nBob,1\n')).toEqual([
      ['Price', '1 of 2 rows is empty, such as row 4.'],
    ]);
  });

  test('a quote without an end is named', () => {
    expect(foundIn('Name,Price\nAnna,1\n"Bob,2\nCem,3\n')).toContainEqual([
      'The whole file',
      'A double quote in row 3 is never closed, so everything after it is in one cell.',
    ]);
    expect(foundIn('Name,Price\nAnna,1\n"Bob",2\n')).toEqual([]);
  });

  test('a quote inside a heading does not hide the separator', () => {
    expect(
      inspect('Size ";Price;Paid\n1;2;yes\n').columns.map(({ name }) => name),
    ).toEqual(['Size "', 'Price', 'Paid']);
  });

  test('an empty cell at the end is the same as none', () => {
    expect(foundIn('a,b,c\nx,y\nx,y,\n')).toContainEqual([
      'The whole file',
      '1 row is the same as an earlier one, such as rows 2 and 3.',
    ]);
    expect(foundIn('a,b,c\nx,,y\nx,y\n').map(([about]) => about)).not.toContain(
      'The whole file',
    );
  });

  test('many columns with the same heading fit in one question', () => {
    const words = (times) =>
      foundIn(
        `${Array(times).fill('Price').join(',')}\n${'x,'.repeat(times)}`,
      )[0][1];
    expect(words(5)).toBe('Columns 1, 2, 3, 4 and 5 have the same heading.');
    expect(words(100)).toBe(
      'Columns 1, 2, 3, 4 and 96 more have the same heading.',
    );
  });

  test.each([
    ['empty rows', `a,b\n1,2\n${'\n'.repeat(60000)}`],
    ['rows of only separators', `a,b\n1,2\n${',,,,,\n'.repeat(20000)}`],
    ['wide rows', `a${','.repeat(9999)}\n${'1\n'.repeat(12)}`],
  ])('%s give the page a turn', (_, text) => {
    const steps = inspectInSteps(text);
    let turns = 0;
    while (!steps.next().done) turns += 1;
    expect(turns).toBeGreaterThan(10);
  });
});

describe('files as people really have them', () => {
  const file = (...rows) => rows.join('\n');
  const found = (text) => inspect(text).questions.map((one) => one.found);
  const namesIn = (text) => inspect(text).columns.map(({ name }) => name);
  const many = (length, make) => Array.from({ length }, (_, at) => make(at));

  test('a title above the headings is left out, and said', () => {
    const text = file('Sales report,', '', 'order,city', '7,Oslo', '8,Rome');
    expect(namesIn(text)).toEqual(['order', 'city']);
    expect(inspect(text).rows).toBe(2);
    expect(inspect(text).questions[0]).toEqual({
      about: 'The whole file',
      found: '1 row above the headings was left out, such as "Sales report".',
      ask: 'Does it say something about the data?',
    });
    expect(found(file('Sales', 'May', 'a;b;c', '1;2;3', '4;5;6'))[0]).toBe(
      '2 rows above the headings were left out, such as "Sales".',
    );
  });

  test('a file with one column has no title', () => {
    expect(namesIn(file('city', 'Oslo', 'Rome'))).toEqual(['city']);
  });

  test('the line sep= says what stands between the cells', () => {
    const text = file('sep=;', 'a,b;c', 'Oslo;', 'Rome;x');
    expect(namesIn(text)).toEqual(['a,b', 'c']);
    expect(found(text)).toEqual(['1 of 2 rows is empty, such as row 3.']);
  });

  test('a comma in the headings is no separator', () => {
    const text = file('Name (last, first);City', 'Smith;Oslo', 'Jones;Rome');
    expect(namesIn(text)).toEqual(['Name (last, first)', 'City']);
    expect(
      namesIn(file('Name;City', 'Smith, J;Oslo', 'Jones, K;Rome')),
    ).toEqual(['Name', 'City']);
  });

  test('rows can have fewer cells than the headings', () => {
    expect(namesIn(file('a,b', '1', '2', '3'))).toEqual(['a', 'b']);
  });

  test('a space can stand before a quote', () => {
    const text = file('id, "name", city', '1, "Smith, J", Oslo');
    expect(namesIn(text)).toEqual(['id', 'name', 'city']);
    expect(found(text)).toEqual([]);
  });

  test.each([
    '%PDF-1.7\n1 0 obj',
    '<!DOCTYPE html>\n<p>a,b',
    '<html><body>\n1',
    '<?xml version="1.0"?>\n<a/>',
    '{"a": 1,\n"b": 2}',
    '[{"a": 1},\n{"a": 2}]',
  ])('another kind of file is refused: %s', (text) => {
    expect(inspect(text)).toEqual({
      problem:
        'This is not a CSV file. In a spreadsheet, choose Save as, and then CSV.',
    });
  });

  test('with 950,00 next to it, 12.000 is twelve thousand', () => {
    const [column] = inspect(
      file('bedrag;x', '950,00;a', '1.250,00;b', '12.000;c', '980,00;d'),
    ).columns;
    expect([column.lowest, column.highest]).toEqual(['950,00', '12.000']);
    const [other] = inspect(
      file('price;x', '9.50;a', '12.000;c', '80,5;d'),
    ).columns;
    expect([other.lowest, other.highest]).toEqual(['9.50', '80,5']);
  });

  test('a price that is no number is asked about', () => {
    const text = file('price', '$5', '$6.50', '$7', '$8', 'abc');
    expect(found(text)).toEqual([
      '1 of 5 values isn\'t a number, such as "abc" in row 6.',
    ]);
  });

  test('damaged letters and formulas that went wrong', () => {
    const text = file(
      'name,sum',
      'Bj\u00c3\u00b6rn,Oslo',
      'Zo\ufffd,#REF!',
      'Ann,x',
    );
    expect(found(text)).toEqual([
      '2 values have damaged letters, such as "Bj\u00c3\u00b6rn" in row 2.',
      '1 cell has a formula that went wrong, such as "#REF!" in row 3.',
    ]);
    expect(found(file('name', '\u00c3 la carte', 'S\u00c3O'))).toEqual([]);
  });

  test('the N of a compass is no "no"', () => {
    const text = file('wind', ...many(12, (at) => 'NESW'[at % 4]));
    expect(found(text).filter((one) => /mixed|no yes/.test(one))).toEqual([]);
    expect(inspect(text).columns[0].kind).toBe('text');
    expect(inspect(file('ok', 'y', 'n', 'Y')).columns[0].kind).toBe('yesno');
  });

  test('many numbers that are far are how the numbers are', () => {
    const with_ = (far) =>
      file('sum', ...many(100, (at) => (at < far ? 9000 + at : 100 + at)));
    const isFar = (one) => one.includes('far from');
    expect(found(with_(3)).some(isFar)).toBe(true);
    expect(found(with_(4)).some(isFar)).toBe(false);
  });

  test('a price that comes back is fine, and an email or an order is not', () => {
    const asks = (values) =>
      found(file('x', ...values, values[0])).some((one) =>
        one.startsWith('Nearly every'),
      );
    expect(asks(many(40, (at) => `${100 + at * 37}`))).toBe(false);
    expect(asks(many(40, (at) => `${at}.50`))).toBe(false);
    expect(asks(many(40, (at) => `${1001 + at}`))).toBe(true);
    expect(asks(many(40, (at) => `${10000 + at * 2111}`))).toBe(true);
    expect(asks(many(40, (at) => `ann${at}@example.com`))).toBe(true);
  });
});

describe('small things in what is said and read', () => {
  const file = (...rows) => rows.join('\n');
  const many = (length, make) => Array.from({ length }, (_, at) => make(at));

  test('damaged letters and wrong formulas, one and more, with a question', () => {
    const asked = (text) =>
      inspect(text)
        .questions.filter(({ found }) => /damaged|formula/.test(found))
        .map(({ found, ask }) => [found, ask]);
    expect(asked(file('a,b', 'Zo\ufffd,#REF!', 'x,#N/A!', 'y,z'))).toEqual([
      [
        '1 value has damaged letters, such as "Zo\ufffd" in row 2.',
        'Can the file be sent again, saved as UTF-8?',
      ],
      [
        '1 cell has a formula that went wrong, such as "#REF!" in row 2.',
        'What should be there?',
      ],
    ]);
    expect(asked(file('b', '#REF!', '#DIV/0!', 'z'))[0][0]).toBe(
      '2 cells have a formula that went wrong, such as "#REF!" in row 2.',
    );
  });

  test('a quote without an end keeps what comes after it, and asks', () => {
    const { rows, questions } = inspect(file('a,b', '1,2', '3,"x', '4,5'));
    expect(rows).toBe(2);
    expect(questions[0]).toEqual({
      about: 'The whole file',
      found:
        'A double quote in row 3 is never closed, so everything after it is in one cell.',
      ask: 'Where should it end?',
    });
  });

  test('a separator at the very end is an empty cell', () => {
    const last = (text) => inspect(text).questions.map(({ found }) => found);
    expect(last('a,b\n1,2\n3,')).toEqual([
      '1 of 2 rows is empty, such as row 3.',
    ]);
  });

  test('five columns with the same heading are named, and six are counted', () => {
    const same = (number) =>
      inspect(
        file(many(number, () => 'x').join(), many(number, () => 'y').join()),
      ).questions.find(({ found }) => found.startsWith('Columns')).found;
    expect(same(5)).toBe('Columns 1, 2, 3, 4 and 5 have the same heading.');
    expect(same(6)).toBe(
      'Columns 1, 2, 3, 4 and 2 more have the same heading.',
    );
  });

  test('old Mac line ends, and sep= only on the first line', () => {
    expect(inspect('a,b\r1,2\r3,4').rows).toBe(2);
    expect(inspect(file('a,b', 'sep=;', '1,2')).rows).toBe(2);
  });

  test('a page or JSON in the middle of a file is text', () => {
    expect(inspect(file('a', 'x', '<html>')).problem).toBeUndefined();
  });

  test('the first and the last of two dates that are the same', () => {
    const [column] = inspect(
      file('day', '2027-05-03', '2027/05/03', '2027-05-03 10:00'),
    ).columns;
    expect([column.lowest, column.highest]).toEqual([
      '2027-05-03',
      '2027-05-03',
    ]);
  });

  test('orders are names when all are close, or all are long', () => {
    const asks = (values) =>
      inspect(file('x', ...values, values[0])).questions.some(({ found }) =>
        found.startsWith('Nearly every'),
      );
    // Four digits, and 40 of them over more than 400.
    expect(asks(many(40, (at) => `${1001 + at * 11}`))).toBe(false);
    expect(asks(many(40, (at) => `${1001 + at * 10}`))).toBe(true);
    // One of them is longer.
    expect(asks([...many(40, (at) => `${10000 + at * 2111}`), '1234567'])).toBe(
      false,
    );
    // One of them is no whole number.
    expect(asks([...many(40, (at) => `${1001 + at}`), '1.5'])).toBe(false);
  });
});
