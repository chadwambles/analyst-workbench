import { describe, expect, test } from 'vitest';
import { dateOrder, prepare } from './rows.js';

const one = (heading, values) =>
  prepare({ headings: [heading], rows: values.map((value) => [value]) });
const columnOf = (heading, values) => one(heading, values).columns[0];
const namesOf = (...headings) =>
  prepare({ headings, rows: [headings.map((_, nr) => `text ${nr}`)] });
const names = (...headings) =>
  namesOf(...headings).columns.map(({ name }) => name);
// Whole numbers that are all different, from 501.
const different = (count) =>
  Array.from({ length: count }, (_, nr) => String(501 + nr));

describe('AC-6: the kind of each column', () => {
  test.each([
    ['whole numbers', ['3', '12', '3'], 'number'],
    ['zero and less than zero', ['0', '-3', '-0.5'], 'number'],
    ['decimals', ['1.5', '0.25', '10'], 'number'],
    ['a sign for money', ['$5', '€7', '£9.50'], 'number'],
    ['a comma for thousands', ['1,234', '1,234,567.89', '12'], 'number'],
    ['a percent sign', ['12%', '7.5%', '100%'], 'number'],
    ['parentheses', ['(500)', '20', '($1,200.00)'], 'number'],
    ['15 digits', ['123456789012345', '3'], 'number'],
    ['16 digits', ['1234567890123456', '1234567890123457'], 'code'],
    ['zeros in front', ['0012', '0013'], 'code'],
    // One zero in front is enough: a sheet would change that one.
    ['zeros in front of some', ['02134', '10001', '90210'], 'code'],
    ['dates', ['2027-03-04', '2027-12-31'], 'date'],
    ['dates in the way of a sheet', ['3/4/2027', '14/3/2027'], 'date'],
    ['29 February in a leap year', ['2028-02-29'], 'date'],
    ['words', ['North', 'South'], 'text'],
    ['IDs with letters', ['C-104', 'C-105'], 'text'],
    ['accents and emoji', ['Zürich', '🙂'], 'text'],
    ['text that starts with a sign', ['=A1', '+x', '-x', '@x'], 'text'],
    ['nothing', ['', ''], 'empty'],
  ])('%s', (_, values, kind) => {
    expect(columnOf('Thing', values).kind).toBe(kind);
  });

  // R11 counts what isn't a number or a date in such a column, so a few don't
  // change its kind.
  test('a few texts and empty cells leave the kind as it is', () => {
    const numbers = Array.from({ length: 20 }, (_, nr) => String(nr % 7));
    const dates = Array.from({ length: 20 }, () => '2027-03-04');
    expect(columnOf('Amount', [...numbers, 'n/a', 'soon', '']).kind).toBe(
      'number',
    );
    expect(columnOf('Day', [...dates, 'soon', 'later', '']).kind).toBe('date');
  });

  test('every column comes in, in order, with every row', () => {
    const table = prepare({
      headings: ['Region', 'Amount', 'Day', 'Zip', 'Note'],
      rows: [
        ['North', '10', '2027-03-04', '02134', ''],
        ['South', '20.5', '2027-03-05', '10001', ''],
      ],
    });
    expect(table.columns).toEqual([
      { name: 'Region', kind: 'text', use: '' },
      { name: 'Amount', kind: 'number', use: 'amount' },
      { name: 'Day', kind: 'date', use: '' },
      { name: 'Zip', kind: 'code', use: 'id' },
      { name: 'Note', kind: 'empty', use: '' },
    ]);
    expect(table.rows).toHaveLength(2);
    expect(table.unnamed).toEqual([]);
  });

  test('what is given is not changed', () => {
    const headings = Object.freeze(['Amount', '', 'Amount']);
    const rows = Object.freeze([Object.freeze(['1', '2', '3'])]);
    prepare({ headings, rows });
    expect(headings).toEqual(['Amount', '', 'Amount']);
    expect(rows).toEqual([['1', '2', '3']]);
  });
});

describe('R7: the headings', () => {
  test('an empty one has the letter of its column', () => {
    const table = namesOf('Region', 'Amount', '', '  ');
    expect(table.columns.map(({ name }) => name)).toEqual([
      'Region',
      'Amount',
      'Column C',
      'Column D',
    ]);
    expect(table.unnamed).toEqual(['C', 'D']);
  });
  test('after Z comes AA', () => {
    const headings = Array.from({ length: 28 }, (_, nr) => `Name ${nr}`);
    headings[25] = '';
    headings[26] = '';
    headings[27] = '';
    const table = namesOf(...headings);
    expect(table.unnamed).toEqual(['Z', 'AA', 'AB']);
    expect(table.columns[26].name).toBe('Column AA');
  });
  test('the same twice gets a number', () => {
    expect(names('Amount', 'Region', 'Amount')).toEqual([
      'Amount',
      'Region',
      'Amount (2)',
    ]);
    expect(names('Amount', 'Amount', 'Amount')).toEqual([
      'Amount',
      'Amount (2)',
      'Amount (3)',
    ]);
  });
  test.each([
    ['a number that is there already', ['Amount', 'Amount (2)', 'Amount']],
    ['the name of an empty one', ['Column B', '', 'Column B']],
    ['long ones', ['x'.repeat(200), 'x'.repeat(200), 'x'.repeat(200)]],
  ])('no two are the same: %s', (_, headings) => {
    const found = names(...headings);
    expect(new Set(found).size).toBe(headings.length);
    for (const name of found) expect(name.length).toBeLessThanOrEqual(80);
  });
  test('80 characters stay as they are', () => {
    expect(names('x'.repeat(80))).toEqual(['x'.repeat(80)]);
  });
});

describe('R9: what a column of numbers is', () => {
  // The same number twice, so that the values say nothing.
  const PLAIN = ['12', '7', '12', '30'];
  test.each([
    ['ID', 'id'],
    ['Customer ID', 'id'],
    ['customer id', 'id'],
    ['customer_id', 'id'],
    ['CustomerID', 'id'],
    ['Order No', 'id'],
    ['Number', 'id'],
    ['Phone number', 'id'],
    ['Product Code', 'id'],
    ['Key', 'id'],
    ['Zip', 'id'],
    ['Postal code', 'id'],
    ['Average', 'rate'],
    ['Avg order', 'rate'],
    ['Rate', 'rate'],
    ['Conversion rate', 'rate'],
    ['Discount %', 'rate'],
    ['Percent paid', 'rate'],
    ['Share', 'rate'],
    ['Ratio', 'rate'],
    ['Revenue per customer', 'rate'],
    ['Price each', 'rate'],
    ['Amount', 'amount'],
    ['Quantity', 'amount'],
    ['Number of orders', 'amount'],
    // The words of R9 are whole words: these only have the same letters.
    ['Paid', 'amount'],
    ['Casino', 'amount'],
    ['Monkey', 'amount'],
    ['Period', 'amount'],
    ['Corporate', 'amount'],
  ])('%s: %s', (name, use) => {
    expect(columnOf(name, PLAIN)).toEqual({ name, kind: 'number', use });
  });

  test('a percent sign in the values makes a rate', () => {
    expect(columnOf('Growth', ['12%', '7%', '12%']).use).toBe('rate');
  });

  test.each([
    ['20 rows, all different', 'Thing', different(20), 'id'],
    ['19 rows, all different', 'Thing', different(19), 'amount'],
    ['one of them twice', 'Thing', [...different(20), '501'], 'amount'],
    ['one with decimals', 'Thing', [...different(20), '7.5'], 'amount'],
    ['a name that says amount', 'Amount', different(20), 'amount'],
    ['also in more words', 'Total amount', different(40), 'amount'],
  ])('whole numbers, %s', (_, name, values, use) => {
    expect(columnOf(name, values).use).toBe(use);
  });

  test.each([
    ['1900 to 2100', 'Year', ['1900', '2027', '2100', '2027'], 'category'],
    ['in more words', 'Fiscal year', ['2026', '2027', '2026'], 'category'],
    ['1899', 'Year', ['1899', '2027', '2027'], 'amount'],
    ['2101', 'Year', ['2101', '2027', '2027'], 'amount'],
    ['decimals', 'Year', ['2026.5', '2027', '2027'], 'amount'],
    ['another name', 'Amount', ['2026', '2027', '2026'], 'amount'],
    // Both the first and the second row of R9 say something here. The name says that
    // it is a year, so that wins.
    [
      '20 different years',
      'Year',
      Array.from({ length: 20 }, (_, nr) => String(2001 + nr)),
      'category',
    ],
  ])('a year: %s', (_, name, values, use) => {
    expect(columnOf(name, values).use).toBe(use);
  });

  test.each([
    ['an ID with letters', 'Customer ID', ['C-104', 'C-105'], 'text', 'id'],
    ['an ID with zeros', 'Customer ID', ['0012', '0013'], 'code', 'id'],
    ['a text', 'Region', ['North', 'South'], 'text', ''],
    ['a date', 'Day', ['2027-03-04'], 'date', ''],
  ])('not of numbers: %s', (_, name, values, kind, use) => {
    expect(columnOf(name, values)).toEqual({ name, kind, use });
  });
});

describe('AC-18: which comes first in a date', () => {
  const orderOf = (...values) => dateOrder(one('Day', values), 'Day');
  test('without proof it is open, with the first value as the example', () => {
    expect(orderOf('2027-03-14', '3/4/2027', '5/6/2027')).toEqual({
      order: '',
      isOpen: true,
      example: '3/4/2027',
    });
  });
  test.each([
    ['14/3/2027', 'dmy'],
    ['3/14/2027', 'mdy'],
    ['13/12/2027', 'dmy'],
    ['12/13/2027', 'mdy'],
  ])('%s proves %s', (proof, order) => {
    expect(orderOf('3/4/2027', proof)).toMatchObject({ order, isOpen: false });
  });
  test('12 is no proof', () => {
    expect(orderOf('12/11/2027')).toEqual({
      order: '',
      isOpen: true,
      example: '12/11/2027',
    });
  });
  test.each([
    ['the year first', ['2027-03-04']],
    ['the month as a word', ['4 March 2027']],
    ['the same day and month', ['3/3/2027']],
    ['an empty cell', ['2027-03-04', '']],
  ])('nothing to ask: %s', (_, values) => {
    expect(orderOf(...values)).toMatchObject({ order: '', isOpen: false });
  });
  test('it is about the column that is asked for', () => {
    const table = prepare({
      headings: ['Ordered', 'Paid on'],
      rows: [['3/4/2027', '14/3/2027']],
    });
    expect(dateOrder(table, 'Ordered').isOpen).toBe(true);
    expect(dateOrder(table, 'Paid on')).toMatchObject({
      order: 'dmy',
      isOpen: false,
    });
  });
});
