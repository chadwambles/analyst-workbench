import { describe, expect, test } from 'vitest';
import { toCsv } from '../../lib/export.js';
import { addSeveral, fromCsv, fromText } from '../../lib/sheet/in.js';
import { csvColumns, csvRows, toMarkdown } from '../../lib/sheet/out.js';
import { newRow } from '../../lib/sheet/work.js';
import { sheet } from './logic.js';
import { ORDERS, SALES, tree } from './testTree.js';

const csv = (...trees) =>
  toCsv(csvColumns(sheet), csvRows(sheet, { trees, selectedId: null }));
// The parts without their ids, which an import makes new. A parent is its number.
const partsOf = ({ parts }) =>
  parts.map((part) => ({
    ...part,
    id: '',
    parent: parts.findIndex(({ id }) => id === part.parent) + 1,
  }));

const HEADER =
  'tree,row,part,part of,value,its parts,source,can you change it,keep it because,level,check,missing,tree number';
const STORE = { ...tree(ORDERS), title: 'Orders in the online store' };
const EMPTY = { ...tree([]), title: 'Empty' };
// Every kind of text, the same name twice, and a parent without a name.
const ODD = tree([
  { name: '=1+1, "all"', value: '-5', how: 'multiply', source: '@home' },
  { name: 'Le caf\u00e9 \u{1F680} | x', parent: 1, value: '+3', source: '007' },
  { name: 'Same', parent: 1, value: "'quoted" },
  { name: 'Same', parent: 1, value: 'about 40', source: '1.10', can: 'no' },
  { name: '', parent: 3, value: '$1,200' },
  { name: 'x'.repeat(80), parent: 5, source: 'y'.repeat(200) },
  { name: '12 weeks', parent: 4, keep: "It's -5, not 5" },
  {},
]);
const CIRCLE = tree(SALES, { 2: { parent: 3 }, 3: { parent: 2 } });

describe('CSV', () => {
  test('AC-34: a row for each part, and one for a tree without any', () => {
    expect(csv(STORE, EMPTY).split('\r\n')).toEqual([
      `\uFEFF${HEADER}`,
      `Orders in the online store,1,Orders per week,,"'1,000",Multiply,Order system,Yes,,1,Fits,,1`,
      `Orders in the online store,2,Visits per week,'1. Orders per week,"'40,000",Add up,Web analytics,Yes,,2,Fits,,1`,
      "Orders in the online store,3,Share of visits with an order,'1. Orders per week,'2.5%,,Web analytics,Yes,,2,,,1",
      `Orders in the online store,4,Visits from search,'2. Visits per week,"'25,000",,Web analytics,Yes,,3,,,1`,
      `Orders in the online store,5,Visits from the newsletter,'2. Visits per week,"'15,000",,Newsletter tool,Yes,,3,,,1`,
      'Empty,,,,,,,,,,,Add the number,2',
      '',
    ]);
  });

  test.each([
    ['rounding', tree(SALES, { 3: { value: '596' } }), 0, 'Rounding, 0.4% off'],
    ['a sum that is off', tree(SALES, { 3: { value: '500' } }), 0, '10% off'],
    ['one part', tree(SALES.slice(0, 2)), 0, 'Only one part'],
    [
      "a part you can't change",
      tree(SALES, { 2: { can: 'no' } }),
      1,
      'Nobody can change it',
    ],
    ['nothing to check', tree(SALES), 1, ''],
  ])('"check" for %s', (_, item, index, check) => {
    expect(csvRows(sheet, { trees: [item] })[index].check).toBe(check);
  });

  test('"level" is empty for a part in a circle', () => {
    const levels = csvRows(sheet, { trees: [CIRCLE] }).map(({ level }) =>
      String(level ?? ''),
    );
    expect(levels).toEqual(['1', '', '']);
  });

  test('AC-38: what goes out comes back, also with the same title', () => {
    const trees = [STORE, ODD, CIRCLE, EMPTY];
    const { found, unused, unnamed } = fromCsv(sheet, csv(...trees));
    expect(found.map(({ title, status }) => [title, status])).toEqual([
      ['Orders in the online store', 'Ready'],
      ['Mine', 'Name every part'],
      ['Mine', 'Break the circle'],
      ['Empty', 'Add the number'],
    ]);
    expect(found.map(({ value }) => partsOf(value))).toEqual(
      trees.map(partsOf),
    );
    expect(found[0].detail).toBe('5 parts.');
    expect(unused).toEqual([]);
    expect(unnamed).toBe(false);
  });

  test('R16: level, check and missing are skipped, and worked out again', () => {
    const { found, unused } = fromCsv(
      sheet,
      'LEVEL,Check,missing,Part,Tree\n3,Fits,Ready,Sales,Shop\n',
    );
    expect(unused).toEqual([]);
    expect(found[0].status).toBe('Break it down');
    expect(partsOf(found[0].value)).toEqual([
      { ...newRow(sheet, 'parts', '', { name: 'Sales' }), parent: 0 },
    ]);
  });

  test('R16: a row without text for a part is an empty tree, or an empty part with a number', () => {
    const read = (row) => fromCsv(sheet, `tree,row\nShop,${row}\n`).found[0];
    expect(read('')).toMatchObject({
      detail: '0 parts.',
      status: 'Add the number',
    });
    expect(read('1')).toMatchObject({
      detail: '1 part.',
      status: 'Name every part',
    });
  });

  test.each([
    ['1. Sales', 1],
    ['1', 1],
    ['sales', 1],
    // The number is of another part, so the name counts.
    ['2. Sales', 1],
    ['', 0],
  ])('R16: "part of" %j is read', (typed, parent) => {
    const { found } = fromCsv(
      sheet,
      `tree,part,part of\nShop,Sales,\nShop,Visits,${typed}\n`,
    );
    expect(partsOf(found[0].value)[1].parent).toBe(parent);
  });

  test.each(['9', '1. Calls', 'Calls'])(
    'R16: "part of" %j is no part, and names the row',
    (typed) => {
      expect(
        fromCsv(sheet, `tree,part,part of\nShop,Sales,\nShop,Visits,${typed}\n`)
          .found,
      ).toEqual([
        {
          title: 'Shop',
          problem: `Row 3: "${typed}" is not one of the parts.`,
        },
      ]);
    },
  );

  test.each([
    ['its parts', 'how', 'ADD UP', 'add'],
    ['its parts', 'how', 'multiply', 'multiply'],
    ['its parts', 'how', '', ''],
    ['can you change it', 'can', 'yes', 'yes'],
    ['can you change it', 'can', 'NO', 'no'],
    ['can you change it', 'can', '', ''],
  ])('R16: "%s" reads %s from "%s" as "%s"', (column, part, typed, value) => {
    const { found } = fromCsv(
      sheet,
      `tree,part,${column}\nShop,Sales,${typed}\n`,
    );
    expect(found[0].value.parts[0][part]).toBe(value);
  });

  test.each([
    ['its parts', 'Its parts', 'divide', '"Add up" or "Multiply"'],
    ['can you change it', 'Can you change it', 'maybe', '"Yes" or "No"'],
  ])('R16: another "%s" is a problem', (column, name, typed, choices) => {
    expect(fromCsv(sheet, `tree,${column}\nShop,${typed}\n`).found).toEqual([
      {
        title: 'Shop',
        problem: `Row 2: "${typed}" is not known for "${name}". It can be ${choices}.`,
      },
    ]);
  });

  test("R16: a value that isn't a number is imported as it is", () => {
    const { found } = fromCsv(sheet, 'tree,part,value\nShop,Sales,about 40\n');
    expect(found[0].value.parts[0].value).toBe('about 40');
  });

  test.each([
    ['part', 'Part', 80],
    ['value', 'Value', 20],
    ['source', 'Source', 200],
    ['keep it because', 'Keep it because', 200],
  ])('R16: "%s" has a limit, and is never cut', (column, name, limit) => {
    const read = (length) =>
      fromCsv(sheet, `tree,${column}\nShop,${'x'.repeat(length)}\n`).found[0];
    expect(read(limit).problem).toBeUndefined();
    expect(read(limit + 1)).toEqual({
      title: 'Shop',
      problem: `Row 2: "${name}" is ${limit + 1} characters. The limit is ${limit}.`,
    });
  });

  test('R16: 40 parts fit, and 41 do not', () => {
    const read = (number) =>
      fromCsv(sheet, `tree,part\n${'Shop,One\n'.repeat(number)}`).found[0];
    expect(read(40).value.parts).toHaveLength(40);
    expect(read(41)).toEqual({
      title: 'Shop',
      problem: 'There are 41 parts. The limit is 40.',
    });
  });
});

describe('Markdown', () => {
  test('AC-33, AC-39: is the layout of the spec, and comes back', () => {
    const text = `## Orders in the online store

| Part | Part of | Value | Its parts | Source | Can you change it | Keep it because | Level | Check |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Orders per week |  | 1,000 | Multiply | Order system | Yes |  | 1 | Fits |
| Visits per week | 1. Orders per week | 40,000 | Add up | Web analytics | Yes |  | 2 | Fits |
| Share of visits with an order | 1. Orders per week | 2.5% |  | Web analytics | Yes |  | 2 |  |
| Visits from search | 2. Visits per week | 25,000 |  | Web analytics | Yes |  | 3 |  |
| Visits from the newsletter | 2. Visits per week | 15,000 |  | Newsletter tool | Yes |  | 3 |  |
`;
    expect(toMarkdown(sheet, STORE)).toBe(text);
    const { found } = fromText(sheet, text);
    expect(found).toHaveLength(1);
    expect(found[0].status).toBe('Ready');
    expect(partsOf(found[0].value)).toEqual(partsOf(STORE));
  });

  test('an empty tree says "No parts yet.", and comes back', () => {
    const text = toMarkdown(sheet, EMPTY);
    expect(text).toBe('## Empty\n\nNo parts yet.\n');
    expect(fromText(sheet, text).found[0]).toMatchObject({
      title: 'Empty',
      status: 'Add the number',
    });
  });

  test.each([
    ['odd text', ODD],
    ['a circle', CIRCLE],
  ])('AC-39: %s comes back as it was', (_, item) => {
    const { found } = fromText(sheet, toMarkdown(sheet, item));
    expect(partsOf(found[0].value)).toEqual(partsOf(item));
  });
});

describe('R14: adding several at once', () => {
  // SALES has 3 parts already.
  const add = (text) => {
    let count = 0;
    return addSeveral(
      sheet,
      tree(SALES),
      'parts',
      text,
      () => `new${(count += 1)}`,
    );
  };
  const added = (text) => add(text).item.parts.slice(3);

  test('AC-8: the cells are in the order of the columns', () => {
    expect(
      added(
        'Letters\t1. Sales\t5\tadd up\tMail room\tYES\tWe count them\nStamps\tLetters\n',
      ),
    ).toEqual([
      {
        id: 'new1',
        name: 'Letters',
        parent: 'p1',
        value: '5',
        how: 'add',
        source: 'Mail room',
        can: 'yes',
        keep: 'We count them',
      },
      newRow(sheet, 'parts', 'new2', { name: 'Stamps', parent: 'new1' }),
    ]);
  });

  test.each(['- One\n* Two\n', '1. One\r\n2. Two\r\n\r\n'])(
    'marks in front are taken off: %j',
    (text) => {
      expect(added(text).map(({ name }) => name)).toEqual(['One', 'Two']);
    },
  );

  test('a first line with two headings is left out, and one heading is text', () => {
    const { item, message } = add('part\tPART OF\nOne\n');
    expect(item.parts.slice(3).map(({ name }) => name)).toEqual(['One']);
    expect(message).toBe(
      'Added 1 part. The line with the headings was left out.',
    );
    expect(added('Part\nOne\n').map(({ name }) => name)).toEqual([
      'Part',
      'One',
    ]);
  });

  test.each([
    [
      'a name that is too long',
      `Good\n${'x'.repeat(81)}`,
      'Line 2: "Part" is 81 characters. The limit is 80. Nothing was added.',
    ],
    [
      'a part of nothing here',
      'Good\t1. Sales\nOne\tNowhere',
      'Line 2: "Nowhere" is not one of the parts. Nothing was added.',
    ],
    [
      'an eighth cell',
      `Good\nOne${'\t'.repeat(7)}more`,
      'Line 2: There are more than 7 cells. Nothing was added.',
    ],
    ['nothing in it', ' \n\n', 'There is nothing to add yet.'],
  ])('AC-9: %s is named, and nothing is added', (_, text, problem) => {
    expect(add(text)).toEqual({ problem });
  });

  test('AC-10: 40 parts fit, and one more does not', () => {
    // 3 are there already: 3 + 37 = 40.
    expect(add('Some\n'.repeat(37)).item.parts).toHaveLength(40);
    expect(add('Some\n'.repeat(38))).toEqual({
      problem: 'That would make 41 parts. The limit is 40. Nothing was added.',
    });
  });
});
