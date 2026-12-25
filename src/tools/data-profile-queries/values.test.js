import { describe, expect, test } from 'vitest';
import { readAllowed, readFoundIn, readName } from './values.js';

const allow = (type, allowed) => readAllowed({ type, allowed });

describe('R3. A name', () => {
  const parts = (text, most = 3) =>
    readName(text, most).parts?.map(({ name, quoted }) =>
      quoted ? `<${name}>` : name,
    );

  test.each([
    ['orders', ['orders']],
    [' sales . orders ', ['sales', 'orders']],
    ['shop.sales.orders', ['shop', 'sales', 'orders']],
    ['"Order Lines"', ['<Order Lines>']],
    ['[dbo].[Order.Lines]', ['<dbo>', '<Order.Lines>']],
    ['`a``b`.c', ['<a`b>', 'c']],
    ['"say ""hi"""', ['<say "hi">']],
    ['[a]]b]', ['<a]b>']],
    ['unit price', ['unit price']],
  ])('%j is read', (text, expected) => {
    expect(parts(text)).toEqual(expected);
  });

  test.each([
    ['"orders', 'the name has an open quote.'],
    ['[orders', 'the name has an open quote.'],
    ['sales.', 'the name has an empty part.'],
    ['.orders', 'the name has an empty part.'],
    ['a..b', 'the name has an empty part.'],
    ['""', 'the name has an empty part.'],
    ['"a"b', 'the name has text right after a quote.'],
    ['a.b.c.d', 'the name has 4 parts. The limit is 3.'],
  ])('%j is refused', (text, problem) => {
    expect(readName(text, 3)).toEqual({ problem });
  });

  test('a period in the name of a column needs quotes', () => {
    expect(readName('unit.price', 1).problem).toContain('needs quotes');
    expect(parts('"unit.price"', 1)).toEqual(['<unit.price>']);
  });
});

describe('R5. Allowed values of a number', () => {
  test.each([
    ['0 to 100', { low: '0', high: '100' }],
    ['-5 TO 5.50', { low: '-5', high: '5.5' }],
    ['from 0', { low: '0' }],
    ['up to 100', { high: '100' }],
    ['5 to 5', { low: '5', high: '5' }],
    ['From 0 to 100', { low: '0', high: '100' }],
    ['-1.5 to -1.25', { low: '-1.5', high: '-1.25' }],
    ['1, 2, 3', { values: ['1', '2', '3'] }],
    ['1,2,3', { values: ['1', '2', '3'] }],
    ['100, 200', { values: ['100', '200'] }],
    ['1, , 01, 1.0', { values: ['1'] }],
    ['.5', { values: ['0.5'] }],
    ['-0', { values: ['0'] }],
    ['7', { values: ['7'] }],
  ])('%j is read', (text, expected) => {
    expect(allow('number', text)).toEqual(expected);
  });

  test.each(['1,000', '100,200', '0 to 1,000', '1,000,000'])(
    '%j has a comma inside a number',
    (text) => {
      expect(allow('number', text)).toEqual({
        problem: 'type numbers without commas inside them, such as 1000.',
      });
    },
  );

  test.each([
    ['abc', '"abc" is not a number.'],
    ['0-100', '"0-100" is not a number.'],
    ['1, two', '"two" is not a number.'],
    ['from abc', '"abc" is not a number.'],
    ['1e5', '"1e5" is not a number.'],
    [',', '"," is not a number.'],
    ['100 to 0', 'the lowest is above the highest.'],
    ['10 to 9', 'the lowest is above the highest.'],
    ['0.5 to 0.25', 'the lowest is above the highest.'],
    [
      '9007199254740993 to 9007199254740992',
      'the lowest is above the highest.',
    ],
    ['0 to 5 to 9', '"5 to 9" is not a number.'],
  ])('%j is refused', (text, problem) => {
    expect(allow('number', text)).toEqual({ problem });
  });
});

describe('R5. Allowed values of a date', () => {
  test.each([
    ['2020-01-01 to today', { low: '2020-01-01', high: 'today' }],
    ['from 2024-02-29', { low: '2024-02-29' }],
    ['up to Today', { high: 'today' }],
    ['from 2020-01-01 to today', { low: '2020-01-01', high: 'today' }],
    ['2030-01-01 to today', { low: '2030-01-01', high: 'today' }],
  ])('%j is read, for both types', (text, expected) => {
    expect(allow('date', text)).toEqual(expected);
    expect(allow('datetime', text)).toEqual(expected);
  });

  test.each([
    ['up to 2026-02-30', '2026-02-30 is not a date. Write it like 2026-01-31.'],
    ['from 2023-02-29', '2023-02-29 is not a date. Write it like 2026-01-31.'],
    ['from 31/01/2026', '31/01/2026 is not a date. Write it like 2026-01-31.'],
    ['from 0000-01-01', '0000-01-01 is not a date. Write it like 2026-01-31.'],
    ['2026-02-01 to 2026-01-01', 'the lowest is above the highest.'],
    ['2026-01-31', 'write "from 2026-01-31" or "up to 2026-01-31".'],
  ])('%j is refused', (text, problem) => {
    expect(allow('date', text)).toEqual({ problem });
  });
});

describe('R5. Allowed values of a text', () => {
  test.each([
    ['new, paid, shipped', ['new', 'paid', 'shipped']],
    ['new,,paid,', ['new', 'paid']],
    ['new, New, new', ['new', 'New']],
    ['"a, b", c', ['a, b', 'c']],
    ['"say ""yes""" , no', ['say "yes"', 'no']],
    ['5" pipe', ['5" pipe']],
    ['new\npaid', ['new', 'paid']],
    ['"0 to 100"', ['0 to 100']],
    ['0 to 100, other', ['0 to 100', 'other']],
    ['up to date', ['up to date']],
    ['5', ['5']],
    ['new, "", " ", paid', ['new', 'paid']],
  ])('%j is a list', (text, values) => {
    expect(allow('text', text)).toEqual({ values });
  });

  test.each([
    '0 to 100',
    'from 0',
    'from 0 to 100',
    'up to today',
    '2020-01-01 to today',
  ])('%j looks like another type', (text) => {
    expect(allow('text', text).isWrongType).toBe(true);
  });

  test.each([
    ['"new, paid', 'a value has an open quote.'],
    ['a, "b" c', 'a value has an open quote.'],
    [', ,', 'there is no value in the list.'],
    ['""', 'there is no value in the list.'],
  ])('%j is refused', (text, problem) => {
    expect(allow('text', text)).toEqual({ problem });
  });
});

test('R5. Nothing typed is no rule, and some types take none', () => {
  expect(allow('number', '  ')).toBeNull();
  expect(allow('yesno', '')).toBeNull();
  expect(allow('yesno', 'yes').problem).toContain('a yes or no');
  expect(allow('other', 'x').problem).toContain('type Other');
});

describe('R6. "Found in"', () => {
  const found = (foundIn, database = 'postgresql', type = 'number') =>
    readFoundIn({ type, foundIn }, database);

  test('the last part is the column', () => {
    expect(found('')).toBeNull();
    expect(found('sales."Customers".id')).toEqual({
      table: [
        { name: 'sales', quoted: false },
        { name: 'Customers', quoted: true },
      ],
      column: { name: 'id', quoted: false },
    });
    expect(found('a.b.c.id').table).toHaveLength(3);
  });

  test.each([
    [
      'customers',
      '"Found in" needs a table and a column, such as customers.id.',
    ],
    ['customers.', 'the name in "Found in" has an empty part.'],
    ['a.b.c.d.id', 'the name in "Found in" has 5 parts. The limit is 4.'],
  ])('%j is refused', (text, problem) => {
    expect(found(text)).toEqual({ problem });
  });

  test('MySQL has one part less, and Other has none', () => {
    expect(found('shop.customers.id', 'mysql').table).toHaveLength(2);
    expect(found('a.b.c.id', 'mysql').problem).toContain('The limit is 3.');
    expect(found('a.id', 'mysql', 'other').problem).toContain('type Other');
  });
});

test('R3. spaces after a quote do not matter', () => {
  expect(readName('"a"  . "b"  ', 2).parts).toEqual([
    { name: 'a', quoted: true },
    { name: 'b', quoted: true },
  ]);
});

describe('R5. Limits, at their edges', () => {
  test.each([
    [
      'date',
      '2026-01-31 to 2026-01-31',
      { low: '2026-01-31', high: '2026-01-31' },
    ],
    [
      'date',
      '2020-01-01 to 2026-01-01',
      { low: '2020-01-01', high: '2026-01-01' },
    ],
    ['date', 'today to 2020-01-01', { low: 'today', high: '2020-01-01' }],
    ['date', 'today to today', { low: 'today', high: 'today' }],
    ['number', '  from 1.500  ', { low: '1.5' }],
    ['number', '1.050 to 100.10', { low: '1.05', high: '100.1' }],
    ['text', '0 to many', { values: ['0 to many'] }],
  ])('for a %s, %j is read', (type, text, expected) => {
    expect(allow(type, text)).toEqual(expected);
  });
});

test('R5. numbers and lists typed in other ways are read the same', () => {
  expect(allow('number', '0075, 7')).toEqual({ values: ['75', '7'] });
  expect(allow('text', 'new , paid ')).toEqual({ values: ['new', 'paid'] });
  expect(allow('number', '1,000 to 5000').problem).toBe(
    'type numbers without commas inside them, such as 1000.',
  );
});

test.each(['2026-13-01', '2026-00-10', '2026-01-32', '2026-01-00'])(
  'R5. %s is not in the calendar',
  (day) => {
    expect(allow('date', `from ${day}`).problem).toBe(
      `${day} is not a date. Write it like 2026-01-31.`,
    );
  },
);
