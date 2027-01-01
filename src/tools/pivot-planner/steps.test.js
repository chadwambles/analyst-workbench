import { describe, expect, test } from 'vitest';
import { createItem } from '../../lib/sheet/work.js';
import { sheet, withRows } from './logic.js';
import { pivotOf } from './pivot.js';
import { prepare } from './rows.js';
import { inWords, stepsFor } from './steps.js';

const NOW = '2027-05-20T09:00:00.000Z';
const cut = (line) => line.split('|');
const tableOf = (headings, ...lines) =>
  prepare({ headings: cut(headings), rows: lines.map(cut) });
// An answer after the rows were opened, as on the screen.
const plan = (table, answers) =>
  withRows(
    {
      ...withRows(createItem(sheet, 'p1', NOW), table),
      program: 'excel',
      ...answers,
    },
    table,
  );
const SALES = tableOf(
  'Region|Year|Amount|Status|Order date|Customer',
  'North|2026|30000|Paid|2026-03-04|C1',
  'South|2027|18210|Paid|2027-03-04|C2',
  'North|2027|30000|Open|2027-04-04|C1',
);
const EACH = {
  kind: 'each',
  measure: 'sum',
  value: 'Amount',
  by: 'Region',
  step: 'month',
};
const FULL = {
  ...EACH,
  across: 'Year',
  filter: 'Status',
  keepOnly: 'Paid',
};
const TIME = { ...EACH, kind: 'time', by: '', date: 'Order date' };
const SHARE = { ...EACH, kind: 'share' };
const DIFFERENT = { ...EACH, kind: 'different', value: 'Customer' };
const PROGRAMS = ['excel', 'sheets'];

const resultOf = (total, rows = []) => ({
  rows,
  across: [],
  totals: [],
  total,
  size: 3,
  notes: [],
});
const SHARES = resultOf(1, [
  { label: 'South', values: [], total: 0.375 },
  { label: 'North', values: [], total: 0.625 },
]);
const steps = (answers, result = resultOf(48210), table = SALES) =>
  stepsFor(plan(table, answers), result);
const text = (...given) => steps(...given).join('\n');
const inBoth = (words) =>
  PROGRAMS.flatMap((program) =>
    words.map(([answers, ...rest]) => [{ ...answers, program }, ...rest]),
  );

describe('AC-10: the question in words', () => {
  const words = (answers) => inWords(plan(SALES, answers));
  test('the sentence of the spec', () => {
    expect(words(FULL)).toBe(
      'The total of Amount for each Region, side by side for Year, only where Status is Paid.',
    );
  });
  test('without what was not chosen', () => {
    expect(words(EACH)).toBe('The total of Amount for each Region.');
    expect(words({ ...EACH, across: 'Year' })).toBe(
      'The total of Amount for each Region, side by side for Year.',
    );
    expect(words({ ...FULL, across: '' })).toBe(
      'The total of Amount for each Region, only where Status is Paid.',
    );
  });
  test.each([
    ['average', /average/i],
    ['lowest', /lowest/i],
    ['highest', /highest/i],
  ])('%s', (measure, word) => {
    const found = words({ ...EACH, measure });
    expect(found).toMatch(word);
    expect(found).toContain('Amount');
    expect(found).not.toMatch(/total/i);
  });
  test('a count is not of a column that was chosen before', () => {
    const found = words({ ...EACH, measure: 'count' });
    expect(found).toContain('Region');
    expect(found).not.toContain('Amount');
  });
  test.each(['day', 'month', 'quarter', 'year'])('over time, by %s', (step) => {
    const found = words({ ...TIME, step });
    expect(found).toContain('Amount');
    expect(found).toContain('Order date');
    expect(found).toMatch(new RegExp(`\\b${step}\\b`));
  });
  test('a share, and different ones', () => {
    expect(words(SHARE)).toMatch(/share/i);
    expect(words(SHARE)).toContain('Region');
    expect(words(DIFFERENT)).toMatch(/different/i);
    expect(words(DIFFERENT)).toContain('Customer');
  });
});

describe('AC-27: the steps have the names of the columns', () => {
  test.each(inBoth([[FULL]]))('%j', (answers) => {
    const found = text(answers);
    for (const name of ['Region', 'Year', 'Amount', 'Status', 'Paid'])
      expect(found).toContain(name);
    for (const place of ['Rows', 'Columns', 'Values', 'Filters'])
      expect(found).toContain(place);
  });
  test.each(PROGRAMS)('a list of texts without numbers: %s', (program) => {
    const found = steps({ ...FULL, program });
    expect(found.length).toBeGreaterThan(3);
    for (const step of found) {
      expect(step.trim()).not.toBe('');
      expect(step).not.toMatch(/^\s*\d+[.)]/);
      expect(step).not.toMatch(/undefined|null|NaN/);
    }
  });
  test('the menus of Excel', () => {
    const found = text(FULL);
    for (const menu of ['Insert', 'PivotTable', 'OK', 'Summarize Values By'])
      expect(found).toContain(menu);
    expect(found).not.toContain('Summarize by');
  });
  test('the menus of Google Sheets', () => {
    const found = text({ ...FULL, program: 'sheets' });
    for (const menu of [
      'Insert',
      'Pivot table',
      'Create',
      'Summarize by',
      'Filter by values',
    ])
      expect(found).toContain(menu);
    expect(found).not.toContain('Summarize Values By');
  });
  test('without a filter there is no value to choose', () => {
    expect(text({ ...EACH, program: 'sheets' })).not.toContain(
      'Filter by values',
    );
  });
  test.each([
    ['excel', 'sum', /\bSum\b/],
    ['excel', 'count', /\bCount\b/],
    ['excel', 'average', /\bAverage\b/],
    ['excel', 'lowest', /\bMin\b/],
    ['excel', 'highest', /\bMax\b/],
    ['sheets', 'sum', /\bSUM\b/],
    ['sheets', 'count', /\bCOUNTA\b/],
    ['sheets', 'average', /\bAVERAGE\b/],
    ['sheets', 'lowest', /\bMIN\b/],
    ['sheets', 'highest', /\bMAX\b/],
  ])('%s has a name for %s', (program, measure, name) => {
    expect(text({ ...EACH, program, measure })).toMatch(name);
  });
});

describe('AC-27: the step of the dates', () => {
  const ALL = {
    excel: [
      'Days, Months and Years',
      'Months and Years',
      'Quarters and Years',
      'Years',
    ],
    sheets: ['Year-Month-Day', 'Year-Month', 'Year-Quarter', 'Year'],
  };
  const MENU = { excel: 'Group', sheets: 'Create pivot date group' };
  test.each(
    PROGRAMS.flatMap((program) =>
      ['day', 'month', 'quarter', 'year'].map((step, nr) => [
        program,
        step,
        ALL[program][nr],
      ]),
    ),
  )('%s, by %s: %s', (program, step, name) => {
    const found = text({ ...TIME, program, step });
    expect(found).toContain('Order date');
    expect(found).toContain(MENU[program]);
    expect(found).toContain(name);
    // Not one of the others, unless its name is a part of this one.
    for (const other of ALL[program])
      if (!name.includes(other)) expect(found).not.toContain(other);
  });
  test.each(PROGRAMS)('without a date there is none: %s', (program) => {
    expect(text({ ...EACH, program })).not.toContain('date group');
    expect(text({ ...EACH, program })).not.toContain('Months and Years');
  });
});

describe('R12: shares, different ones and counts', () => {
  test('a share', () => {
    const excel = text(SHARE, SHARES);
    expect(excel).toContain('Show Values As');
    expect(excel).toContain('% of Grand Total');
    const sheets = text({ ...SHARE, program: 'sheets' }, SHARES);
    expect(sheets).toContain('Show as');
    expect(sheets).toContain('% of grand total');
    expect(text(EACH)).not.toMatch(/% of grand total/i);
  });
  test('AC-22: only different ones in Excel need the Data Model', () => {
    // "Distinct Count" is what Excel calls it. The spec doesn't say the name.
    const found = text(DIFFERENT);
    expect(found).toContain('Data Model');
    expect(found).toContain('Distinct Count');
    expect(text(EACH)).not.toContain('Data Model');
    const sheets = text({ ...DIFFERENT, program: 'sheets' });
    expect(sheets).toContain('COUNTUNIQUE');
    expect(sheets).not.toContain('Data Model');
  });

  const COUNT = { ...EACH, measure: 'count', value: '' };
  test.each(PROGRAMS)('a count uses a column that is full: %s', (program) => {
    const table = tableOf(
      'Region|Amount|Receipt',
      '|5|R1',
      'North||R2',
      'North|5|R3',
    );
    const found = text({ ...COUNT, program }, resultOf(3), table);
    expect(found).toContain('Receipt');
    expect(found).not.toContain('Amount');
    expect(found).not.toMatch(/\b1 in each row\b/);
  });
  test.each(PROGRAMS)(
    'when every column has empty cells, they add one: %s',
    (program) => {
      const table = tableOf('Region|Amount', '|5', 'North|', 'North|5');
      const found = text({ ...COUNT, program }, resultOf(3), table);
      expect(found).toMatch(/\b1 in each row\b/);
    },
  );
});

describe('R7: columns without a heading', () => {
  const table = tableOf('Region|Amount|', 'North|5|x', 'South|6|y');
  test.each(PROGRAMS)('the steps start with it: %s', (program) => {
    expect(steps({ ...EACH, program }, resultOf(11), table)[0]).toBe(
      'First give column C a heading in your sheet. A pivot table needs one for each column.',
    );
  });
  test('not when every column has one', () => {
    expect(text(EACH)).not.toContain('First give');
  });
});

describe('AC-28: the last step says what to compare with', () => {
  const last = (...given) => steps(...given).at(-1);
  test.each(PROGRAMS)('the grand total: %s', (program) => {
    expect(last({ ...EACH, program })).toBe(
      'The grand total should be 48,210. Does yours say the same?',
    );
  });
  test('zero is a total too', () => {
    expect(last(EACH, resultOf(0))).toBe(
      'The grand total should be 0. Does yours say the same?',
    );
  });
  test('no digits that only a computer makes', () => {
    // A computer has 0.30000000000000004 for this.
    const found = last(EACH, resultOf(0.1 + 0.2));
    expect(found).toMatch(/ should be 0\.30?\. /);
  });
  test.each(PROGRAMS)(
    'a share has that of the largest group: %s',
    (program) => {
      const found = last({ ...SHARE, program }, SHARES);
      expect(found).toContain('North');
      expect(found).toContain('62.5%');
      expect(found).not.toContain('37.5%');
    },
  );
  test.each(inBoth([[EACH], [TIME], [SHARE], [DIFFERENT]]))(
    'without a result it names no total: %j',
    (answers) => {
      const found = last(answers, null);
      expect(found).not.toMatch(/\d|null|NaN|undefined/);
    },
  );
});

test.each(inBoth([[FULL], [TIME], [SHARE], [DIFFERENT]]))(
  'AC-8: after a refresh the plan and the steps are the same: %j',
  (answers) => {
    const item = plan(SALES, answers);
    const saved = JSON.parse(JSON.stringify(item));
    expect(stepsFor(saved, null)).toEqual(stepsFor(item, null));
    expect(inWords(saved)).toBe(inWords(item));
  },
);

describe('what a sheet can read in another way', () => {
  const steps = (headings, rows, parts, more = {}) => {
    const table = { ...prepare({ headings, rows }), ...more };
    const item = withRows(
      { ...createItem(sheet), columns: [], ...parts },
      table,
    );
    return stepsFor(item, pivotOf(table, item));
  };
  const time = { kind: 'time', value: 'Amount', date: 'Day', step: 'month' };

  test.each([
    ['13/4/2027', '', 'April 3', 'March 4'],
    ['4/13/2027', '', 'March 4', 'April 3'],
    ['3/4/2027', 'dmy', 'April 3', 'March 4'],
    ['3/4/2027', 'mdy', 'March 4', 'April 3'],
  ])('%s, answered "%s"', (day, order, right, wrong) => {
    expect(
      steps(['Day', 'Amount'], [[day, '1']], { ...time, order }),
    ).toContain(
      `Compare one month too, and not only the total. Your sheet has to read 3/4/2027 as ${right}. With the settings of another country it reads ${wrong}.`,
    );
  });
  test('nothing is said of 2027-04-13, or by year', () => {
    const own = (day, step) =>
      steps(['Day', 'Amount'], [[day, '1']], { ...time, step }).join(' ');
    expect(own('2027-04-13', 'month')).not.toContain('Compare one');
    expect(own('13/4/2027', 'year')).not.toContain('Compare one');
  });
  test('Google Sheets keeps each way that the value is written', () => {
    const parts = {
      kind: 'each',
      program: 'sheets',
      value: 'Amount',
      by: 'Region',
      filter: 'Status',
      keepOnly: 'Paid',
    };
    const own = (second) =>
      steps(
        ['Region', 'Status', 'Amount'],
        [
          ['North', 'Paid', '1'],
          ['North', second, '2'],
        ],
        parts,
      ).join(' ');
    expect(own('paid')).toContain(
      'check only Paid, in each way that it is written.',
    );
    expect(own('Paid')).toContain('check only Paid.');
  });
  test('Excel can stop at an empty row', () => {
    const parts = { kind: 'each', value: 'Amount', by: 'Region' };
    const own = (more) =>
      steps(['Region', 'Amount'], [['North', '1']], parts, more)[0];
    expect(own({ hasGap: true })).toBe(
      'Take out the empty rows between your rows first. Excel can stop at one.',
    );
    expect(own({})).toBe(
      'Click in your rows. Choose Insert, PivotTable, and then OK.',
    );
  });
  test('the last step has the decimals of the table', () => {
    const parts = { kind: 'each', value: 'Amount', by: 'Region' };
    const rows = [
      ['North', '1.25'],
      ['South', '1.25'],
    ];
    expect(steps(['Region', 'Amount'], rows, parts).at(-1)).toBe(
      'The grand total should be 2.50. Does yours say the same?',
    );
  });
});
