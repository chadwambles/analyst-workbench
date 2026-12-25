import { describe, expect, test } from 'vitest';
import { toCsv } from '../../lib/export.js';
import { addSeveral, fromCsv, fromText } from '../../lib/sheet/in.js';
import { csvColumns, csvRows, toMarkdown } from '../../lib/sheet/out.js';
import { createItem, newRow } from '../../lib/sheet/work.js';
import { sheet } from './logic.js';

const dashboardOf = (title, rows, fields = {}) => ({
  ...createItem(sheet, title, '2027-05-20T09:00:00.000Z'),
  title,
  ...fields,
  charts: rows.map((row, index) =>
    newRow(sheet, 'charts', `${title}-${index}`, row),
  ),
});
const csv = (...dashboards) =>
  toCsv(csvColumns(sheet), csvRows(sheet, { dashboards, selectedId: null }));
// A dashboard without its ids and its date, which an import makes new.
const partsOf = (dashboard) => ({
  ...dashboard,
  id: '',
  updatedAt: '',
  charts: dashboard.charts.map((chart) => ({ ...chart, id: '' })),
});
const HEADER =
  'dashboard,most charts on one page,why there are more,row,question,who asks,how often,what they do when it changes,source,keep it because,found,missing,dashboard number';

// The example under "Exports" in the spec.
const PACKING = dashboardOf('Packing floor', [
  {
    question: 'How many orders are waiting right now?',
    who: 'Shift lead',
    often: 'daily',
    act: 'Calls in one more packer',
    source: 'Order system',
  },
  {
    question: 'Which products come back most?',
    who: 'Buyer',
    often: 'monthly',
    act: 'Asks the supplier for a better box',
    source: 'Returns list',
  },
]);
const flagged = dashboardOf(
  'Shop',
  [
    { question: 'How many orders are late?', who: 'Owner', act: 'Calls Ann' },
    {
      question: 'Number of late orders',
      who: 'Owner',
      often: 'rarely',
      act: 'keep an eye on it',
      keep: 'One is for each store',
    },
    { question: 'What broke?', who: 'Owner', act: 'Nothing' },
  ],
  { most: '2', full: 'It hangs on the wall, high up' },
);
const odd = dashboardOf(
  'Shop',
  [
    { question: '=1+1, "all"', who: '+3', act: '-5', source: '@home' },
    { question: "'quoted", who: 'Le caf\u00e9 \u{1F680} | x', source: '007' },
    { question: 'x'.repeat(200), act: 'y'.repeat(200), keep: '1.10' },
    { often: 'quarterly' },
    {},
  ],
  { most: '-1', full: '=2+2, "first"' },
);
const empty = dashboardOf('Empty', []);

describe('CSV', () => {
  test('AC-35: a row for each chart, and one for a dashboard without any', () => {
    const shared = 'Shop,2,"It hangs on the wall, high up"';
    expect(csv(PACKING, flagged, empty).split('\r\n')).toEqual([
      `\uFEFF${HEADER}`,
      'Packing floor,8,,1,How many orders are waiting right now?,Shift lead,Every day,Calls in one more packer,Order system,,,,1',
      'Packing floor,8,,2,Which products come back most?,Buyer,Every month,Asks the supplier for a better box,Returns list,,,,1',
      `${shared},1,How many orders are late?,Owner,,Calls Ann,,,,Find the action,2`,
      `${shared},2,Number of late orders,Owner,Less often,keep an eye on it,,One is for each store,"Nobody acts on it: ""keep an eye""; Same question as chart 1",Find the action,2`,
      `${shared},3,What broke?,Owner,,Nothing,,,"Nobody acts on it: ""Nothing""",Find the action,2`,
      'Empty,8,,,,,,,,,,Add a chart,3',
      '',
    ]);
  });

  test('AC-39: what goes out comes back, also with the same title', () => {
    const dashboards = [PACKING, flagged, odd, empty];
    const { found, unused, unnamed } = fromCsv(sheet, csv(...dashboards));
    expect(found.map(({ title, status }) => [title, status])).toEqual([
      ['Packing floor', 'Ready'],
      ['Shop', 'Find the action'],
      ['Shop', 'Write every question'],
      ['Empty', 'Add a chart'],
    ]);
    expect(found.map(({ value }) => partsOf(value))).toEqual(
      dashboards.map(partsOf),
    );
    expect(found[0].detail).toBe('2 charts.');
    expect(unused).toEqual([]);
    expect(unnamed).toBe(false);
  });

  test('R16: found and missing are skipped, and worked out again', () => {
    const { found, unused } = fromCsv(
      sheet,
      'FOUND,Missing,Question,Dashboard\nSame question,Ready,What broke?,Shop\n',
    );
    expect(unused).toEqual([]);
    expect(found[0].status).toBe('Say who asks');
    expect(partsOf(found[0].value)).toEqual(
      partsOf(dashboardOf('Shop', [{ question: 'What broke?' }])),
    );
  });

  test('R16: a row without a chart is an empty dashboard, or an empty chart with a number', () => {
    const read = (row) =>
      fromCsv(sheet, `dashboard,row,found\nShop,${row},Same\n`).found[0];
    expect(read('')).toMatchObject({
      detail: '0 charts.',
      status: 'Add a chart',
    });
    expect(read('1')).toMatchObject({
      detail: '1 chart.',
      status: 'Write every question',
    });
  });

  test.each([
    ['Every day', 'daily'],
    ['EVERY WEEK', 'weekly'],
    [' every month ', 'monthly'],
    ['Every quarter', 'quarterly'],
    ['less OFTEN', 'rarely'],
    ['daily', 'daily'],
    ['Weekly', 'weekly'],
    ['MONTHLY', 'monthly'],
    ['quarterly', 'quarterly'],
    ['rarely', 'rarely'],
    ['Yearly', 'rarely'],
    ['', ''],
  ])('R16: how often, %j is read as "%s"', (typed, value) => {
    const { found } = fromCsv(
      sheet,
      `dashboard,row,how often\nShop,1,${typed}\n`,
    );
    expect(found[0].value.charts[0].often).toBe(value);
  });

  test('R16: another word is a problem, with what it can be', () => {
    expect(
      fromCsv(sheet, 'dashboard,how often\nShop,Every day\nShop,hourly\n')
        .found,
    ).toEqual([
      {
        title: 'Shop',
        problem:
          'Row 3: "hourly" is not known for "How often". It can be "Every day", "Every week", "Every month", "Every quarter" or "Less often".',
      },
    ]);
  });

  test.each([
    ['an empty limit', 'dashboard,most charts on one page\nShop,\n', '8'],
    ['no column for it', 'dashboard\nShop\n', '8'],
    ['a limit of 12', 'dashboard,most charts on one page\nShop,12\n', '12'],
    ['a limit of 0', 'dashboard,most charts on one page\nShop,0\n', '0'],
  ])('R16: with %s it is as expected', (_, text, most) => {
    expect(fromCsv(sheet, text).found[0].value.most).toBe(most);
  });

  test('R16: the parts above the charts cannot differ from row to row', () => {
    const read = (second) =>
      fromCsv(
        sheet,
        `dashboard,most charts on one page,question\nShop,8,One\nShop,${second},Two\n`,
      ).found[0];
    expect(read('8').value.charts).toHaveLength(2);
    expect(read('9')).toEqual({
      title: 'Shop',
      problem:
        'Rows 2 and 3 have the same title, but "most charts on one page" is different.',
    });
  });

  test.each([
    ['most charts on one page', '"Most charts on one page"', 2],
    ['why there are more', '"Why there are more"', 200],
    ['question', 'Row 2: "Question"', 200],
    ['who asks', 'Row 2: "Who asks"', 80],
    [
      'what they do when it changes',
      'Row 2: "What they do when it changes"',
      200,
    ],
    ['source', 'Row 2: "Source"', 80],
    ['keep it because', 'Row 2: "Keep it because"', 200],
  ])('R16: "%s" has a limit, and is never cut', (column, name, limit) => {
    const read = (length) =>
      fromCsv(sheet, `dashboard,${column}\nShop,${'x'.repeat(length)}\n`)
        .found[0];
    expect(read(limit).problem).toBeUndefined();
    expect(read(limit + 1)).toEqual({
      title: 'Shop',
      problem: `${name} is ${limit + 1} characters. The limit is ${limit}.`,
    });
  });

  test('R16: 50 charts fit, and 51 do not', () => {
    const read = (number) =>
      fromCsv(sheet, `dashboard,question\n${'Shop,One\n'.repeat(number)}`)
        .found[0];
    expect(read(50).value.charts).toHaveLength(50);
    expect(read(51)).toEqual({
      title: 'Shop',
      problem: 'There are 51 charts. The limit is 50.',
    });
  });
});

describe('Markdown', () => {
  test('AC-34, AC-40: is the layout of the spec, and comes back', () => {
    const text = `## Packing floor

- **Most charts on one page:** 8

| Question | Who asks | How often | What they do when it changes | Source | Keep it because | Found |
| --- | --- | --- | --- | --- | --- | --- |
| How many orders are waiting right now? | Shift lead | Every day | Calls in one more packer | Order system |  |  |
| Which products come back most? | Buyer | Every month | Asks the supplier for a better box | Returns list |  |  |
`;
    expect(toMarkdown(sheet, PACKING)).toBe(text);
    const { found } = fromText(sheet, text);
    expect(found).toHaveLength(1);
    expect(found[0].status).toBe('Ready');
    expect(partsOf(found[0].value)).toEqual(partsOf(PACKING));
  });

  test('an empty dashboard says "No charts yet.", and comes back', () => {
    const text = toMarkdown(sheet, empty);
    expect(text).toBe(
      '## Empty\n\n- **Most charts on one page:** 8\n\nNo charts yet.\n',
    );
    const { found } = fromText(sheet, text);
    expect(found[0].status).toBe('Add a chart');
    expect(partsOf(found[0].value)).toEqual(partsOf(empty));
  });

  test('R16: pasted text without a limit gets 8', () => {
    expect(
      fromText(sheet, '## Shop\n\nNo charts yet.\n').found[0].value.most,
    ).toBe('8');
  });

  test('says what was found, also with a reason', () => {
    expect(toMarkdown(sheet, flagged)).toBe(`## Shop

- **Most charts on one page:** 2
- **Why there are more:** It hangs on the wall, high up

| Question | Who asks | How often | What they do when it changes | Source | Keep it because | Found |
| --- | --- | --- | --- | --- | --- | --- |
| How many orders are late? | Owner |  | Calls Ann |  |  |  |
| Number of late orders | Owner | Less often | keep an eye on it |  | One is for each store | Nobody acts on it: "keep an eye"; Same question as chart 1 |
| What broke? | Owner |  | Nothing |  |  | Nobody acts on it: "Nothing" |
`);
  });

  test.each([
    ['odd text', odd],
    ['an unfinished dashboard', flagged],
  ])('AC-40: %s comes back as it was', (_, dashboard) => {
    const { found } = fromText(sheet, toMarkdown(sheet, dashboard));
    expect(partsOf(found[0].value)).toEqual(partsOf(dashboard));
  });
});

describe('R14: adding several at once', () => {
  // PACKING has 2 charts already.
  const add = (text) => {
    let count = 0;
    return addSeveral(
      sheet,
      PACKING,
      'charts',
      text,
      () => `new${(count += 1)}`,
    );
  };
  const added = (text) => add(text).item.charts.slice(2);
  const questions = (text) => added(text).map(({ question }) => question);

  test('AC-8: the cells are in the order of the columns', () => {
    expect(
      added(
        'What broke?\tOwner\tEVERY week\tCalls Ann\tRepair log\tWe know\nOnly this\n',
      ),
    ).toEqual([
      {
        id: 'new1',
        question: 'What broke?',
        who: 'Owner',
        often: 'weekly',
        act: 'Calls Ann',
        source: 'Repair log',
        keep: 'We know',
      },
      newRow(sheet, 'charts', 'new2', { question: 'Only this' }),
    ]);
  });

  test.each(['- One\n* Two\n', '1. One\r\n2. Two\r\n\r\n'])(
    'marks in front are taken off: %j',
    (text) => {
      expect(questions(text)).toEqual(['One', 'Two']);
    },
  );

  test('a first line with two headings is left out, and one heading is text', () => {
    const text = 'question\tWHO asks\nOne\n';
    expect(questions(text)).toEqual(['One']);
    expect(add(text).message).toBe(
      'Added 1 chart. The line with the headings was left out.',
    );
    expect(questions('Question\nOne\n')).toEqual(['Question', 'One']);
  });

  test.each([
    [
      'a question that is too long',
      `Good\n${'x'.repeat(201)}`,
      'Line 2: "Question" is 201 characters. The limit is 200. Nothing was added.',
    ],
    [
      'another word for how often',
      'Good\nOne\tOwner\thourly',
      'Line 2: "hourly" is not known for "How often". It can be "Every day", "Every week", "Every month", "Every quarter" or "Less often". Nothing was added.',
    ],
    [
      'a seventh cell',
      'Good\nOne\t\t\t\t\t\tmore',
      'Line 2: There are more than 6 cells. Nothing was added.',
    ],
    ['nothing in it', ' \n\n', 'There is nothing to add yet.'],
  ])('AC-9: %s is named, and nothing is added', (_, text, problem) => {
    expect(add(text)).toEqual({ problem });
  });

  test('AC-10: 50 charts fit, and one more does not', () => {
    // 2 are there already: 2 + 48 = 50.
    expect(add('Some\n'.repeat(48)).item.charts).toHaveLength(50);
    expect(add('Some\n'.repeat(49))).toEqual({
      problem: 'That would make 51 charts. The limit is 50. Nothing was added.',
    });
  });
});
