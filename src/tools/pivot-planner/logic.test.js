import * as fc from 'fast-check';
import { describe, expect, test } from 'vitest';
import { createItem, isSavedWork } from '../../lib/sheet/work.js';
import { counts, nextStep, sheet, STATUS, withRows } from './logic.js';
import { prepare } from './rows.js';

const NOW = '2027-05-20T09:00:00.000Z';
const cut = (line) => line.split('|');
const tableOf = (headings, ...lines) =>
  prepare({ headings: cut(headings), rows: lines.map(cut) });
const newPivot = () => createItem(sheet, 'p1', NOW);
// An answer after the rows were opened, as on the screen.
const plan = (table, answers) =>
  withRows({ ...withRows(newPivot(), table), ...answers }, table);
// A reason for a finding, also when the work has a place for it already.
const withReason = (item, table, finding, column, why) => {
  const isThis = (keep) => keep.finding === finding && keep.column === column;
  const keeps = item.keeps.some(isThis)
    ? item.keeps.map((keep) => (isThis(keep) ? { ...keep, why } : keep))
    : [...item.keeps, { id: `why-${finding}-${column}`, finding, column, why }];
  return withRows({ ...item, keeps }, table);
};
const refreshed = (item) => JSON.parse(JSON.stringify(item));
const shown = (item) =>
  counts(item).map(({ count, words }) =>
    [count, words].filter((part) => (part ?? '') !== '').join(' '),
  );

const SALES = tableOf(
  'Region|Customer ID|Amount|Status|Day|Rate',
  'North|101|10|Paid|2027-03-04|3',
  'South|102|20|Open|2027-04-05|4',
  'North|103|10|Paid|2027-05-06|3',
);
const EACH = { kind: 'each', measure: 'sum', value: 'Amount', by: 'Region' };
const TIME = {
  kind: 'time',
  measure: 'sum',
  value: 'Amount',
  date: 'Day',
  step: 'month',
};
const OPEN_DATES = tableOf(
  'Region|Amount|Customer ID|Day',
  'North|1|101|3/4/2027',
  'South|1|102|3/4/2027',
);

describe('the pivot', () => {
  test('the sheet has the names and limits of the spec', () => {
    expect(sheet).toMatchObject({
      key: 'pivots',
      item: 'pivot',
      items: 'pivots',
      untitled: 'Untitled pivot',
      ready: 'Ready',
      fields: {
        value: { limit: 80 },
        by: { limit: 80 },
        across: { limit: 80 },
        date: { limit: 80 },
        filter: { limit: 80 },
        keepOnly: { limit: 80 },
        size: { limit: 10 },
      },
      tables: {
        columns: { limit: 100, parts: { name: { limit: 80 } } },
        keeps: {
          limit: 20,
          parts: {
            finding: { limit: 40 },
            column: { limit: 80 },
            why: { limit: 200 },
          },
        },
      },
    });
  });
  test.each([
    ['program', ['excel', 'sheets']],
    ['kind', ['different', 'each', 'share', 'time']],
    ['measure', ['average', 'count', 'highest', 'lowest', 'sum']],
    ['step', ['day', 'month', 'quarter', 'year']],
    ['order', ['dmy', 'mdy']],
  ])('the choices of %s', (field, choices) => {
    const found = Object.keys(sheet.fields[field].choices);
    expect(found.filter((choice) => choice !== '').sort()).toEqual(choices);
  });
  test('the words of each status', () => {
    expect(STATUS).toEqual({
      open: 'Open your rows',
      question: 'Say what you want to know',
      finish: 'Finish the question',
      order: 'Say which comes first',
      period: 'Say what the period means',
      found: 'Look at what was found',
      ready: 'Ready',
    });
  });
});

describe('AC-30: each condition of R1, with the callout of R3', () => {
  test.each([
    [
      'no columns',
      newPivot,
      'Open your rows',
      "Open a CSV, or paste the rows with their headings. They're never saved.",
      /^Open a CSV file$/,
    ],
    [
      'no kind of question',
      () => plan(SALES, { kind: '' }),
      'Say what you want to know',
      'What do you want to know from these rows?',
      /^Go to "Your question"$/,
    ],
    [
      'no amounts',
      () => plan(SALES, { ...EACH, value: '' }),
      'Finish the question',
      'Which column has the amounts?',
      /^Go to /,
    ],
    [
      'no order',
      () => plan(OPEN_DATES, TIME),
      'Say which comes first',
      'Is 3/4/2027 March 4 or April 3?',
      /^Go to /,
    ],
    [
      'a finding',
      () => plan(SALES, { ...EACH, value: 'Customer ID' }),
      'Look at what was found',
      '"Customer ID" is an ID. Adding up IDs gives a number that means nothing.',
      /^Go to "What was found"$/,
    ],
  ])('%s', (_, make, status, message, action) => {
    const item = make();
    // After a refresh too: only what is saved is there then.
    for (const one of [item, refreshed(item)]) {
      expect(sheet.status(one)).toBe(status);
      const step = nextStep(one);
      expect(step.message).toBe(message);
      expect(step.action).toMatch(action);
      expect(step.goTo).toBeTruthy();
    }
  });

  test.each([
    ['each, without for each', { ...EACH, by: '' }],
    ['only spaces', { ...EACH, by: '   ' }],
    ['time, without the amounts', { ...TIME, value: '' }],
    ['time, without the date', { ...TIME, date: '' }],
    [
      'a count over time, without the date',
      { ...TIME, measure: 'count', date: '' },
    ],
    ['share, without the amounts', { ...EACH, kind: 'share', value: '' }],
    ['share, without for each', { ...EACH, kind: 'share', by: '' }],
    ['different, without a column', { ...EACH, kind: 'different', value: '' }],
    ['different, without for each', { ...EACH, kind: 'different', by: '' }],
    // Half of a filter could give the wrong rows, so it isn't left out in silence.
    ['a filter without a value', { ...EACH, filter: 'Status', keepOnly: '' }],
  ])('finish the question: %s', (_, answers) => {
    const item = plan(SALES, answers);
    expect(sheet.status(item)).toBe('Finish the question');
    expect(nextStep(item).message).not.toBe('');
  });
  test.each([
    ['for each', { ...EACH, by: '' }],
    ['the date', { ...TIME, date: '' }],
  ])('it does not ask for the amounts when %s is missing', (_, answers) => {
    expect(nextStep(plan(SALES, answers)).message).not.toBe(
      'Which column has the amounts?',
    );
  });

  test('an unfinished question comes before the order', () => {
    const item = plan(OPEN_DATES, { ...TIME, value: '' });
    expect(sheet.status(item)).toBe('Finish the question');
  });
  test('the order comes before what was found', () => {
    const item = plan(OPEN_DATES, { ...TIME, value: 'Customer ID' });
    expect(sheet.status(item)).toBe('Say which comes first');
    const answered = withRows({ ...item, order: 'dmy' }, OPEN_DATES);
    expect(sheet.status(answered)).toBe('Look at what was found');
  });
  test('the order of a date that is not used is not asked', () => {
    expect(sheet.status(plan(OPEN_DATES, EACH))).toBe('Ready');
  });
});

describe('AC-31: ready', () => {
  const PROOF = tableOf('Day|Amount', '3/4/2027|1', '14/3/2027|1');
  test.each([
    ['a total', SALES, EACH],
    [
      'with everything',
      SALES,
      { ...EACH, across: 'Status', filter: 'Status', keepOnly: 'Paid' },
    ],
    [
      'a count without a column',
      SALES,
      { ...EACH, measure: 'count', value: '' },
    ],
    ['over time', SALES, TIME],
    ['dates with proof', PROOF, TIME],
    ['an answer for the order', OPEN_DATES, { ...TIME, order: 'mdy' }],
    ['a share', SALES, { ...EACH, kind: 'share' }],
    [
      'different ones',
      SALES,
      { ...EACH, kind: 'different', value: 'Customer ID' },
    ],
  ])('%s', (_, table, answers) => {
    const item = plan(table, answers);
    for (const one of [item, refreshed(item)]) {
      expect(sheet.status(one)).toBe('Ready');
      expect(nextStep(one)).toBe(null);
    }
  });
});

describe('AC-26: a reason', () => {
  const IDS = { ...EACH, value: 'Customer ID' };
  const status = (item) => sheet.status(refreshed(item));
  test('makes it ready, and only spaces do not', () => {
    const item = plan(SALES, IDS);
    const kept = withReason(item, SALES, 'ids', 'Customer ID', 'A check');
    expect(status(kept)).toBe('Ready');
    expect(nextStep(kept)).toBe(null);
    expect(kept.keeps).toContainEqual(
      expect.objectContaining({
        finding: 'ids',
        column: 'Customer ID',
        why: 'A check',
      }),
    );
    const empty = withReason(item, SALES, 'ids', 'Customer ID', '   ');
    expect(status(empty)).toBe('Look at what was found');
  });
  test('belongs to its finding and its column', () => {
    const item = plan(SALES, IDS);
    for (const [finding, column] of [
      ['average', 'Customer ID'],
      ['ids', 'Rate'],
    ])
      expect(status(withReason(item, SALES, finding, column, 'Fine'))).toBe(
        'Look at what was found',
      );
  });
  test('each finding needs its own', () => {
    const table = tableOf(
      'Region|Customer ID',
      'North|101',
      'North|102',
      '|103',
    );
    const item = plan(table, IDS);
    expect(shown(item)).toContain('2 to look at');
    const one = withReason(item, table, 'ids', 'Customer ID', 'A check');
    expect(status(one)).toBe('Look at what was found');
    expect(shown(one)).toContain('1 to look at');
    const two = withReason(one, table, 'empty', 'Region', 'Online orders');
    expect(status(two)).toBe('Ready');
    expect(shown(two)).toContain('0 to look at');
  });
  test('a result that is too large can have one', () => {
    const lines = Array.from({ length: 51 }, (_, nr) => `Region ${nr}|5`);
    const table = tableOf('Region|Amount', ...lines);
    const item = plan(table, EACH);
    expect(status(item)).toBe('Look at what was found');
    expect(status(withReason(item, table, 'large', '', 'For a file'))).toBe(
      'Ready',
    );
  });
  test('answers no question', () => {
    const item = plan(OPEN_DATES, TIME);
    expect(status(withReason(item, OPEN_DATES, 'dates', 'Day', 'Fine'))).toBe(
      'Say which comes first',
    );
  });
});

describe('AC-25: what the visitor says that a column is', () => {
  const say = (item, table, name, use) =>
    withRows(
      {
        ...item,
        columns: item.columns.map((column) =>
          column.name === name ? { ...column, use } : column,
        ),
      },
      table,
    );
  const useOf = (item, name) =>
    item.columns.find((column) => column.name === name).use;
  test('an amount is not flagged, and stays an amount', () => {
    const item = plan(SALES, { ...EACH, value: 'Customer ID' });
    expect(useOf(item, 'Customer ID')).toBe('id');
    const said = say(item, SALES, 'Customer ID', 'amount');
    expect(sheet.status(said)).toBe('Ready');
    expect(useOf(said, 'Customer ID')).toBe('amount');
    // After another choice, and after a refresh and the same file again.
    const again = withRows({ ...refreshed(said), by: 'Status' }, SALES);
    expect(useOf(again, 'Customer ID')).toBe('amount');
    expect(sheet.status(again)).toBe('Ready');
  });
  test('and the other way around', () => {
    const said = say(plan(SALES, EACH), SALES, 'Amount', 'id');
    expect(sheet.status(said)).toBe('Look at what was found');
  });
});

describe('AC-9: another file', () => {
  const FULL = {
    ...EACH,
    across: 'Rate',
    filter: 'Status',
    keepOnly: 'Paid',
  };
  test('the same columns in another order keep every choice', () => {
    const table = tableOf(
      'Rate|Status|Amount|Region|Customer ID|Day',
      '3|Paid|7|East|104|2027-03-04',
    );
    const item = withRows(plan(SALES, FULL), table);
    expect(item).toMatchObject({ ...FULL, size: '1' });
    expect(item.columns.map(({ name }) => name)).toEqual([
      'Rate',
      'Status',
      'Amount',
      'Region',
      'Customer ID',
      'Day',
    ]);
  });
  test('a column that is gone empties its field, and no other', () => {
    const table = tableOf('Region|Status|Rate', 'North|Paid|3');
    const item = withRows(plan(SALES, FULL), table);
    expect(item).toMatchObject({ ...FULL, value: '' });
    expect(sheet.status(item)).toBe('Finish the question');
  });
  test('the value of a filter goes with its column', () => {
    const table = tableOf('Region|Amount|Rate', 'North|5|3');
    const item = withRows(plan(SALES, FULL), table);
    expect(item).toMatchObject({ ...EACH, filter: '', keepOnly: '' });
  });
  test('the date too', () => {
    const table = tableOf('Region|Amount', 'North|5');
    expect(withRows(plan(SALES, TIME), table)).toMatchObject({
      ...TIME,
      date: '',
    });
  });
});

describe('R4: the counts', () => {
  test('a new pivot', () => {
    const found = shown(newPivot());
    expect(found).toHaveLength(3);
    expect(found).toContain('0 rows');
    expect(found).toContain('No result yet');
    expect(found).toContain('0 to look at');
  });
  test('340 rows, and 1 to look at', () => {
    const lines = Array.from({ length: 340 }, (_, nr) => `North|${nr}`);
    const table = tableOf('Region|Customer ID', ...lines);
    const item = plan(table, { ...EACH, value: 'Customer ID' });
    expect(item.size).toBe('340');
    expect(shown(item)).toContain('340 rows');
    expect(shown(item)).toContain('1 to look at');
  });
  test('zero is still shown, and an open question has no result', () => {
    const found = shown(plan(SALES, { ...EACH, by: '' }));
    expect(found).toContain('3 rows');
    expect(found).toContain('No result yet');
    expect(found).toContain('0 to look at');
  });
});

// Without the ids, which are random and can have any four digits.
const savedAs = (item) =>
  JSON.stringify(item).replace(/[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}/g, '');
describe('AC-8: nothing that is saved holds a row or a result', () => {
  const SECRET = tableOf(
    'Region|Store|Amount|Customer ID|Day|Status',
    'Jansen|00987|40103|C-7781|14/3/2027|Paid',
    'Jansen |00988|8107|C-7781|15/3/2027|Lost',
    '|00989|unreadable|C-7782|someday|=SECRET(1)',
    'Pietersen|00989|0|C-7783|16/3/2027|Paid',
  );
  const VALUES = [
    ...['Jansen', 'Pietersen', '0098', '40103', '8107', 'C-778'],
    ...['14/3/2027', '15/3/2027', '2027', 'unreadable', 'someday'],
    ...['Lost', 'SECRET'],
    // The total of the amounts.
    ...['48210', '48,210'],
  ];
  test.each([
    ['no question', { kind: '' }],
    ['a total', EACH],
    ['side by side', { ...EACH, across: 'Store' }],
    ['a count', { ...EACH, measure: 'count', value: '' }],
    ['over time', TIME],
    ['a share', { ...EACH, kind: 'share' }],
    ['different ones', { ...EACH, kind: 'different', value: 'Customer ID' }],
  ])('%s', (_, answers) => {
    const item = plan(SECRET, answers);
    const saved = savedAs({ ...item, updatedAt: '' });
    for (const value of VALUES) expect(saved).not.toContain(value);
    expect(saved).not.toContain('Paid');
    expect(item).toMatchObject({ ...answers, size: '4' });
  });
  test('only the value of the filter is there', () => {
    const answers = { ...EACH, filter: 'Status', keepOnly: 'Paid' };
    const item = plan(SECRET, answers);
    expect(item.keepOnly).toBe('Paid');
    const saved = savedAs({ ...item, keepOnly: '', updatedAt: '' });
    for (const value of [...VALUES, 'Paid']) expect(saved).not.toContain(value);
  });
  test('an example of a date is a value of a row too', () => {
    const table = tableOf('Day|Amount', '7/8/2027|1', '9/10/2027|1');
    const item = plan(table, TIME);
    expect(sheet.status(item)).toBe('Say which comes first');
    const saved = savedAs({ ...item, updatedAt: '' });
    expect(saved).not.toMatch(/7\/8|8\/7|9\/10|10\/9|2027/);
  });
  test('of any rows', async () => {
    // Nine signs that nothing else in the work has.
    const secret = fc.stringMatching(/^[qxz]{9}$/);
    await fc.assert(
      fc.property(
        fc.array(fc.tuple(secret, secret, secret), {
          minLength: 1,
          maxLength: 9,
        }),
        fc.constantFrom('each', 'time', 'share', 'different'),
        (rows, kind) => {
          const table = prepare({
            headings: ['Region', 'Amount', 'Day'],
            rows,
          });
          const saved = JSON.stringify(plan(table, { ...EACH, ...TIME, kind }));
          for (const value of rows.flat()) expect(saved).not.toContain(value);
        },
      ),
      { numRuns: 100 },
    );
  });
  test('what is saved can be opened again', () => {
    for (const answers of [{ kind: '' }, EACH, TIME]) {
      const item = refreshed(plan(SECRET, answers));
      expect(isSavedWork(sheet, { pivots: [item], selectedId: item.id })).toBe(
        true,
      );
    }
  });
  test('the names and kinds of the columns are saved', () => {
    expect(plan(SALES, EACH).columns).toMatchObject([
      { name: 'Region', kind: 'text', use: '' },
      { name: 'Customer ID', kind: 'number', use: 'id' },
      { name: 'Amount', kind: 'number', use: 'amount' },
      { name: 'Status', kind: 'text', use: '' },
      { name: 'Day', kind: 'date', use: '' },
      { name: 'Rate', kind: 'number', use: 'rate' },
    ]);
  });
  test('the work that is given is not changed', () => {
    const item = Object.freeze(newPivot());
    withRows(item, SALES);
    expect(item).toEqual(newPivot());
  });
});
