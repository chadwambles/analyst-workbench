import { describe, expect, test } from 'vitest';
import { findingsFor } from './found.js';
import { prepare } from './rows.js';

const NOW = '2027-05-20T09:00:00.000Z';
const cut = (line) => line.split('|');
const tableOf = (headings, lines) =>
  prepare({ headings: cut(headings), rows: lines.map(cut) });
const ask = (table, answers) => ({
  id: 'p1',
  title: 'Untitled pivot',
  program: 'excel',
  kind: 'each',
  measure: 'sum',
  value: '',
  by: '',
  across: '',
  date: '',
  step: 'month',
  filter: '',
  keepOnly: '',
  order: '',
  size: String(table.rows.length),
  columns: table.columns.map((column, nr) => ({ id: `c${nr}`, ...column })),
  keeps: [],
  updatedAt: NOW,
  ...answers,
});
const find = (table, answers) => findingsFor(table, ask(table, answers));
const kinds = (table, answers) =>
  find(table, answers).map(({ finding }) => finding);
const times = (count, make) =>
  Array.from({ length: count }, (_, nr) => make(nr));
const EACH = { kind: 'each', value: 'Amount', by: 'Region' };
const COUNT = { kind: 'each', measure: 'count', by: 'Region' };
const TIME = { kind: 'time', value: 'Amount', date: 'Day', step: 'month' };
const CLEAN = tableOf('Region|Amount|Status|Day', [
  'North|10|Paid|2027-03-04',
  'South|20|Open|2027-04-05',
  'North|10|Paid|2028-02-29',
]);

describe('nothing is found', () => {
  test.each([
    ['a total', EACH],
    ['an average', { ...EACH, measure: 'average' }],
    ['a count', COUNT],
    ['over time', TIME],
    ['a share', { ...EACH, kind: 'share' }],
    ['different ones', { ...EACH, kind: 'different', value: 'Status' }],
    ['side by side', { ...EACH, across: 'Status' }],
    ['no question yet', { kind: '' }],
  ])('%s', (_, answers) => {
    expect(find(CLEAN, answers)).toEqual([]);
  });
});

describe('AC-19: a total of IDs or years', () => {
  const table = tableOf('Region|Customer ID|Year|Amount', [
    'North|101|2026|5',
    'South|102|2027|6',
    'North|103|2027|5',
  ]);
  test('an ID, and a count is offered', () => {
    expect(find(table, { ...EACH, value: 'Customer ID' })).toEqual([
      {
        finding: 'ids',
        column: 'Customer ID',
        words:
          'Customer ID is an ID. Adding up IDs gives a number that means nothing. Did you want to count them?',
      },
    ]);
  });
  // The spec has no words for a year. Those for an ID would be wrong.
  test('a year', () => {
    const [found, ...others] = find(table, { ...EACH, value: 'Year' });
    expect(others).toEqual([]);
    expect(found).toMatchObject({ finding: 'ids', column: 'Year' });
    expect(found.words).toContain('Year');
    expect(found.words).not.toContain('Year is an ID');
  });
  test.each([
    ['an average', { ...EACH, measure: 'average' }],
    ['a share of the total', { ...EACH, kind: 'share' }],
    [
      'a total over time',
      { kind: 'time', date: 'Day', step: 'month' },
      'Region|Customer ID|Day',
      ['North|101|2027-03-04', 'North|102|2027-03-05'],
    ],
  ])('%s of an ID', (_, answers, headings, lines) => {
    const rows = headings ? tableOf(headings, lines) : table;
    expect(kinds(rows, { ...answers, value: 'Customer ID' })).toEqual(['ids']);
  });
  test.each([
    ['an amount', EACH],
    ['the lowest ID', { ...EACH, value: 'Customer ID', measure: 'lowest' }],
    ['the highest year', { ...EACH, value: 'Year', measure: 'highest' }],
    ['a count', { ...COUNT, value: 'Customer ID' }],
    [
      'different IDs',
      { ...EACH, kind: 'different', value: 'Customer ID', measure: 'sum' },
    ],
    ['years side by side', { ...EACH, across: 'Year' }],
    ['a total for each year', { ...EACH, by: 'Year' }],
  ])('left alone: %s', (_, answers) => {
    expect(kinds(table, answers)).toEqual([]);
  });

  // The rule of 20 rows in R9.
  const numbered = (count) =>
    tableOf(
      'Region|Thing',
      times(count, (nr) => `North|${501 + nr}`),
    );
  test.each([
    [19, []],
    [20, ['ids']],
  ])('%i different whole numbers', (count, expected) => {
    expect(kinds(numbered(count), { ...EACH, value: 'Thing' })).toEqual(
      expected,
    );
  });
  test('AC-25: left alone when the visitor says it is an amount', () => {
    const table20 = numbered(20);
    const columns = table20.columns.map((column) => ({
      ...column,
      use: column.name === 'Thing' ? 'amount' : column.use,
    }));
    // In the table and in the saved work, so that it holds for both.
    expect(kinds({ ...table20, columns }, { ...EACH, value: 'Thing' })).toEqual(
      [],
    );
  });
});

describe('AC-20: an average of averages', () => {
  const table = tableOf('Region|Rate|Amount', [
    'North|3|5',
    'South|4|6',
    'North|3|5',
  ]);
  test('an average', () => {
    expect(find(table, { ...EACH, value: 'Rate', measure: 'average' })).toEqual(
      [
        {
          finding: 'average',
          column: 'Rate',
          words:
            'Rate is worked out for each row, such as an average, a price for one or a percentage. Its average counts a small row as much as a large one. Use the two columns that it was made from.',
        },
      ],
    );
  });
  test('a total', () => {
    expect(find(table, { ...EACH, value: 'Rate' })).toMatchObject([
      { finding: 'average', column: 'Rate' },
    ]);
  });
  test.each([
    ['the average of an amount', { ...EACH, measure: 'average' }],
    ['the highest rate', { ...EACH, value: 'Rate', measure: 'highest' }],
    ['the lowest rate', { ...EACH, value: 'Rate', measure: 'lowest' }],
    ['a count', { ...COUNT, value: 'Rate' }],
  ])('left alone: %s', (_, answers) => {
    expect(kinds(table, answers)).toEqual([]);
  });
});

describe('AC-21: people counted twice', () => {
  const people = (rows, ids) =>
    tableOf(
      'Region|Customer ID',
      times(rows, (nr) => `North|C-${100 + (nr % ids)}`),
    );
  test('it gives both numbers', () => {
    expect(find(people(340, 212), COUNT)).toEqual([
      {
        finding: 'twice',
        column: 'Customer ID',
        words:
          'This counts rows, not customers. There are 340 rows and 212 different values in Customer ID.',
      },
    ]);
  });
  test('one of them twice is enough', () => {
    expect(kinds(people(30, 29), COUNT)).toEqual(['twice']);
    expect(kinds(people(30, 30), COUNT)).toEqual([]);
  });
  test('over time too', () => {
    const table = tableOf('Day|Customer ID', [
      '2027-03-04|C-1',
      '2027-03-05|C-1',
    ]);
    expect(
      kinds(table, { kind: 'time', measure: 'count', date: 'Day' }),
    ).toEqual(['twice']);
  });
  test('left alone when nothing is counted, or different ones are', () => {
    const table = tableOf('Region|Customer ID|Amount', [
      'North|C-1|5',
      'North|C-1|5',
    ]);
    expect(kinds(table, EACH)).toEqual([]);
    expect(
      kinds(table, { ...EACH, kind: 'different', value: 'Customer ID' }),
    ).toEqual([]);
  });
  test('left alone when only another column has the same twice', () => {
    const table = tableOf('Region|Order ID', ['North|C-1', 'North|C-2']);
    expect(kinds(table, COUNT)).toEqual([]);
  });
  // An empty cell is no customer, so two of them are no customer twice.
  test('left alone when only empty cells are there twice', () => {
    const table = tableOf('Region|Customer ID', [
      'North|C-1',
      'North|C-2',
      'North|C-3',
      'North|',
      'North|',
    ]);
    expect(kinds(table, COUNT)).toEqual([]);
  });
  // The count is of the rows that the filter keeps, so the finding is too.
  test('left alone when each is there once in the rows of the filter', () => {
    const table = tableOf('Region|Customer ID|Status', [
      'North|C-1|Paid',
      'North|C-2|Paid',
      'North|C-1|Open',
    ]);
    expect(kinds(table, COUNT)).toEqual(['twice']);
    expect(
      kinds(table, { ...COUNT, filter: 'Status', keepOnly: 'Paid' }),
    ).toEqual([]);
  });
});

describe('AC-22: the Data Model is no finding', () => {
  test.each(['excel', 'sheets'])('for %s', (program) => {
    expect(
      find(CLEAN, { ...EACH, kind: 'different', value: 'Status', program }),
    ).toEqual([]);
  });
});

describe('AC-23: dates that are text', () => {
  const dated = (...others) =>
    tableOf('Region|Day|Amount', [
      ...times(100, () => 'North|2027-03-04|5'),
      ...others.map((day) => `North|${day}|5`),
    ]);
  test('with their number', () => {
    const table = dated(...times(12, () => 'soon'));
    expect(find(table, TIME)).toEqual([
      {
        finding: 'dates',
        column: 'Day',
        words:
          "12 dates can't be read. With only one of those, Excel refuses to group by month. The date and number fixer can help.",
      },
    ]);
  });
  test('one is enough, and it is not "1 dates"', () => {
    const [found] = find(dated('soon'), TIME);
    expect(found).toMatchObject({ finding: 'dates', column: 'Day' });
    expect(found.words).toMatch(/^1 /);
    expect(found.words).not.toContain('1 dates');
  });
  test.each(['31/4/2027', '2027-02-29', '2027-13-01'])(
    'a day that is not there: %s',
    (day) => {
      expect(kinds(dated(day), TIME)).toEqual(['dates']);
    },
  );
  // Excel looks at the whole column when it groups, and not at the filter.
  test('also when the filter leaves them out', () => {
    const table = tableOf('Status|Day|Amount', [
      ...times(9, () => 'Paid|2027-03-04|5'),
      'Open|soon|5',
    ]);
    expect(
      kinds(table, { ...TIME, filter: 'Status', keepOnly: 'Paid' }),
    ).toEqual(['dates']);
  });
  test('left alone when the date is not used, or is only empty', () => {
    expect(kinds(dated('soon'), EACH)).toEqual([]);
    expect(kinds(dated(''), TIME)).toEqual(['empty']);
  });
});

describe('AC-23: numbers that are text', () => {
  const amounts = (...others) =>
    tableOf('Region|Amount', [
      ...times(20, (nr) => `North|${nr % 5}`),
      ...others.map((amount) => `North|${amount}`),
    ]);
  test('with their number and the first of them', () => {
    expect(find(amounts('n/a', 'soon', 'n/a'), EACH)).toEqual([
      {
        finding: 'numbers',
        column: 'Amount',
        words:
          "3 amounts aren't numbers, such as n/a. A pivot table leaves them out of the total, or counts in place of adding up.",
      },
    ]);
  });
  test('one is enough, and it is not "1 amounts"', () => {
    const [found] = find(amounts('soon'), EACH);
    expect(found).toMatchObject({ finding: 'numbers', column: 'Amount' });
    expect(found.words).toMatch(/^1 /);
    expect(found.words).toContain('soon');
    expect(found.words).not.toContain('1 amounts');
  });
  test.each(['average', 'lowest', 'highest'])('for the %s too', (measure) => {
    expect(kinds(amounts('soon'), { ...EACH, measure })).toEqual(['numbers']);
  });
  test('left alone: numbers in every way of R7, and empty cells', () => {
    const table = amounts('$1,200.50', '(500)', '1,234', '0', '-3', '');
    expect(kinds(table, EACH)).toEqual([]);
  });
  test('left alone when no amounts are used', () => {
    const table = amounts('soon');
    expect(kinds(table, COUNT)).toEqual([]);
    expect(kinds(table, { ...COUNT, value: 'Amount' })).toEqual([]);
  });
});

describe('AC-23: empty cells', () => {
  const table = tableOf('Region|Status|Amount|Day', [
    ...times(20, () => 'North|Paid|5|2027-03-04'),
    ...times(8, () => '|Paid|5|2027-03-04'),
    'North||5|2027-03-04',
    'North|Paid||2027-03-04',
    'North|Paid|5|',
  ]);
  test('with their number', () => {
    expect(find(table, EACH)).toEqual([
      {
        finding: 'empty',
        column: 'Region',
        words: '8 rows have no Region. They are together in (blank).',
      },
    ]);
  });
  test('one is not "1 rows"', () => {
    const [found] = find(table, { ...EACH, by: 'Status' });
    expect(found).toMatchObject({ finding: 'empty', column: 'Status' });
    expect(found.words).toMatch(/^1 /);
    expect(found.words).not.toContain('1 rows');
  });
  test('side by side has a finding of its own', () => {
    const found = find(table, { ...EACH, across: 'Status' });
    expect(found.map(({ finding }) => finding)).toEqual(['empty', 'empty']);
    expect(found.map(({ column }) => column).sort()).toEqual([
      'Region',
      'Status',
    ]);
  });
  test('the date too', () => {
    expect(find(table, TIME)).toMatchObject([
      { finding: 'empty', column: 'Day' },
    ]);
  });
  test('left alone in amounts and in columns that are not used', () => {
    const filled = tableOf('Region|Status|Amount', [
      'North|Paid|5',
      'North|Paid|5',
      'South||',
    ]);
    expect(kinds(filled, EACH)).toEqual([]);
  });
});

describe('AC-23: codes', () => {
  const STORES = ['0012|Paid|5', '0013|Open|6', '0012|Paid|5'];
  const table = tableOf('Store|Status|Amount', STORES);
  const words = 'Set the column to Text before you paste, or 0012 becomes 12.';
  test.each([
    ['in rows', { by: 'Store' }],
    ['in columns', { by: 'Status', across: 'Store' }],
  ])('zeros in front, %s', (_, answers) => {
    expect(find(table, { ...EACH, ...answers })).toEqual([
      { finding: 'code', column: 'Store', words },
    ]);
  });
  test.each([
    ['16 digits', '1234567890123456', ['code']],
    ['15 digits', '123456789012345', []],
    ['a zero alone', '0', []],
  ])('%s', (_, code, expected) => {
    const rows = tableOf('Store|Amount', [`${code}|5`, `${code}|6`]);
    expect(kinds(rows, { ...EACH, by: 'Store' })).toEqual(expected);
  });
  test('left alone when the column is not used', () => {
    expect(kinds(table, { ...EACH, by: 'Status' })).toEqual([]);
  });
});

describe('AC-23: a space too many', () => {
  test.each([
    ['in rows', { by: 'Region' }],
    ['in columns', { by: 'Status', across: 'Region' }],
  ])('at the end, %s', (_, answers) => {
    const table = tableOf('Region|Status|Amount', [
      'North|Paid|5',
      'North |Paid|5',
      'South|Paid|5',
    ]);
    expect(find(table, { ...EACH, ...answers })).toEqual([
      {
        finding: 'space',
        column: 'Region',
        words:
          'North is there twice, once with a space at the end. Take it out in your file, and open that again.',
      },
    ]);
  });
  // The words of the spec are only right for one at the end.
  test('in front', () => {
    const table = tableOf('Region|Amount', ['North|5', ' North|5']);
    const [found, ...others] = find(table, EACH);
    expect(others).toEqual([]);
    expect(found).toMatchObject({ finding: 'space', column: 'Region' });
    expect(found.words).toContain('North');
    expect(found.words).not.toContain('at the end');
  });
  test.each([
    ['every one has it', ['North |5', 'North |5', 'South|5']],
    ['a space in the middle', ['North East|5', 'NorthEast|5']],
    ['only capital letters', ['North|5', 'north|5']],
  ])('left alone: %s', (_, lines) => {
    expect(kinds(tableOf('Region|Amount', lines), EACH)).toEqual([]);
  });
  test('left alone when the column is not used', () => {
    const table = tableOf('Region|Status|Amount', [
      'North|Paid|5',
      'North|Paid |5',
    ]);
    expect(kinds(table, EACH)).toEqual([]);
  });
});

describe('AC-24: too large to read', () => {
  const tall = (count) =>
    tableOf(
      'Region|Amount',
      times(count, (nr) => `Region ${nr}|5`),
    );
  const wide = (count) =>
    tableOf(
      'Region|Team|Amount',
      times(count, (nr) => `North|Team ${nr}|5`),
    );
  test.each([51, 340])('%i rows', (count) => {
    expect(find(tall(count), EACH)).toEqual([
      {
        finding: 'large',
        column: '',
        words: `This gives ${count} rows. Nobody reads that. Choose a larger step, or a column with fewer values.`,
      },
    ]);
  });
  test('50 rows are fine', () => {
    expect(find(tall(50), EACH)).toEqual([]);
  });
  test('13 columns', () => {
    const [found, ...others] = find(wide(13), { ...EACH, across: 'Team' });
    expect(others).toEqual([]);
    expect(found).toMatchObject({ finding: 'large', column: '' });
    expect(found.words).toContain('13 columns');
  });
  test('12 columns are fine', () => {
    expect(find(wide(12), { ...EACH, across: 'Team' })).toEqual([]);
  });
  test('50 rows and 12 columns together are fine', () => {
    const table = tableOf(
      'Region|Team|Amount',
      times(600, (nr) => `Region ${nr % 50}|Team ${nr % 12}|5`),
    );
    expect(find(table, { ...EACH, across: 'Team' })).toEqual([]);
  });
  test('it is about the rows of the result, and not of the file', () => {
    const table = tableOf('Region|Amount|Status', [
      ...times(50, (nr) => `Region ${nr}|5|Paid`),
      'Another|5|Open',
    ]);
    expect(kinds(table, EACH)).toEqual(['large']);
    expect(
      kinds(table, { ...EACH, filter: 'Status', keepOnly: 'Paid' }),
    ).toEqual([]);
  });
  test('by day it is, and by month it is not', () => {
    // 28 days in each of two months.
    const table = tableOf(
      'Day|Amount',
      times(56, (nr) => {
        const day = String((nr % 28) + 1).padStart(2, '0');
        return `2027-0${nr < 28 ? 3 : 4}-${day}|5`;
      }),
    );
    expect(kinds(table, { ...TIME, step: 'day' })).toEqual(['large']);
    expect(kinds(table, TIME)).toEqual([]);
  });
});

test('R11: more than one, in the order of the table', () => {
  const table = tableOf('Region|Rate', [
    'North |3',
    'North|3',
    '|3',
    ...times(60, (nr) => `Region ${nr}|${nr % 5}`),
    'North|n/a',
  ]);
  expect(kinds(table, { ...EACH, value: 'Rate', measure: 'average' })).toEqual([
    'average',
    'numbers',
    'empty',
    'space',
    'large',
  ]);
});

test('a code is also found in what is counted and in the filter', () => {
  const table = tableOf('Region|Store|Amount', ['North|0012|1', 'North|12|2']);
  const words = 'Set the column to Text before you paste, or 0012 becomes 12.';
  const different = {
    ...EACH,
    kind: 'different',
    value: 'Store',
    by: 'Region',
  };
  expect(find(table, different)).toEqual([
    { finding: 'code', column: 'Store', words },
  ]);
  const filtered = { ...EACH, by: 'Region', filter: 'Store', keepOnly: '0012' };
  expect(find(table, filtered)).toEqual([
    { finding: 'code', column: 'Store', words },
  ]);
  // With 0012 as 12, a filter on 12 keeps both stores.
  expect(find(table, { ...filtered, keepOnly: '12' })).toEqual([
    { finding: 'code', column: 'Store', words },
  ]);
  expect(find(table, { ...filtered, keepOnly: '13' })).toEqual([]);
});
