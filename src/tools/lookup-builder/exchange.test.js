import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { toCsv } from '../../lib/export.js';
import { fromCsv, fromText } from '../../lib/sheet/in.js';
import { csvColumns, csvRows, toMarkdown } from '../../lib/sheet/out.js';
import { createItem } from '../../lib/sheet/work.js';
import { columnsOf, formulasFor, isBrought } from './formulas.js';
import { sheet, STATUS } from './logic.js';

const NOW = '2027-05-20T09:00:00.000Z';
const columns = (first, second, ...back) => [
  ...first.map((name) => ({ name, table: 'first', bring: 'no' })),
  ...second.map((name) => ({
    name,
    table: 'second',
    bring: back.includes(name) ? 'yes' : 'no',
  })),
];
const itemOf = (title, parts = {}) => {
  const item = { ...createItem(sheet, title, NOW), title, ...parts };
  return {
    ...item,
    columns: item.columns.map((column, index) => ({
      id: `c${index}`,
      at: '',
      ...column,
    })),
  };
};

const PRICE = itemOf('Price for each order', {
  find: 'Product ID',
  findKind: 'text',
  sheet: 'Prices',
  match: 'ID',
  matchKind: 'text',
  lastRow: '90',
  none: 'not found',
  keep: 'The 3 without a match are gift cards',
  columns: columns(
    ['Order', 'Product ID'],
    ['ID', 'Name', 'Price', 'Supplier'],
    'Price',
    'Supplier',
  ),
});
// The column that comes back is to the left, and the cells are somewhere else.
const TAX = itemOf('Twice', {
  mode: 'steps',
  program: 'sheets',
  semicolon: 'yes',
  firstCell: 'C5',
  secondCell: 'F9',
  find: 'Income',
  match: 'From',
  findKind: 'number',
  matchKind: 'number',
  lastRow: '20',
  columns: columns(['Income'], ['Rate', 'From'], 'Rate'),
});
const ODD = itemOf('Twice', {
  sheet: "It's | 2027",
  find: '=A1',
  match: '- **ID:** "x", y',
  findKind: 'date',
  findOrder: 'day',
  matchKind: 'date',
  matchOrder: 'month',
  lastRow: '5',
  none: "'007",
  keep: '# not a heading, | and `code`',
  columns: columns(
    ['=A1'],
    ['- **ID:** "x", y', 'a | b', '1.10', 'Pr\u00eds'],
    'a | b',
    '1.10',
    'Pr\u00eds',
  ),
});
const EMPTY = itemOf('Empty');
const ALL = [PRICE, TAX, ODD];

const csv = (...lookups) =>
  toCsv(csvColumns(sheet), csvRows(sheet, { lookups, selectedId: null }));
const markdown = (...lookups) =>
  lookups.map((one) => toMarkdown(sheet, one)).join('\n');
// Everything that was chosen, and the formulas. A column that isn't used gets another
// name, because no file says how it is called.
const partsOf = (item) => {
  const own = Object.fromEntries(
    Object.entries(item).filter(
      ([part]) => !['id', 'updatedAt', 'columns'].includes(part),
    ),
  );
  const places = (which, is) =>
    columnsOf(item, which).flatMap((column, at) =>
      is(column) ? [[column.name, at]] : [],
    );
  return {
    ...own,
    find: places('first', ({ name }) => name === item.find),
    match: places('second', ({ name }) => name === item.match),
    back: places('second', isBrought),
    formulas: formulasFor(item),
  };
};

describe.each([
  ['AC-38: the CSV', (...all) => fromCsv(sheet, csv(...all))],
  ['AC-39: the Markdown', (...all) => fromText(sheet, markdown(...all))],
])('%s', (_, back) => {
  test.each(ALL.map((one, index) => [index, one]))(
    'comes back whole, lookup %i',
    (_nr, one) => {
      const { found } = back(one);
      expect(found.map(({ problem }) => problem)).toEqual([undefined]);
      expect(partsOf(found[0].value)).toEqual(partsOf(one));
    },
  );

  test('several come back in their order, also with the same title', () => {
    const { found } = back(...ALL, EMPTY);
    expect(found.map(({ value }) => value.title)).toEqual([
      'Price for each order',
      'Twice',
      'Twice',
      'Empty',
    ]);
    expect(found.slice(0, 3).map(({ value }) => partsOf(value))).toEqual(
      ALL.map(partsOf),
    );
    expect(found[3].status).toBe(STATUS.first);
  });
});

test('the export says "name" for the title, and has no value of a row', () => {
  const [header, one, two] = csv(PRICE).split('\r\n');
  expect(header.startsWith('\uFEFFname,for,how,first cell,')).toBe(true);
  expect(one).toContain(',Price,C,not found,,');
  expect(two).toContain(',Supplier,D,');
});

describe('what is refused, with the reason', () => {
  const start = 'name,bring back,column,match in first,column in first';
  test.each([
    [
      'a column that is no letter',
      `${start}\nOne,Price,12,ID,A\n`,
      /can't be the column of "Price"/,
    ],
    [
      'two names in one column',
      `${start}\nOne,Price,B,ID,A\nOne,Name,B,ID,A\n`,
      /can't both be column B/,
    ],
    [
      'more than 5 columns',
      `${start}\n${['a', 'b', 'c', 'd', 'e', 'f'].map((name) => `One,${name},,ID,A\n`).join('')}`,
      /can bring back 5 columns/,
    ],
    [
      'a column in front of the first cell',
      `${start},second cell\nOne,Price,B,ID,A,D2\n`,
      /The table starts in D/,
    ],
  ])('%s', (_, text, words) => {
    const { found } = fromCsv(sheet, text);
    expect(found[0].problem).toMatch(words);
  });
});

test('without letters, the columns follow each other', () => {
  const { found } = fromCsv(
    sheet,
    'name,match in first,match in second,bring back\nOne,ID,Code,Price\nOne,ID,Code,Name\n',
  );
  expect(
    columnsOf(found[0].value, 'second').map(({ name, bring }) => [name, bring]),
  ).toEqual([
    ['Code', 'no'],
    ['Price', 'yes'],
    ['Name', 'yes'],
  ]);
});

test('AC-50: the example in SKILL.md is ready', () => {
  const skill = readFileSync('src/tools/lookup-builder/SKILL.md', 'utf8');
  const { found } = fromText(sheet, skill);
  expect(found.map(({ status, detail }) => [status, detail])).toEqual([
    [STATUS.ready, '2 columns.'],
  ]);
});
