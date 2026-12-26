import { describe, expect, test } from 'vitest';
import { toCsv } from '../../lib/export.js';
import { addSeveral, fromCsv, fromText } from '../../lib/sheet/in.js';
import { csvColumns, csvRows, toMarkdown } from '../../lib/sheet/out.js';
import { createItem } from '../../lib/sheet/work.js';
import { sheet } from './logic.js';
import {
  checkedPlan,
  HEADER,
  ORDERS,
  ORDERS_TEXT,
  planOf,
} from './testPlan.js';

const csv = (...plans) =>
  toCsv(csvColumns(sheet), csvRows(sheet, { plans, selectedId: null }));
// What is in a masking plan, without what an import makes new.
const partsOf = (item) => ({
  ...item,
  id: '',
  updatedAt: '',
  columns: item.columns.map((row) => ({ ...row, id: '' })),
});

const empty = { ...createItem(sheet, 'empty', ''), title: 'Empty' };
const odd = planOf(
  {
    title: ORDERS.title,
    file: '- **Bold:** #1 `a`',
    unique: '007',
    whyUnique: '\'quoted; "all"',
    settings: '+1e5 | x',
  },
  [
    { name: '=SUM(A1), "all"', why: 'x'.repeat(200), alone: '1.10' },
    { name: '-5', use: 'mask', word: '@home', hidden: '-5' },
    { name: 'Same', use: '', found: 'text', unread: '1,000' },
    { name: 'Same', use: 'thousands', why: '1.10' },
    { name: 'Caf\u00e9 \u{1F680} | x', use: 'start', found: 'address' },
    { name: 'z'.repeat(200), use: 'month', word: 'w'.repeat(40) },
  ],
);
const unfinished = planOf({ title: 'Unfinished' }, [
  'city',
  { name: '', use: '' },
]);

describe('CSV', () => {
  test('AC-39: a row for each column, and one without any', () => {
    const shared = `Orders for the agency,"'1,204 rows, 6 columns.",0,,${ORDERS.settings}`;
    expect(csv(ORDERS, empty).split('\r\n')).toEqual([
      `\uFEFF${HEADER}`,
      `${shared},1,customer,Mask,Client,,Names,,,,,1`,
      `${shared},2,email,Remove,,,Email addresses,,,,,1`,
      `${shared},3,birth_date,Only the year,,,Birth dates,0,,0,,1`,
      `${shared},4,city,Keep,,,,0,0,,,1`,
      `${shared},5,order_id,Keep,,"A number from the old shop, which nobody can look up",IDs,0,0,,,1`,
      `${shared},6,notes,Remove,,,Text that people typed,,,,,1`,
      `Empty${','.repeat(14)}Open a file,2`,
      '',
    ]);
  });

  test('AC-40: a comma, a quote and a formula stay text', () => {
    expect(csv(planOf({}, ['=1+1, "all"']))).toContain(
      `,"'=1+1, ""all""",Keep,`,
    );
  });

  test('AC-43: what goes out comes back, also with the same title', () => {
    const all = [ORDERS, odd, unfinished, empty];
    const { found, unused, unnamed } = fromCsv(sheet, csv(...all));
    expect(found.map(({ value }) => value && partsOf(value))).toEqual(
      all.map(partsOf),
    );
    expect(found[0]).toMatchObject({ status: 'Ready', detail: '6 columns.' });
    expect(found[3].status).toBe('Open a file');
    expect(unused).toEqual([]);
    expect(unnamed).toBe(false);
  });

  const readOne = (columns, cells) =>
    fromCsv(sheet, `plan,${columns}\nMay,${cells}\n`).found[0];
  const USE = 'what to do with it';
  const FOUND = 'looks like';

  test.each([
    [USE, 'KEEP', 'use', 'keep'],
    [USE, 'mask', 'use', 'mask'],
    [USE, 'Remove', 'use', 'remove'],
    [USE, 'only the YEAR', 'use', 'year'],
    [USE, 'year', 'use', 'year'],
    [USE, 'Only the year and month', 'use', 'month'],
    [USE, 'Month', 'use', 'month'],
    [USE, 'Round down to 10s', 'use', 'tens'],
    [USE, 'tens', 'use', 'tens'],
    [USE, 'Round down to 100s', 'use', 'hundreds'],
    [USE, 'hundreds', 'use', 'hundreds'],
    [USE, '"Round down to 1,000s"', 'use', 'thousands'],
    [USE, 'thousands', 'use', 'thousands'],
    [USE, 'Only the first 3 characters', 'use', 'start'],
    [USE, 'start', 'use', 'start'],
    [USE, '', 'use', ''],
    [FOUND, 'NAMES', 'found', 'name'],
    [FOUND, 'name', 'found', 'name'],
    [FOUND, 'Email addresses', 'found', 'email'],
    [FOUND, 'email', 'found', 'email'],
    [FOUND, 'Phone numbers', 'found', 'phone'],
    [FOUND, 'phone', 'found', 'phone'],
    [FOUND, 'Addresses', 'found', 'address'],
    [FOUND, 'address', 'found', 'address'],
    [FOUND, 'IDs', 'found', 'id'],
    [FOUND, 'ID', 'found', 'id'],
    [FOUND, 'Card numbers', 'found', 'card'],
    [FOUND, 'card', 'found', 'card'],
    [FOUND, 'Birth dates', 'found', 'birth'],
    [FOUND, 'birth', 'found', 'birth'],
    [FOUND, 'Text that people typed', 'found', 'text'],
    [FOUND, 'text', 'found', 'text'],
    [FOUND, '', 'found', ''],
  ])('R17: "%s" with "%s"', (column, words, part, value) => {
    const { value: item } = readOne(`column,${column}`, `A,${words}`);
    expect(item.columns).toMatchObject([{ name: 'A', [part]: value }]);
  });

  test.each([
    [USE, ['"Keep"', '"Mask"', '"Remove"', '"Only the first 3 characters"']],
    [FOUND, ['"Names"', '"IDs"', '"Text that people typed"']],
  ])('R17: a word that "%s" does not know is named', (column, words) => {
    const { problem, value } = readOne(`column,${column}`, 'A,Maybe');
    for (const one of ['"Maybe"', ...words]) expect(problem).toContain(one);
    expect(value).toBeUndefined();
  });

  test('R17: "missing" is skipped, and worked out again', () => {
    const { found, unused } = fromCsv(
      sheet,
      'MISSING,Column,Plan\nReady,A,May\n',
    );
    expect(unused).toEqual([]);
    expect(found[0].status).toBe('Choose for every column');
  });

  test('R1: a plan without a file can be Ready', () => {
    expect(readOne(`column,${USE}`, 'A,Keep').status).toBe('Ready');
  });

  const namesIn = (text) =>
    fromCsv(sheet, text).found.map(({ value }) =>
      value.columns.map(({ name }) => name),
    );

  test('R17: rows with the same number belong together, also apart', () => {
    expect(
      namesIn('plan,column,masking plan number\nMay,A,1\nMay,B,2\nMay,C,1\n'),
    ).toEqual([['A', 'C'], ['B']]);
  });

  test('R17: without a number, neighbors with the same title are one', () => {
    expect(namesIn('plan,column\nMay,A\nMay,B\nJune,C\nMay,D\n')).toEqual([
      ['A', 'B'],
      ['C'],
      ['D'],
    ]);
  });

  test('R17: the parts of the plan can not differ from row to row', () => {
    const { problem } = fromCsv(
      sheet,
      'plan,rows that stand out,column\nMay,10,A\nMay,11,B\n',
    ).found[0];
    expect(problem).toContain('"rows that stand out" is different');
  });

  test.each([
    ['file', '"File"', 60],
    ['rows that stand out', '"Rows that stand out"', 9],
    ['why these rows can be shared', '"Why these rows can be shared"', 200],
    ['settings', '"Settings"', 20],
    ['column', 'Row 2: "Column"', 200],
    ['made-up name', 'Row 2: "Made-up name"', 40],
    ['why it can stay', 'Row 2: "Why it can stay"', 200],
    [
      'rows with a value of their own',
      'Row 2: "Rows with a value of their own"',
      9,
    ],
    [
      'rows that show a hidden value',
      'Row 2: "Rows that show a hidden value"',
      9,
    ],
    [
      'values that could not be read',
      'Row 2: "Values that could not be read"',
      9,
    ],
  ])('R17: "%s" has a limit, and is never cut', (column, name, limit) => {
    expect(readOne(column, 'x'.repeat(limit)).problem).toBeUndefined();
    expect(readOne(column, 'x'.repeat(limit + 1))).toEqual({
      title: 'May',
      problem: `${name} is ${limit + 1} characters. The limit is ${limit}.`,
    });
  });

  test('R17: 100 columns fit, and one more does not', () => {
    const read = (many) =>
      fromCsv(sheet, `plan,column\n${'May,A\n'.repeat(many)}`).found[0];
    expect(read(100).value.columns).toHaveLength(100);
    expect(read(101)).toEqual({
      title: 'May',
      problem: 'There are 101 columns. The limit is 100.',
    });
  });
});

describe('Markdown', () => {
  test('AC-38, AC-44: is the layout of the spec, and comes back', () => {
    expect(toMarkdown(sheet, ORDERS)).toBe(ORDERS_TEXT);
    const { found } = fromText(sheet, ORDERS_TEXT);
    expect(found).toHaveLength(1);
    expect(found[0].status).toBe('Ready');
    expect(partsOf(found[0].value)).toEqual(partsOf(ORDERS));
  });

  test('AC-44: names are read without a backslash too, as in the spec', () => {
    const { found } = fromText(sheet, ORDERS_TEXT.replaceAll('\\_', '_'));
    expect(partsOf(found[0].value)).toEqual(partsOf(ORDERS));
  });

  test('an empty one says so, and comes back', () => {
    const text = toMarkdown(sheet, empty);
    expect(text).toContain('No columns yet.');
    expect(partsOf(fromText(sheet, text).found[0].value)).toEqual(
      partsOf(empty),
    );
  });

  test.each([
    ['odd text', odd],
    ['an unfinished one', unfinished],
  ])('AC-44: %s comes back as it was', (_, item) => {
    const { found } = fromText(sheet, toMarkdown(sheet, item));
    expect(partsOf(found[0].value)).toEqual(partsOf(item));
  });

  test('AC-51: a note after the columns is named, and in no field', () => {
    const { found } = fromText(sheet, `${ORDERS_TEXT}\nAsk them on Monday.\n`);
    expect(found).toHaveLength(1);
    expect(found[0].problem).toContain('"Ask them on Monday."');
    expect(found[0].value).toBeUndefined();
  });
});

test('AC-25: a check that came back from a file is out of date after a change', () => {
  const [{ value }] = fromCsv(
    sheet,
    csv(checkedPlan({}, ['city', 'job'])),
  ).found;
  expect(sheet.status(value)).toBe('Ready');
  const [city, job] = value.columns;
  const next = { ...value, columns: [city, { ...job, use: 'tens' }] };
  expect(sheet.status(next)).toBe('Check the copy');
});

describe('R15: adding several at once', () => {
  const add = (text) => {
    let count = 0;
    return addSeveral(
      sheet,
      planOf({}, ['city', 'job']),
      'columns',
      text,
      () => `new${(count += 1)}`,
    );
  };
  const added = (text) => add(text).item.columns.slice(2);
  const NEW = {
    use: '',
    word: '',
    why: '',
    found: '',
    alone: '',
    hidden: '',
    unread: '',
  };

  test('AC-8: in the order of the columns on the page, without marks in front', () => {
    const text = '- customer\tMask\tClient\tIt is fine\n* notes\n';
    expect(added(text)).toEqual([
      {
        ...NEW,
        id: 'new1',
        name: 'customer',
        use: 'mask',
        word: 'Client',
        why: 'It is fine',
      },
      { ...NEW, id: 'new2', name: 'notes' },
    ]);
    expect(add(text).message).toBe('Added 2 columns.');
  });

  test('a numbered list loses its numbers', () => {
    expect(added('1. age\n2. notes\n').map(({ name }) => name)).toEqual([
      'age',
      'notes',
    ]);
  });

  test('the headings of the columns are left out, and the message says so', () => {
    const text = 'Column\tWhat to do with it\nage\tKeep\n';
    expect(added(text)).toHaveLength(1);
    expect(add(text).message).toBe(
      'Added 1 column. The line with the headings was left out.',
    );
  });

  test.each([
    ['AC-9: a name that is too long', 'x'.repeat(201)],
    ['a word that is not known', 'age\tMaybe'],
    ['a fifth cell, for what the tool works out', 'age\tKeep\t\t\tNames'],
  ])('%s is named, and nothing is added', (_, line) => {
    const { problem, item } = add(`Good\n${line}`);
    expect(problem).toMatch(/^Line 2: .* Nothing was added\.$/);
    expect(item).toBeUndefined();
  });

  test('AC-10: they fit up to 100', () => {
    // There are two already.
    expect(add('More\n'.repeat(98)).item.columns).toHaveLength(100);
    expect(add('More\n'.repeat(99))).toEqual({
      problem:
        'That would make 101 columns. The limit is 100. Nothing was added.',
    });
  });
});
