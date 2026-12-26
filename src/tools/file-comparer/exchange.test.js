import { describe, expect, test } from 'vitest';
import { toCsv } from '../../lib/export.js';
import { addSeveral, fromCsv, fromText } from '../../lib/sheet/in.js';
import { csvColumns, csvRows, toMarkdown } from '../../lib/sheet/out.js';
import { createItem } from '../../lib/sheet/work.js';
import { withCode } from './compare.js';
import { sheet } from './logic.js';
import { comparisonOf, HEADER, ORDERS, ORDERS_TEXT } from './testComparison.js';

const csv = (...comparisons) =>
  toCsv(csvColumns(sheet), csvRows(sheet, { comparisons, selectedId: null }));
// What is in a comparison, without what an import makes new.
const partsOf = (item) => ({
  ...item,
  id: '',
  updatedAt: '',
  columns: item.columns.map((row) => ({ ...row, id: '' })),
});

const empty = { ...createItem(sheet, 'empty', ''), title: 'Empty' };
const odd = comparisonOf(
  {
    title: ORDERS.title,
    oldFile: '=1+1; "all", x',
    newFile: '- **Bold:** #1 `a`',
    letters: 'same',
    both: '007',
    changed: '1.10',
    added: '-5',
    removed: '1,000',
    notCompared: '@1',
    whyNot: "'quoted",
    settings: '+1e5 | x',
  },
  [
    { name: '=SUM(A1), "all"', why: 'x'.repeat(200) },
    { name: '-5', use: 'compare', where: 'none', changes: '007' },
    { name: 'Same', use: 'skip', where: 'old' },
    { name: 'Same', use: 'compare', where: '' },
    { name: 'Caf\u00e9 \u{1F680} | x', where: 'new', why: '1.10' },
    { name: 'z'.repeat(200) },
  ],
);
// Counts without a code get one on the way in.
const unfinished = withCode(
  comparisonOf({ title: 'Unfinished', newFile: '' }, [
    'order_id',
    { name: '', where: '' },
  ]),
);

describe('CSV', () => {
  test('AC-37: a row for each column, and one without any', () => {
    const shared =
      '"Orders, May to June","orders-may.csv: 1,204 rows, 4 columns.","orders-june.csv: 1,213 rows, 5 columns.",Are different,Are the same,1201,40,12,3,0,,' +
      ORDERS.settings;
    expect(csv(ORDERS, empty).split('\r\n')).toEqual([
      `\uFEFF${HEADER}`,
      `${shared},1,order_id,Makes a row unique,,Both files,,,1`,
      `${shared},2,status,Compare,,Both files,38,,1`,
      `${shared},3,total,Compare,,Both files,4,,1`,
      `${shared},4,updated_at,Leave out,,Both files,,,1`,
      `${shared},5,discount,Compare,New since June,Only the new file,,,1`,
      `Empty,,,Are different,Are different${','.repeat(14)}Open the old file,2`,
      '',
    ]);
  });

  test('AC-38: a comma, a quote and a formula stay text', () => {
    expect(csv(comparisonOf({}, ['=1+1, "all"']))).toContain(
      `,"'=1+1, ""all""",Makes a row unique,`,
    );
  });

  test('AC-41: what goes out comes back, also with the same title', () => {
    const all = [ORDERS, odd, unfinished, empty];
    const { found, unused, unnamed } = fromCsv(sheet, csv(...all));
    expect(found.map(({ value }) => value && partsOf(value))).toEqual(
      all.map(partsOf),
    );
    expect(found[0]).toMatchObject({ status: 'Ready', detail: '5 columns.' });
    expect(found[3].status).toBe('Open the old file');
    expect(unused).toEqual([]);
    expect(unnamed).toBe(false);
  });

  const readOne = (columns, cells) =>
    fromCsv(sheet, `comparison,${columns}\nMay,${cells}\n`).found[0];

  test.each([
    ['what to do with it', 'MAKES a row unique', 'use', 'key'],
    ['what to do with it', 'key', 'use', 'key'],
    ['what to do with it', 'Leave out', 'use', 'skip'],
    ['what to do with it', 'Skip', 'use', 'skip'],
    ['what to do with it', 'compare', 'use', 'compare'],
    ['what to do with it', '', 'use', 'compare'],
    ['found in', 'both FILES', 'where', 'both'],
    ['found in', 'both', 'where', 'both'],
    ['found in', 'Only the old file', 'where', 'old'],
    ['found in', 'Old', 'where', 'old'],
    ['found in', 'Only the new file', 'where', 'new'],
    ['found in', 'new', 'where', 'new'],
    ['found in', 'Neither file', 'where', 'none'],
    ['found in', 'none', 'where', 'none'],
    ['found in', '', 'where', ''],
  ])('R16: "%s" with "%s"', (column, words, part, value) => {
    const { value: item } = readOne(`column,${column}`, `A,${words}`);
    expect(item.columns).toMatchObject([{ name: 'A', [part]: value }]);
  });

  test.each(
    [
      ['paid and paid', 'letters'],
      ['1.0 and 1', 'numbers'],
    ].flatMap(([column, part]) =>
      [
        ['ARE different', 'differ'],
        ['different', 'differ'],
        ['', 'differ'],
        ['Are the same', 'same'],
        ['Same', 'same'],
      ].map(([words, value]) => [column, words, part, value]),
    ),
  )('R16: "%s" with "%s"', (column, words, part, value) => {
    const { value: item } = readOne(`column,${column}`, `A,${words}`);
    expect(item[part]).toBe(value);
  });

  test.each([
    ['paid and paid', ['"Are different"', '"Are the same"']],
    ['1.0 and 1', ['"Are different"', '"Are the same"']],
    [
      'what to do with it',
      ['"Compare"', '"Makes a row unique"', '"Leave out"'],
    ],
    [
      'found in',
      [
        '"Both files"',
        '"Only the old file"',
        '"Only the new file"',
        '"Neither file"',
      ],
    ],
  ])('R16: a word that "%s" does not know is named', (column, words) => {
    const { problem, value } = readOne(`column,${column}`, 'A,Maybe');
    for (const one of ['"Maybe"', ...words]) expect(problem).toContain(one);
    expect(value).toBeUndefined();
  });

  test('R16: "missing" is skipped, and worked out again', () => {
    const { found, unused } = fromCsv(
      sheet,
      'MISSING,Column,Old file,Comparison\nReady,A,old.csv,May\n',
    );
    expect(unused).toEqual([]);
    expect(found[0].status).toBe('Open the new file');
  });

  test('R16: not knowing where a column is, is no reason to ask', () => {
    const { status } = readOne(
      'old file,new file,rows in both,rows changed,rows added,rows removed,rows left out,column,what to do with it',
      'a.csv,b.csv,3,0,0,0,0,id,key',
    );
    expect(status).toBe('Ready');
  });

  const namesIn = (text) =>
    fromCsv(sheet, text).found.map(({ value }) =>
      value.columns.map(({ name }) => name),
    );

  test('R16: rows with the same number belong together, also apart', () => {
    expect(
      namesIn(
        'comparison,column,comparison number\nMay,A,1\nMay,B,2\nMay,C,1\n',
      ),
    ).toEqual([['A', 'C'], ['B']]);
  });

  test('R16: without a number, neighbors with the same title are one', () => {
    expect(namesIn('comparison,column\nMay,A\nMay,B\nJune,C\nMay,D\n')).toEqual(
      [['A', 'B'], ['C'], ['D']],
    );
  });

  test('R16: the parts of the comparison can not differ from row to row', () => {
    const { problem } = fromCsv(
      sheet,
      'comparison,rows in both,column\nMay,10,A\nMay,11,B\n',
    ).found[0];
    expect(problem).toContain('"rows in both" is different');
  });

  test.each([
    ['old file', '"Old file"', 200],
    ['new file', '"New file"', 200],
    ['rows in both', '"Rows in both"', 9],
    ['rows changed', '"Rows changed"', 9],
    ['rows added', '"Rows added"', 9],
    ['rows removed', '"Rows removed"', 9],
    ['rows left out', '"Rows left out"', 9],
    ['why those rows can be left out', '"Why those rows can be left out"', 200],
    ['settings', '"Settings"', 20],
    ['column', 'Row 2: "Column"', 200],
    ["why it's fine", 'Row 2: "Why it\'s fine"', 200],
    ['rows changed in it', 'Row 2: "Rows changed in it"', 9],
  ])('R16: "%s" has a limit, and is never cut', (column, name, limit) => {
    expect(readOne(column, 'x'.repeat(limit)).problem).toBeUndefined();
    expect(readOne(column, 'x'.repeat(limit + 1))).toEqual({
      title: 'May',
      problem: `${name} is ${limit + 1} characters. The limit is ${limit}.`,
    });
  });

  test('R16: 200 columns fit, and one more does not', () => {
    const read = (many) =>
      fromCsv(sheet, `comparison,column\n${'May,A\n'.repeat(many)}`).found[0];
    expect(read(200).value.columns).toHaveLength(200);
    expect(read(201)).toEqual({
      title: 'May',
      problem: 'There are 201 columns. The limit is 200.',
    });
  });
});

describe('Markdown', () => {
  test('AC-36, AC-42: is the layout of the spec, and comes back', () => {
    expect(toMarkdown(sheet, ORDERS)).toBe(ORDERS_TEXT);
    const { found } = fromText(sheet, ORDERS_TEXT);
    expect(found).toHaveLength(1);
    expect(found[0].status).toBe('Ready');
    expect(partsOf(found[0].value)).toEqual(partsOf(ORDERS));
  });

  test('AC-42: names are read without a backslash too, as in the spec', () => {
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
  ])('AC-42: %s comes back as it was', (_, item) => {
    const { found } = fromText(sheet, toMarkdown(sheet, item));
    expect(partsOf(found[0].value)).toEqual(partsOf(item));
  });

  test('AC-49: a note after the columns is named, and in no field', () => {
    const { found } = fromText(sheet, `${ORDERS_TEXT}\nAsk them on Monday.\n`);
    expect(found).toHaveLength(1);
    expect(found[0].problem).toContain('"Ask them on Monday."');
    expect(found[0].value).toBeUndefined();
  });
});

describe('R14: adding several at once', () => {
  const add = (text) => {
    let count = 0;
    return addSeveral(
      sheet,
      comparisonOf(),
      'columns',
      text,
      () => `new${(count += 1)}`,
    );
  };
  const added = (text) => add(text).item.columns.slice(2);

  test('AC-8: in the order of the columns on the page, without marks in front', () => {
    const text = '- total\tMakes a row unique\tIt is fine\n* notes\n';
    expect(added(text)).toEqual([
      {
        id: 'new1',
        name: 'total',
        use: 'key',
        why: 'It is fine',
        where: '',
        changes: '',
      },
      {
        id: 'new2',
        name: 'notes',
        use: 'compare',
        why: '',
        where: '',
        changes: '',
      },
    ]);
    expect(add(text).message).toBe('Added 2 columns.');
  });

  test('a numbered list loses its numbers', () => {
    expect(added('1. total\n2. notes\n').map(({ name }) => name)).toEqual([
      'total',
      'notes',
    ]);
  });

  test('the headings of the columns are left out, and the message says so', () => {
    const text = 'Column\tWhat to do with it\ntotal\tCompare\n';
    expect(added(text)).toHaveLength(1);
    expect(add(text).message).toBe(
      'Added 1 column. The line with the headings was left out.',
    );
  });

  test.each([
    ['AC-9: a name that is too long', 'x'.repeat(201)],
    ['a word that is not known', 'total\tMaybe'],
    ['a fourth cell, for what the tool works out', 'total\t\t\tBoth files'],
  ])('%s is named, and nothing is added', (_, line) => {
    const { problem, item } = add(`Good\n${line}`);
    expect(problem).toMatch(/^Line 2: .* Nothing was added\.$/);
    expect(item).toBeUndefined();
  });

  test('AC-10: they fit up to 200', () => {
    // There are two already.
    expect(add('More\n'.repeat(198)).item.columns).toHaveLength(200);
    expect(add('More\n'.repeat(199))).toEqual({
      problem:
        'That would make 201 columns. The limit is 200. Nothing was added.',
    });
  });
});
