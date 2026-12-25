import { describe, expect, test } from 'vitest';
import { createItem } from '../../lib/sheet/work.js';
import { counts, nextStep, sheet } from './logic.js';
import { chart } from './testChart.js';

const REASON = 'The board has asked for this for ten years';
const statusOf = (parts) => sheet.status(chart(parts));

test('the sheet has the names and limits of the spec', () => {
  expect(sheet).toMatchObject({
    key: 'charts',
    item: 'chart',
    items: 'charts',
    untitled: 'Untitled chart',
    column: 'chart',
    ready: 'Ready',
    fields: {
      say: { name: 'what people should see', limit: 200 },
      show: {
        name: 'kind of message',
        choices: {
          compare: 'Compare things',
          time: 'Change over time',
          parts: 'Parts of a whole',
          spread: 'How values are spread',
          relate: 'How two numbers relate',
          target: 'A number against a target',
        },
      },
      own: { name: 'chart you want to use' },
      zero: {
        name: 'axis starts at zero',
        choices: { yes: 'Yes', no: 'No' },
        start: 'yes',
      },
      scales: {
        name: 'two scales',
        choices: { no: 'No', yes: 'Yes' },
        start: 'no',
      },
      color: {
        name: 'color alone',
        choices: { no: 'No', yes: 'Yes' },
        start: 'no',
      },
      keep: { name: 'keep it because', limit: 200 },
    },
    tables: {
      columns: {
        item: 'column',
        items: 'columns',
        limit: 12,
        parts: {
          name: { name: 'column', limit: 80 },
          kind: {
            name: 'kind',
            choices: { group: 'Group', date: 'Date', number: 'Number' },
          },
          many: { name: 'how many different', limit: 10 },
        },
      },
    },
  });
  expect(Object.keys(sheet.tables)).toEqual(['columns']);
});

test('R12: the charts you can choose', () => {
  expect(Object.values(sheet.fields.own.choices)).toEqual([
    'Bars',
    'Columns',
    'Grouped bars',
    'Small bar charts',
    'Stacked bars',
    'Lines',
    'Small line charts',
    'Slope chart',
    'Area',
    'Pie or donut',
    'Scatter plot',
    'Histogram',
    'Box plots',
    'Table',
    'Gauge',
    '3D chart',
    'Radar chart',
    'Bubbles',
  ]);
});

test('R11: a new chart has the answers that do not warn', () => {
  expect(createItem(sheet, 'a', '')).toMatchObject({
    say: '',
    show: '',
    own: '',
    zero: 'yes',
    scales: 'no',
    color: 'no',
    keep: '',
    columns: [],
  });
});

const REGION = { name: 'Region', kind: 'group', many: '6' };
const GROUP =
  'To compare things, you need a group, such as a region. Which column has it?';
const DATE = 'To show change over time, you need a date. Which column has it?';
const PARTS =
  'To show parts, you need a group, such as a department. Which column has it?';
const NUMBER = 'Every chart needs a number. Which column has it?';
const OTHER =
  'To show how two numbers relate, you need two numbers. What is the other one?';

describe('R1 and R3: the status and the callout', () => {
  const goToColumn = (part) => ({
    action: 'Go to column 2',
    goTo: { row: 'c2', part },
  });

  test.each([
    [
      'AC-11: nothing to show',
      { say: '  \n ' },
      'Say what to show',
      'What should people see at a glance?',
      { action: 'Go to what people should see', goTo: { part: 'say' } },
    ],
    [
      'AC-11: no kind of message',
      { show: '' },
      'Choose the message',
      'Are you comparing things, showing change over time, or something else?',
      { action: 'Go to the message', goTo: { part: 'show' } },
    ],
    [
      'no columns',
      { columns: [] },
      'Add a column',
      'What is in your data? Start with the number you want to show.',
      { action: 'Add a column', goTo: 'columns' },
    ],
    [
      'a column without a name',
      { columns: ['number', { ...REGION, name: '  ' }] },
      'Finish the columns',
      'Column 2 has no name. What is in it?',
      goToColumn('name'),
    ],
    [
      'a column without a kind',
      { columns: ['number', { ...REGION, kind: '' }] },
      'Finish the columns',
      'What kind of data is "Region"?',
      goToColumn('kind'),
    ],
    [
      'an empty column',
      { columns: ['number', {}] },
      'Finish the columns',
      'Column 2 has no name. What is in it?',
      goToColumn('name'),
    ],
    [
      'AC-12: a group without a number',
      { columns: ['number', { ...REGION, many: ' ' }] },
      'Say how many',
      'How many different values does "Region" have?',
      goToColumn('many'),
    ],
    [
      'a group with something else',
      { columns: ['number', { ...REGION, many: 'many' }] },
      'Say how many',
      '"many" isn\'t a whole number from 1 to 1,000,000. How many different values does "Region" have?',
      goToColumn('many'),
    ],
    [
      'AC-21: a cut axis',
      { zero: 'no' },
      'Fix the warning',
      "The axis doesn't start at zero, so a small difference looks big. Can it start at zero?",
      { action: 'Go to the axis', goTo: { part: 'zero' } },
    ],
  ])('%s', (_, parts, status, message, rest) => {
    expect(statusOf(parts)).toBe(status);
    expect(nextStep(chart(parts))).toEqual({ message, ...rest });
  });

  test('a complete chart is ready, without a callout', () => {
    expect(statusOf()).toBe('Ready');
    expect(nextStep(chart())).toBeNull();
  });

  // The words for these are not in the spec.
  const TWO_SCALES =
    'With two scales, you can make any two lines cross. Can you use two charts instead?';
  test.each([
    [
      'slices',
      { show: 'parts', columns: ['group 6', 'number'], own: 'Pie or donut' },
      'own',
      'Go to your chart',
      "A pie with 6 slices can't be read. Five is the limit. Can you put the small ones together, or use bars?",
    ],
    [
      'lines',
      { show: 'time', columns: ['date 12', 'group 5', 'number'], own: 'Lines' },
      'own',
      'Go to your chart',
      '5 lines in one chart get tangled. Four is the limit. Can you give each one its own small chart?',
    ],
    ['two scales', { scales: 'yes' }, 'scales', 'Go to the scales', TWO_SCALES],
    [
      'color alone',
      { color: 'yes' },
      'color',
      'Go to the colors',
      "Some people can't tell the colors apart. Can you write the names next to the lines or bars?",
    ],
    [
      'a chart that does not fit',
      { own: 'Gauge' },
      'own',
      'Go to your chart',
      '"Gauge" isn\'t the best fit here. To compare things, use bars. Do you want to use that instead?',
    ],
    [
      'a chart that does not fit, before its slices',
      { show: 'time', columns: ['date 12', 'number'], own: 'Pie or donut' },
      'own',
      'Go to your chart',
      '"Pie or donut" isn\'t the best fit here. To show change over time, use lines. Do you want to use that instead?',
    ],
    [
      'the first of two',
      { scales: 'yes', color: 'yes' },
      'scales',
      'Go to the scales',
      TWO_SCALES,
    ],
  ])(
    'the callout for a warning goes to it: %s',
    (_, parts, part, action, message) => {
      expect(statusOf(parts)).toBe('Fix the warning');
      expect(nextStep(chart(parts))).toEqual({
        message,
        action,
        goTo: { part },
      });
    },
  );

  test.each([
    ['say and show', { say: '', show: '' }, 'Say what to show'],
    ['show and columns', { show: '', columns: [] }, 'Choose the message'],
    [
      'a column without a kind, and one without a number',
      { columns: ['group', { name: 'Sales' }] },
      'Finish the columns',
    ],
    [
      'no number of groups, and no number to show',
      { columns: ['group'] },
      'Say how many',
    ],
    [
      'no number to show, and a warning',
      { columns: ['group 6'], zero: 'no' },
      "The data doesn't fit",
    ],
  ])('the first rule that fits wins: %s', (_, parts, status) => {
    expect(statusOf(parts)).toBe(status);
  });

  test('spaces around what was typed are not in the callout', () => {
    const ask = (column) =>
      nextStep(chart({ columns: [column, 'number'] })).message;
    expect(ask({ ...REGION, name: ' Region ', kind: '' })).toBe(
      'What kind of data is "Region"?',
    );
    expect(ask({ ...REGION, name: ' Region ', many: ' 1,00 ' })).toBe(
      '"1,00" isn\'t a whole number from 1 to 1,000,000. How many different values does "Region" have?',
    );
  });

  test('the first column with the problem counts', () => {
    expect(
      nextStep(
        chart({ columns: [{ ...REGION, kind: '' }, { kind: 'number' }] }),
      ).message,
    ).toBe('What kind of data is "Region"?');
  });
});

describe('R9: one is not enough', () => {
  const ask = (parts) => {
    const own = chart(parts);
    const { message, action, goTo } = nextStep(own);
    return [statusOf(parts), message, action, goTo];
  };
  test.each([
    [
      'compare',
      ['number', 'group 1'],
      'To compare things, you need at least two. How many different values does "Region" have?',
      2,
    ],
    [
      'time',
      ['group 6', 'date 1', 'number'],
      'To show change over time, you need at least two dates. How many different values does "Month" have?',
      2,
    ],
    [
      'parts',
      ['date 1', 'group 1', 'number'],
      'To show parts of a whole, you need at least two parts. How many different values does "Region" have?',
      2,
    ],
  ])('for "%s" with %j', (show, columns, message, number) => {
    expect(ask({ show, columns })).toEqual([
      "The data doesn't fit",
      message,
      `Go to column ${number}`,
      { row: `c${number}`, part: 'many' },
    ]);
  });

  test.each([
    ['compare', ['group 1', 'date 2', 'number']],
    ['time', ['date 1', 'date 2', 'number']],
    ['parts', ['group 1', 'date 2', 'number']],
    ['spread', ['group 1', 'number']],
    ['target', ['group 1', 'date 1', 'number']],
    ['relate', ['group 1', 'number', 'number']],
  ])('"%s" is fine with %j', (show, columns) => {
    expect(statusOf({ show, columns })).toBe('Ready');
  });
});

describe('R8: how many different', () => {
  test.each(['2', '6', '1,200', '1000000', '1,000,000', ' 12 '])(
    '%j is a number',
    (many) => {
      expect(statusOf({ columns: [{ ...REGION, many }, 'number'] })).toBe(
        'Ready',
      );
    },
  );

  test.each([
    '0',
    '-1',
    '1.5',
    '1,20',
    '1000001',
    '1,000,001',
    '=6',
    '6 or 7',
    '\u{1F680}',
  ])('%j is not', (many) => {
    expect(statusOf({ columns: [{ ...REGION, many }, 'number'] })).toBe(
      'Say how many',
    );
  });

  test('AC-12: a date needs it too, and a number does not', () => {
    const time = { show: 'time' };
    expect(statusOf({ ...time, columns: ['date', 'number'] })).toBe(
      'Say how many',
    );
    expect(statusOf({ ...time, columns: ['date 12', 'number'] })).toBe('Ready');
    expect(statusOf({ ...time, columns: ['date 12', 'number many'] })).toBe(
      'Ready',
    );
  });
});

describe('R9: what each message needs', () => {
  test.each([
    ['compare', ['number'], GROUP, 'group'],
    ['compare', ['group 6'], NUMBER, 'number'],
    ['AC-13: time', ['number', 'group 6'], DATE, 'date'],
    ['time', ['date 12'], NUMBER, 'number'],
    // The number comes first.
    ['time', ['group 6'], NUMBER, 'number'],
    ['parts', ['number'], PARTS, 'group'],
    ['parts', ['group 6'], NUMBER, 'number'],
    ['spread', ['group 6'], NUMBER, 'number'],
    ['relate', ['group 6'], NUMBER, 'number'],
    ['relate', ['group 6', 'number'], OTHER, 'number'],
    ['target', ['date 12'], NUMBER, 'number'],
  ])('%s with only %j', (name, columns, message, kind) => {
    const own = chart({ show: name.split(' ').at(-1), columns });
    expect(sheet.status(own)).toBe("The data doesn't fit");
    expect(nextStep(own)).toEqual({
      message,
      action: 'Add a column',
      goTo: { add: 'columns', parts: { kind } },
    });
  });

  test.each([
    ['compare', ['group 6', 'number']],
    ['compare', ['date 6', 'number']],
    ['time', ['date 12', 'number']],
    ['parts', ['group 6', 'number']],
    ['parts', ['date 6', 'number']],
    ['spread', ['number']],
    ['relate', ['number', 'number']],
    ['target', ['number']],
  ])('%s with %j is enough', (show, columns) => {
    expect(statusOf({ show, columns })).toBe('Ready');
  });
});

describe('R14: a reason to keep it', () => {
  test.each([
    ['a cut axis', { zero: 'no' }],
    ['more than one', { scales: 'yes', color: 'yes', own: '3D chart' }],
  ])('AC-25: closes all warnings: %s', (_, parts) => {
    expect(statusOf({ ...parts, keep: '   ' })).toBe('Fix the warning');
    expect(statusOf({ ...parts, keep: REASON })).toBe('Ready');
    expect(nextStep(chart({ ...parts, keep: REASON }))).toBeNull();
  });

  test.each([
    ['say', { say: '' }, 'Say what to show'],
    ['show', { show: '' }, 'Choose the message'],
    ['columns', { columns: [] }, 'Add a column'],
    ['a kind', { columns: [{ name: 'Region' }] }, 'Finish the columns'],
    ['how many', { columns: ['group', 'number'] }, 'Say how many'],
    ['a number', { columns: ['group 6'] }, "The data doesn't fit"],
  ])('it does not stand in for %s', (_, parts, status) => {
    expect(statusOf({ ...parts, keep: REASON })).toBe(status);
  });

  test('without a warning it changes nothing', () => {
    expect(statusOf({ keep: REASON })).toBe('Ready');
  });
});

describe('R4: the counts', () => {
  test.each([
    ['a new chart', { columns: [] }, ['0 columns', '0 warnings', '0 kept']],
    [
      'one of each',
      { show: 'spread', columns: ['number'], color: 'yes' },
      ['1 column', '1 warning', '0 kept'],
    ],
    [
      'two warnings',
      { scales: 'yes', color: 'yes' },
      ['2 columns', '2 warnings', '0 kept'],
    ],
    [
      'AC-25: two that are kept',
      { scales: 'yes', color: 'yes', keep: REASON },
      ['2 columns', '0 warnings', '2 kept'],
    ],
    [
      'a reason without a warning',
      { keep: REASON },
      ['2 columns', '0 warnings', '0 kept'],
    ],
  ])('%s', (_, parts, expected) => {
    expect(
      counts(chart(parts)).map((one) => `${one.count} ${one.words}`),
    ).toEqual(expected);
  });
});
