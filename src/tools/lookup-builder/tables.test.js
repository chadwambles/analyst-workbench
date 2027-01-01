import { describe, expect, test } from 'vitest';
import { createItem } from '../../lib/sheet/work.js';
import { sheet, withFound, withTable } from './logic.js';
import { hasNoHeadings } from '../../lib/columnNames.js';
import { readTable } from './tables.js';

const newItem = () => createItem(sheet, 'l1', '2027-05-20T09:00:00.000Z');
const namesOf = (item, which) =>
  item.columns.filter(({ table }) => table === which).map(({ name }) => name);
const table = (columns, rows = [columns.map(() => 'x')]) => ({ columns, rows });
const lines = (count, line = (nr) => `P-${nr}\t${nr}`) =>
  Array.from({ length: count }, (_, index) => line(index + 1)).join('\n');

describe('AC-6: reading a pasted table', () => {
  test.each([
    [
      'tabs, as Excel and Google Sheets copy them',
      'ID\tPrice\nP-01\t4.50\nP-02\t7',
      ['ID', 'Price'],
      [
        ['P-01', '4.50'],
        ['P-02', '7'],
      ],
    ],
    [
      'Windows lines and an empty line at the end',
      'ID\tPrice\r\nP-01\t4.50\r\n',
      ['ID', 'Price'],
      [['P-01', '4.50']],
    ],
    ['a CSV', 'ID,Price\nP-01,"1,200"\n', ['ID', 'Price'], [['P-01', '1,200']]],
    [
      'a CSV with semicolons',
      'ID;Name\nP-01;Lamp\n',
      ['ID', 'Name'],
      [['P-01', 'Lamp']],
    ],
    [
      'a cell with a line break',
      'ID\tName\nP-01\t"Desk\nlamp"\nP-02\tChair',
      ['ID', 'Name'],
      [
        ['P-01', 'Desk\nlamp'],
        ['P-02', 'Chair'],
      ],
    ],
    ['one column', 'ID\nP-01\nP-02', ['ID'], [['P-01'], ['P-02']]],
    [
      'accents, an emoji and signs in front',
      'ID\tName\n=A1\tCafé 🙂\n-5\t@home\n+1\tx',
      ['ID', 'Name'],
      [
        ['=A1', 'Café 🙂'],
        ['-5', '@home'],
        ['+1', 'x'],
      ],
    ],
    [
      'the same row twice',
      'ID\tName\nP-01\tLamp\nP-01\tLamp',
      ['ID', 'Name'],
      [
        ['P-01', 'Lamp'],
        ['P-01', 'Lamp'],
      ],
    ],
    [
      'an empty cell in the last column',
      'ID\tName\nP-01\t\nP-02\tLamp',
      ['ID', 'Name'],
      [
        ['P-01', ''],
        ['P-02', 'Lamp'],
      ],
    ],
  ])('%s', (_, text, columns, rows) => {
    for (const which of ['first', 'second']) {
      expect(readTable(text, which)).toEqual({ columns, rows });
    }
  });

  test('commas in the cells of a sheet are text', () => {
    const text =
      'ID\tColors\nP-01\tred, green, blue\nP-02\tred, white, gray\nP-03\tred, black, pink';
    expect(readTable(text, 'second')).toEqual({
      columns: ['ID', 'Colors'],
      rows: [
        ['P-01', 'red, green, blue'],
        ['P-02', 'red, white, gray'],
        ['P-03', 'red, black, pink'],
      ],
    });
  });

  test('spaces in a cell stay, also hidden ones', () => {
    expect(
      readTable(
        'ID\tName\nP-01 \tLamp\n P-02\tChair\nP-03\u00a0\tDesk',
        'first',
      ).rows,
    ).toEqual([
      ['P-01 ', 'Lamp'],
      [' P-02', 'Chair'],
      ['P-03\u00a0', 'Desk'],
    ]);
  });
});

describe('R7: the headings', () => {
  test.each([
    [
      'ID\tName\t\tPrice\nP-01\tLamp\tred\t4',
      ['ID', 'Name', 'Column C', 'Price'],
    ],
    ['ID\tName\t   \nP-01\tLamp\tred', ['ID', 'Name', 'Column C']],
    ['\tName\nP-01\tLamp', ['Column A', 'Name']],
  ])('an empty one gets the letter of its column: %j', (text, columns) => {
    expect(readTable(text, 'second').columns).toEqual(columns);
  });

  test('the first row has them, also with one of them filled in', () => {
    expect(readTable('ID\t\nP-01\tLamp\nP-02\tChair', 'second')).toEqual({
      columns: ['ID', 'Column B'],
      rows: [
        ['P-01', 'Lamp'],
        ['P-02', 'Chair'],
      ],
    });
  });

  test.each([
    ['Name\tName\na\tb', ['Name', 'Name (2)']],
    [
      'Name\tID\tName\tName\na\t1\tb\tc',
      ['Name', 'ID', 'Name (2)', 'Name (3)'],
    ],
  ])('the same one twice gets a number: %j', (text, columns) => {
    expect(readTable(text, 'first').columns).toEqual(columns);
  });

  test('a number that is there already is not used again', () => {
    const { columns } = readTable('Name\tName (2)\tName\na\tb\tc', 'first');
    expect(columns).toHaveLength(3);
    expect(new Set(columns).size).toBe(3);
  });
});

describe('AC-7: the limits', () => {
  test.each([
    ['first', 1000],
    ['second', 5000],
  ])('the %s table can have %i rows', (which, count) => {
    const read = readTable(`ID\tPrice\n${lines(count)}`, which);
    expect(read).not.toHaveProperty('problem');
    expect(read.rows).toHaveLength(count);
  });

  test.each([
    ['first', 1001, '1,000'],
    ['second', 5001, '5,000'],
  ])('the %s table with %i rows is not read', (which, count, limit) => {
    const read = readTable(`ID\tPrice\n${lines(count)}`, which);
    expect(read).toEqual({ problem: expect.stringContaining(limit) });
  });

  const wide = (count) =>
    ['H', 'c']
      .map((start) =>
        Array.from({ length: count }, (_, nr) => `${start}${nr}`).join('\t'),
      )
      .join('\n');

  test.each(['first', 'second'])('20 columns fit in the %s table', (which) => {
    expect(readTable(wide(20), which).columns).toHaveLength(20);
    expect(readTable(wide(21), which)).toEqual({
      problem: expect.stringContaining('20'),
    });
  });

  test.each(['first', 'second'])('over 1 MB is not read: %s', (which) => {
    // 100 rows of 20,000 characters are 2 million.
    const text = `ID\tText\n${lines(100, (nr) => `${nr}\t${'a'.repeat(20000)}`)}`;
    expect(readTable(text, which)).toEqual({
      problem: expect.stringContaining('1 MB'),
    });
  });

  test.each(['', '   ', '\n\n'])('there is no table in %j', (text) => {
    expect(readTable(text, 'first')).toEqual({ problem: expect.any(String) });
    expect(readTable(text, 'first').problem.trim()).not.toBe('');
  });
});

describe('R7: the columns in the lookup', () => {
  test('each table has its own, in the order of the table', () => {
    const one = withTable(newItem(), 'first', table(['ID', 'Amount']));
    const two = withTable(one, 'second', table(['Price', 'ID', 'Name']));
    expect(namesOf(two, 'first')).toEqual(['ID', 'Amount']);
    expect(namesOf(two, 'second')).toEqual(['Price', 'ID', 'Name']);
    expect(two.columns.map(({ bring }) => bring)).toEqual(Array(5).fill('no'));
    expect(new Set(two.columns.map(({ id }) => id)).size).toBe(5);
    expect(two.columns.every(({ id }) => typeof id === 'string' && id)).toBe(
      true,
    );
  });

  test('20 for each table fit', () => {
    const names = Array.from({ length: 20 }, (_, nr) => `Column ${nr}`);
    const item = withTable(
      withTable(newItem(), 'first', table(names)),
      'second',
      table(names),
    );
    expect(namesOf(item, 'first')).toEqual(names);
    expect(namesOf(item, 'second')).toEqual(names);
  });

  test('a name is not longer than 80 characters, and still its own', () => {
    const start = 'a'.repeat(80);
    const read = readTable(`${start}b\t${start}c\n1\t2`, 'second');
    const names = namesOf(withTable(newItem(), 'second', read), 'second');
    expect(names).toHaveLength(2);
    expect(new Set(names).size).toBe(2);
    expect(names.every((name) => name.length <= 80)).toBe(true);
  });

  const chosen = () => {
    const item = withTable(
      withTable(newItem(), 'first', table(['ID', 'Amount'])),
      'second',
      table(['Nr', 'Name', 'Price']),
    );
    return {
      ...item,
      find: 'ID',
      match: 'Nr',
      columns: item.columns.map((column) => ({
        ...column,
        bring: column.name === 'Price' ? 'yes' : 'no',
      })),
    };
  };
  const brought = (item) =>
    item.columns.filter(({ bring }) => bring === 'yes').map(({ name }) => name);

  test('pasting again replaces a table, and leaves the other one', () => {
    const next = withTable(chosen(), 'second', table(['Price', 'Color', 'Nr']));
    expect(namesOf(next, 'first')).toEqual(['ID', 'Amount']);
    expect(namesOf(next, 'second')).toEqual(['Price', 'Color', 'Nr']);
  });

  test('choices stay for columns with the same names', () => {
    const next = withTable(chosen(), 'second', table(['Price', 'Color', 'Nr']));
    expect(next).toMatchObject({ find: 'ID', match: 'Nr' });
    expect(brought(next)).toEqual(['Price']);
    const other = withTable(chosen(), 'first', table(['Date', 'ID']));
    expect(other).toMatchObject({ find: 'ID', match: 'Nr' });
    expect(brought(other)).toEqual(['Price']);
  });

  test('choices go with a column that is gone', () => {
    const next = withTable(chosen(), 'second', table(['Code', 'Cost']));
    expect(next).toMatchObject({ find: 'ID', match: '' });
    expect(brought(next)).toEqual([]);
    expect(withTable(chosen(), 'first', table(['Code'])).find).toBe('');
  });

  test('the item that is given stays as it was', () => {
    const item = chosen();
    const before = structuredClone(item);
    const first = table(['ID']);
    const second = table(['Nr', 'Price']);
    withFound(withTable(item, 'second', second), { first, second });
    withFound(item, { first, second });
    expect(item).toEqual(before);
  });
});

// Every finding, with values that are nowhere else. Not one of them may be saved.
describe('AC-8: nothing that is saved is a value of a row', () => {
  const START = { mode: 'exact', findKind: '', matchKind: '' };
  const NUMBERS = { findKind: 'number', matchKind: 'number' };
  const LONG = 'Vera Quist '.repeat(30);
  test.each([
    ['all found', START, ['zq-77'], [['zq-77', 'Umbra']]],
    ['no match', START, ['zq-77', 'zq-78'], [['zq-79', 'Umbra']]],
    [
      'there twice',
      START,
      ['zq-77'],
      [
        ['zq-77', 'Umbra'],
        ['zq-77', 'Sepia'],
      ],
    ],
    ['a space', START, ['zq-77'], [['zq-77 ', 'Umbra']]],
    ['a sign', START, ['zq*77?'], [['zq-77', 'Umbra']]],
    ['too long', START, [LONG], [[LONG, 'Umbra']]],
    ['both kinds', START, ['zq-77', '73519'], [['73519', 'Umbra']]],
    [
      'the kinds differ',
      { findKind: 'number', matchKind: 'text' },
      ['73519'],
      [['73519', 'Umbra']],
    ],
    ['no kind yet', START, ['73519'], [['73519', 'Umbra']]],
    [
      'out of order, and below the first step',
      { ...NUMBERS, mode: 'steps' },
      ['11113'],
      [
        ['73519', 'Umbra'],
        ['62847', 'Sepia'],
      ],
    ],
  ])('%s', (_, choices, values, second) => {
    const tables = {
      first: table(
        ['ID', 'Who'],
        values.map((value) => [value, 'Vera Quist']),
      ),
      second: table(['ID', 'Color'], second),
    };
    const pasted = withTable(
      withTable(newItem(), 'first', tables.first),
      'second',
      tables.second,
    );
    const item = withFound(
      {
        ...pasted,
        ...choices,
        find: 'ID',
        match: 'ID',
        columns: pasted.columns.map((column) => ({
          ...column,
          bring: column.name === 'Color' ? 'yes' : 'no',
        })),
      },
      tables,
    );
    for (const saved of [pasted, item]) {
      const text = JSON.stringify(saved).toLowerCase();
      for (const row of [...tables.first.rows, ...second]) {
        for (const value of row) {
          expect(text).not.toContain(value.trim().toLowerCase());
        }
      }
    }
    // Only the parts of "Data", and what was found fits in them.
    expect(Object.keys(item).toSorted()).toEqual(
      Object.keys(newItem()).toSorted(),
    );
    for (const part of ['rows', 'secondRows', 'noMatch', 'twice']) {
      expect(item[part]).toMatch(/^\d{0,10}$/);
    }
    expect(item.other.length).toBeLessThanOrEqual(120);
  });
});

describe('a first row that is probably no heading', () => {
  test.each([
    ['4711', '12.50'],
    ['P-01', '12.50'],
    ['P-01', '4711'],
    ['2027-03-04', 'Lamp'],
    ['2026', '2027'],
    ['Vera', 'vera@example.com'],
  ])('%s and %s are asked about', (...columns) => {
    expect(hasNoHeadings({ columns })).toBe(true);
  });
  test.each([
    ['Product', 'Price'],
    ['Product', '2027'],
    ['Product', '1', '2', '53'],
    ['Product', 'Column B'],
  ])('%s and %s are headings', (...columns) => {
    expect(hasNoHeadings({ columns })).toBe(false);
  });
  test.each([
    [
      ['Vera', 'Rome', 'Open'],
      ['Sam', 'Rome', 'Open'],
    ],
    [
      ['Vera', 'USD 48213.77'],
      ['Sam', 'USD 1377.09'],
    ],
    [
      ['Vera', 'EMP-90417'],
      ['Sam', 'EMP-9018'],
    ],
  ])('%j above %j is data', (columns, row) => {
    expect(hasNoHeadings({ columns, rows: [row] })).toBe(true);
  });
  test.each([
    [
      ['Product', '1', '2'],
      ['Tea', '1', '4'],
    ],
    [
      ['Name', 'Q1 2026', 'Q2 2026'],
      ['Vera', '100', '200'],
    ],
    [
      ['Paid', 'City'],
      ['yes', 'Rome'],
    ],
  ])('%j above %j are headings', (columns, row) => {
    expect(hasNoHeadings({ columns, rows: [row] })).toBe(false);
  });
});
