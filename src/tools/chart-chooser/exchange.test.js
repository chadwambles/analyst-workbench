import { describe, expect, test } from 'vitest';
import { toCsv } from '../../lib/export.js';
import { addSeveral, fromCsv, fromText } from '../../lib/sheet/in.js';
import { csvColumns, csvRows, toMarkdown } from '../../lib/sheet/out.js';
import { createItem, newRow } from '../../lib/sheet/work.js';
import { sheet } from './logic.js';
import { chart, ownOf } from './testChart.js';

const csv = (...charts) =>
  toCsv(csvColumns(sheet), csvRows(sheet, { charts, selectedId: null }));
// The chart without its ids, which an import makes new, and without its day.
const partsOf = ({ columns, ...rest }) => ({
  ...rest,
  id: '',
  updatedAt: '',
  columns: columns.map((column) => ({ ...column, id: '' })),
});

const HEADER =
  'chart,what people should see,kind of message,chart you want to use,axis starts at zero,two scales,color alone,keep it because,row,column,kind,how many different,use,warnings,missing,chart number';
const EXAMPLE = { ...chart(), title: 'Sales for each region' };
const BOOKS = {
  ...chart({
    say: 'Most books are read once, then never',
    columns: [{ name: 'Book', kind: 'group', many: '1,200' }, 'number'],
    own: 'Radar chart',
    scales: 'yes',
  }),
  title: 'Books',
};
const EMPTY = { ...createItem(sheet, 'a', ''), title: 'Empty' };
const ODD = {
  ...chart({
    say: '=1+1, "all"',
    show: 'time',
    own: '3D chart',
    zero: 'no',
    color: 'yes',
    keep: "'quoted | \u{1F680}",
    columns: [
      { name: '-5', kind: 'number', many: 'about 40' },
      { name: 'Le caf\u00e9', kind: 'date', many: '007' },
      { name: 'x'.repeat(80) },
      {},
      { name: '@home', kind: 'group', many: '1.10' },
    ],
  }),
  title: 'Books',
};

describe('CSV', () => {
  test('AC-32: a row for each column, and one for a chart without any', () => {
    expect(csv(BOOKS, EMPTY).split('\r\n')).toEqual([
      `\uFEFF${HEADER}`,
      `Books,"Most books are read once, then never",Compare things,Radar chart,Yes,Yes,No,,1,Book,Group,"'1,200",Table,Wrong chart; Two scales,Fix the warning,1`,
      'Books,"Most books are read once, then never",Compare things,Radar chart,Yes,Yes,No,,2,Sales,Number,,Table,Wrong chart; Two scales,Fix the warning,1',
      'Empty,,,,Yes,No,No,,,,,,,,Say what to show,2',
      '',
    ]);
  });

  test.each([
    ['nothing', chart(), ''],
    ['a cut axis', chart({ zero: 'no' }), 'Cut axis'],
    [
      'too many slices',
      chart({ show: 'parts', own: 'Pie or donut' }),
      'Too many slices',
    ],
    [
      'too many lines',
      chart({
        show: 'time',
        columns: ['date 12', 'group 5', 'number'],
        own: 'Lines',
      }),
      'Too many lines',
    ],
    ['color alone', chart({ color: 'yes' }), 'Color alone'],
  ])('"warnings" for %s', (_, own, warnings) => {
    expect(csvRows(sheet, { charts: [own] })[0]).toMatchObject({ warnings });
  });

  test('AC-36: what goes out comes back, also with the same title', () => {
    const charts = [EXAMPLE, BOOKS, ODD, EMPTY];
    const { found, unused, unnamed } = fromCsv(sheet, csv(...charts));
    expect(found.map(({ title, status }) => [title, status])).toEqual([
      ['Sales for each region', 'Ready'],
      ['Books', 'Fix the warning'],
      ['Books', 'Finish the columns'],
      ['Empty', 'Say what to show'],
    ]);
    expect(found.map(({ value }) => partsOf(value))).toEqual(
      charts.map(partsOf),
    );
    expect(found[0].detail).toBe('2 columns.');
    expect(unused).toEqual([]);
    expect(unnamed).toBe(false);
  });

  test('R19: use, warnings and missing are skipped, and empty is what a new chart has', () => {
    const { found, unused } = fromCsv(
      sheet,
      'USE,Warnings,missing,Kind,Column,Two scales,Chart\nPie,Cut axis,Ready,number,Sales,,Shop\n',
    );
    expect(unused).toEqual([]);
    expect(partsOf(found[0].value)).toEqual({
      ...partsOf(EMPTY),
      title: 'Shop',
      columns: [
        newRow(sheet, 'columns', '', { name: 'Sales', kind: 'number' }),
      ],
    });
  });

  test.each([
    ['kind of message', 'show', 'PARTS of a whole', 'parts'],
    ['axis starts at zero', 'zero', 'no', 'no'],
    ['two scales', 'scales', 'YES', 'yes'],
    ['color alone', 'color', 'Yes', 'yes'],
  ])('R19: "%s" is read in any letter case', (column, part, typed, value) => {
    const { found } = fromCsv(sheet, `chart,${column}\nShop,${typed}\n`);
    expect(found[0].value[part]).toBe(value);
  });

  test('R19: a chart of your own is read by its words', () => {
    const { found } = fromCsv(
      sheet,
      'chart,chart you want to use\nShop,pie OR donut\n',
    );
    expect(found[0].value.own).toBe(ownOf('Pie or donut'));
  });

  test.each([
    [
      'kind of message',
      'Kind of message',
      'flow',
      ['Compare things', 'A number against a target'],
    ],
    [
      'chart you want to use',
      'Chart you want to use',
      'map',
      ['Bars', 'Bubbles'],
    ],
    ['axis starts at zero', 'Axis starts at zero', 'maybe', ['Yes', 'No']],
    ['two scales', 'Two scales', 'maybe', ['Yes', 'No']],
    ['color alone', 'Color alone', 'maybe', ['Yes', 'No']],
    ['kind', 'Kind', 'text', ['Group', 'Date', 'Number']],
  ])('R19: another "%s" is a problem', (column, name, typed, choices) => {
    const { found } = fromCsv(sheet, `chart,${column}\nShop,${typed}\n`);
    expect(found).toHaveLength(1);
    expect(found[0].problem).toContain(
      `"${typed}" is not known for "${name}".`,
    );
    for (const words of choices) {
      expect(found[0].problem).toContain(`"${words}"`);
    }
  });

  test('R19: the fields of a chart are the same on each of its rows', () => {
    expect(
      fromCsv(
        sheet,
        'chart,kind of message,column\nShop,Compare things,Region\nShop,Change over time,Sales\n',
      ).found,
    ).toEqual([
      {
        title: 'Shop',
        problem:
          'Rows 2 and 3 have the same title, but "kind of message" is different.',
      },
    ]);
  });

  test.each([
    ['what people should see', '"What people should see"', 200],
    ['keep it because', '"Keep it because"', 200],
    ['column', 'Row 2: "Column"', 80],
    ['how many different', 'Row 2: "How many different"', 10],
  ])('R19: "%s" has a limit, and is never cut', (column, start, limit) => {
    const read = (length) =>
      fromCsv(sheet, `chart,${column}\nShop,${'x'.repeat(length)}\n`).found[0];
    expect(read(limit).problem).toBeUndefined();
    expect(read(limit + 1)).toEqual({
      title: 'Shop',
      problem: `${start} is ${limit + 1} characters. The limit is ${limit}.`,
    });
  });

  test('R19: 12 columns fit, and 13 do not', () => {
    const read = (number) =>
      fromCsv(sheet, `chart,column\n${'Shop,One\n'.repeat(number)}`).found[0];
    expect(read(12).value.columns).toHaveLength(12);
    expect(read(13)).toEqual({
      title: 'Shop',
      problem: 'There are 13 columns. The limit is 12.',
    });
  });
});

describe('Markdown', () => {
  test('AC-31, AC-37: is the layout of the spec, and comes back', () => {
    const text = `## Sales for each region

- **What people should see:** The north sells twice as much as any other region
- **Kind of message:** Compare things
- **Axis starts at zero:** Yes
- **Two scales:** No
- **Color alone:** No
- **Use:** Bars

| Column | Kind | How many different |
| --- | --- | --- |
| Region | Group | 6 |
| Sales | Number |  |
`;
    expect(toMarkdown(sheet, EXAMPLE)).toBe(text);
    const { found } = fromText(sheet, text);
    expect(found).toHaveLength(1);
    expect(found[0].status).toBe('Ready');
    expect(partsOf(found[0].value)).toEqual(partsOf(EXAMPLE));
  });

  test('an empty chart says "No columns yet."', () => {
    expect(toMarkdown(sheet, EMPTY)).toContain('\n\nNo columns yet.\n');
  });

  test.each([
    ['odd text', ODD],
    ['a chart with warnings', BOOKS],
    ['an empty chart', EMPTY],
  ])('AC-37: %s comes back as it was', (_, own) => {
    const { found } = fromText(sheet, toMarkdown(sheet, own));
    expect(partsOf(found[0].value)).toEqual(partsOf(own));
  });
});

describe('R17: adding several at once', () => {
  // It has 2 columns already.
  const add = (text) => {
    let count = 0;
    return addSeveral(
      sheet,
      chart(),
      'columns',
      text,
      () => `new${(count += 1)}`,
    );
  };
  const added = (text) => add(text).item.columns.slice(2);

  test('AC-8: the cells are in the order of the columns', () => {
    expect(added('Month\tdate\t12\nPrice\tNUMBER\nOnly this\n')).toEqual([
      { id: 'new1', name: 'Month', kind: 'date', many: '12' },
      newRow(sheet, 'columns', 'new2', { name: 'Price', kind: 'number' }),
      newRow(sheet, 'columns', 'new3', { name: 'Only this' }),
    ]);
  });

  test.each(['- One\n* Two\n', '1. One\r\n2. Two\r\n\r\n'])(
    'marks in front are taken off: %j',
    (text) => {
      expect(added(text).map(({ name }) => name)).toEqual(['One', 'Two']);
    },
  );

  test('a first line with two headings is left out, and one heading is text', () => {
    const { item, message } = add('column\tKIND\nOne\n');
    expect(item.columns.slice(2).map(({ name }) => name)).toEqual(['One']);
    expect(message).toBe(
      'Added 1 column. The line with the headings was left out.',
    );
    expect(added('Column\nOne\n').map(({ name }) => name)).toEqual([
      'Column',
      'One',
    ]);
  });

  test.each([
    [
      'a name that is too long',
      `Good\n${'x'.repeat(81)}`,
      'Line 2: "Column" is 81 characters. The limit is 80. Nothing was added.',
    ],
    [
      'another kind',
      'Good\nOne\ttext',
      'Line 2: "text" is not known for "Kind". It can be "Group", "Date" or "Number". Nothing was added.',
    ],
    [
      'a fourth cell',
      'Good\nOne\t\t\tmore',
      'Line 2: There are more than 3 cells. Nothing was added.',
    ],
    ['nothing in it', ' \n\n', 'There is nothing to add yet.'],
  ])('AC-9: %s is named, and nothing is added', (_, text, problem) => {
    expect(add(text)).toEqual({ problem });
  });

  test('AC-10: 12 columns fit, and one more does not', () => {
    // 2 are there already: 2 + 10 = 12.
    expect(add('Some\n'.repeat(10)).item.columns).toHaveLength(12);
    expect(add('Some\n'.repeat(11))).toEqual({
      problem:
        'That would make 13 columns. The limit is 12. Nothing was added.',
    });
  });
});
