import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { createItem, newRow } from '../../lib/sheet/work.js';
import { behindPlain, behindText } from './behind.js';
import { layOut, toShapes } from './diagram.js';
import { flowOf, loopAt, neededByAll } from './flow.js';
import { counts, nextStep, sheet, STATUS } from './logic.js';

// The example under "Exports" in the spec, without what is done by hand.
const CASH = {
  name: 'Cash register',
  kind: 'source',
  who: 'Store managers',
  way: 'auto',
};
const STORES = {
  name: 'Store list',
  kind: 'source',
  does: 'Says which region a store is in',
  who: 'Sales team',
  way: 'auto',
};
const SALES = {
  name: 'Sales by store',
  kind: 'step',
  from: 'Cash register, Store list',
  does: "Adds up each day's sales",
  who: 'Data team',
  way: 'auto',
};
const REPORT = {
  name: 'Monthly sales report',
  kind: 'report',
  from: 'Sales by store',
  does: 'One page for each region',
  who: 'Finance',
  way: 'auto',
};
const REASON = 'Two people check it';

// A complete step, or a report.
const step = (name, from) => ({ ...SALES, name, from, does: '' });
const report = (name, from) => ({ ...step(name, from), kind: 'report' });
const names = (number) =>
  Array.from({ length: number }, (_, index) => `s${index + 1}`);

// The ids of the steps are a1, a2.
const mapOf = (rows) => ({
  ...createItem(sheet, 'mine', '2027-05-20T09:00:00.000Z'),
  title: 'Monthly numbers',
  steps: rows.map((row, index) => newRow(sheet, 'steps', `a${index + 1}`, row)),
});
const statusOf = (rows) => sheet.status(mapOf(rows));
// The example, with other parts for its third step.
const withSales = (parts) => [CASH, STORES, { ...SALES, ...parts }, REPORT];

test('the sheet has the names and limits of the spec', () => {
  expect(sheet).toMatchObject({
    key: 'maps',
    item: 'map',
    items: 'maps',
    untitled: 'Untitled map',
    column: 'map',
    ready: 'Ready',
    tables: {
      steps: {
        item: 'step',
        items: 'steps',
        limit: 60,
        parts: {
          name: { name: 'name', limit: 80 },
          kind: {
            name: 'what it is',
            choices: { source: 'Source', step: 'In between', report: 'Report' },
          },
          from: { name: 'gets its numbers from', limit: 300 },
          does: { name: 'what happens here', limit: 200 },
          who: { name: 'who owns it', limit: 80 },
          way: {
            name: "how it's updated",
            choices: { auto: 'By itself', hand: 'By hand' },
          },
          keep: { name: 'keep it because', limit: 200 },
        },
      },
    },
  });
  expect(Object.keys(sheet.tables)).toEqual(['steps']);
  expect(newRow(sheet, 'steps', 'a1')).toMatchObject({ kind: '', way: '' });
});

test('R1: these are all the statuses', () => {
  expect(Object.values(STATUS).sort()).toEqual(
    [
      'Add a step',
      'Name every step',
      'Rename a duplicate step',
      'Make it smaller',
      'Say what each step is',
      'Add a report',
      'Say where the numbers come from',
      'Add the missing step',
      'Find the source',
      'Break the loop',
      'Say who owns it',
      "Say how it's updated",
      'Check what is done by hand',
      'Plan for the step every report needs',
      'Ready',
    ].sort(),
  );
});

describe('R1 and R3: the status and the callout', () => {
  test('a map without steps asks for one', () => {
    expect(statusOf([])).toBe('Add a step');
    expect(nextStep(mapOf([]))).toEqual({
      message:
        'Which report do you want to trace? Add it first, then add what it gets its numbers from.',
      action: 'Add a step',
      goTo: 'steps',
    });
  });

  test.each([
    [
      'AC-11',
      { name: '' },
      'Name every step',
      'Step 3 has no name. What do people call it?',
      'name',
    ],
    [
      'AC-11',
      { name: '   ' },
      'Name every step',
      'Step 3 has no name. What do people call it?',
      'name',
    ],
    [
      'AC-11',
      { name: 'Store list' },
      'Rename a duplicate step',
      'Step 3 has the same name as step 2, "Store list". Rename one of them, or delete it.',
      'name',
    ],
    [
      'AC-12',
      { kind: '' },
      'Say what each step is',
      'Is "Sales by store" where the numbers start, a report, or something in between?',
      'kind',
    ],
    [
      'AC-13',
      { from: '  ' },
      'Say where the numbers come from',
      'What does "Sales by store" get its numbers from? If nobody knows, write "Unknown".',
      'from',
    ],
    [
      'AC-16',
      { from: 'Unknown' },
      'Find the source',
      'Nobody can say where some of the numbers in "Sales by store" come from. Who built it, or who would notice if it stopped? If you can\'t find out, say why that\'s OK under "Keep it because".',
      'from',
    ],
    [
      'AC-17',
      { from: 'Cash register, sales by store' },
      'Break the loop',
      '"Sales by store" gets its numbers from itself. Take its own name out.',
      'from',
    ],
    [
      'AC-18',
      { who: ' ' },
      'Say who owns it',
      'Who do you call when "Sales by store" is wrong?',
      'who',
    ],
    [
      'AC-19',
      { way: '' },
      "Say how it's updated",
      'Does "Sales by store" update by itself, or does someone do it by hand?',
      'way',
    ],
    [
      'AC-19',
      { way: 'hand' },
      'Check what is done by hand',
      'Someone updates "Sales by store" by hand. Who does it when they\'re on vacation, and who would notice a typo? Write the answer under "Keep it because", or find a way to automate it.',
      'keep',
    ],
  ])('%s: with %j it is "%s"', (_, parts, status, message, part) => {
    const map = mapOf(withSales(parts));
    expect(sheet.status(map)).toBe(status);
    expect(nextStep(map)).toEqual({
      message,
      action: 'Go to step 3',
      goTo: { row: 'a3', part },
    });
  });

  test('AC-12: with only sources, the button adds a report', () => {
    const map = mapOf([CASH, STORES]);
    expect(sheet.status(map)).toBe('Add a report');
    expect(nextStep(map)).toEqual({
      message:
        'Which report do these numbers end up in? If it\'s already in the table, choose "Report" under "What it is".',
      action: 'Add a report',
      goTo: { add: 'steps', parts: { kind: 'report' } },
    });
  });

  test('AC-14: the button adds the step that is missing', () => {
    const map = mapOf(withSales({ from: 'Cash register, Old list' }));
    expect(sheet.status(map)).toBe('Add the missing step');
    expect(nextStep(map)).toEqual({
      message:
        '"Sales by store" gets its numbers from "Old list", but that isn\'t in the table. Add it, or say why it\'s fine under "Keep it because".',
      action: 'Add "Old list"',
      goTo: { add: 'steps', parts: { name: 'Old list' } },
    });
  });

  test('R8: a missing name of 80 characters is added, and one of 81 is not', () => {
    const goTo = (length) =>
      nextStep(mapOf(withSales({ from: 'x'.repeat(length) })));
    expect(goTo(80).goTo).toEqual({
      add: 'steps',
      parts: { name: 'x'.repeat(80) },
    });
    expect(goTo(81)).toMatchObject({
      action: 'Go to step 3',
      goTo: { row: 'a3', part: 'from' },
    });
  });

  test('AC-17: a loop of two names both', () => {
    const map = mapOf([
      CASH,
      step('Sales by store', 'Store list'),
      step('Store list', 'Sales by store'),
      REPORT,
    ]);
    expect(sheet.status(map)).toBe('Break the loop');
    expect(nextStep(map)).toEqual({
      message:
        '"Sales by store" and "Store list" get their numbers from each other. Which one comes first? Take the other one out of its "Gets its numbers from", or say why the loop is fine under "Keep it because".',
      action: 'Go to step 2',
      goTo: { row: 'a2', part: 'from' },
    });
  });

  test('AC-20: the first step that every report needs is asked about', () => {
    const map = mapOf([
      STORES,
      { ...CASH, name: 'Data warehouse' },
      report('A', 'Data warehouse, Store list'),
      report('B', 'Data warehouse'),
      report('C', 'data  WAREHOUSE'),
    ]);
    expect(sheet.status(map)).toBe('Plan for the step every report needs');
    expect(nextStep(map)).toEqual({
      message:
        'All 3 reports depend on "Data warehouse". What happens when it\'s down for a day? Write your plan under "Keep it because".',
      action: 'Go to step 2',
      goTo: { row: 'a2', part: 'keep' },
    });
  });

  test('AC-25: 30 boxes are fine, and more are too many', () => {
    const sources = (number) =>
      names(number).map((name) => ({ ...CASH, name }));
    expect(statusOf([...sources(29), report('R', 's1')])).toBe('Ready');
    const map = mapOf([...sources(33), report('R', 's1')]);
    expect(sheet.status(map)).toBe('Make it smaller');
    expect(nextStep(map)).toEqual({
      message:
        'This map has 34 boxes. More than 30 is hard to read in one picture. Split it into smaller maps, such as one for each report.',
      action: 'Go to step 31',
      goTo: { row: 'a31', part: 'name' },
    });
  });

  test.each(['Old list', 'Unknown'])(
    'R11: a box for "%s" counts too',
    (from) => {
      const sources = names(29).map((name) => ({ ...CASH, name }));
      const map = mapOf([...sources, report('R', `s1, ${from}`)]);
      expect(sheet.status(map)).toBe('Make it smaller');
      expect(nextStep(map).message).toMatch(/^This map has 31 boxes\. /);
    },
  );

  test('the first status that fits wins, wherever it is in the table', () => {
    // Each time the last one is taken out, until three are left.
    expect(
      EVERYTHING.slice(2).map((_, taken) =>
        statusOf(EVERYTHING.slice(0, EVERYTHING.length - taken)),
      ),
    ).toEqual([
      'Name every step',
      'Rename a duplicate step',
      'Say what each step is',
      'Say where the numbers come from',
      'Add the missing step',
      'Find the source',
      'Break the loop',
      'Say who owns it',
      "Say how it's updated",
      'Check what is done by hand',
      'Plan for the step every report needs',
    ]);
  });

  test.each([
    ['a duplicate', [...names(31), 's1'], 'Rename a duplicate step'],
    ['nothing chosen', names(31), 'Make it smaller'],
  ])('too many boxes, with %s', (_, all, status) => {
    expect(statusOf(all.map((name) => ({ name })))).toBe(status);
  });

  test('a report is asked for before where the numbers come from', () => {
    expect(statusOf([{ ...SALES, from: '' }])).toBe('Add a report');
  });

  test('within a status, the first step with the problem counts', () => {
    const map = mapOf([
      CASH,
      { ...STORES, who: '' },
      { ...SALES, who: '' },
      REPORT,
    ]);
    expect(nextStep(map).goTo).toEqual({ row: 'a2', part: 'who' });
  });

  test('R7: a name is cut at 60 characters in a callout', () => {
    const messageOf = (length) =>
      nextStep(mapOf([{ ...CASH, name: 'x'.repeat(length), kind: '' }]))
        .message;
    const rest = 'where the numbers start, a report, or something in between?';
    expect(messageOf(60)).toBe(`Is "${'x'.repeat(60)}" ${rest}`);
    expect(messageOf(61)).toBe(`Is "${'x'.repeat(60)}..." ${rest}`);
  });

  test('AC-13, AC-30: a complete map is ready, and a source is asked nothing', () => {
    const map = mapOf(withSales({}));
    expect(sheet.status(map)).toBe('Ready');
    expect(nextStep(map)).toBeNull();
  });
});

// From the last problem to the first, with one more at each step. The first three
// have only that both reports need step 1.
const EVERYTHING = [
  CASH,
  report('A', 'Cash register'),
  report('B', 'Cash register'),
  { ...STORES, name: 'By hand', way: 'hand' },
  { ...STORES, name: 'No way', way: '' },
  { ...STORES, name: 'No owner', who: '' },
  step('Loop', 'Loop'),
  step('Lost', 'Unknown'),
  step('Costs', 'Gone'),
  step('Nothing', ''),
  { ...STORES, name: 'No kind', kind: '' },
  { ...STORES, name: 'cash  REGISTER' },
  { name: ' ' },
];

describe('AC-21: a reason to keep it', () => {
  test.each([
    ['a missing name', { from: 'Old list' }],
    ['a source nobody can name', { from: '?' }],
    ['its own name', { from: 'Sales by store' }],
    ['no owner', { who: 'nobody' }],
    ['by hand', { way: 'hand' }],
    [
      'everything at once',
      { from: 'Old list, Unknown, Sales by store', who: '', way: 'hand' },
    ],
  ])('closes %s', (_, parts) => {
    expect(statusOf(withSales({ ...parts, keep: ' ' }))).not.toBe('Ready');
    expect(statusOf(withSales({ ...parts, keep: REASON }))).toBe('Ready');
  });

  test.each([
    [{ name: '' }, 'Name every step'],
    [{ name: 'Store list' }, 'Rename a duplicate step'],
    [{ kind: '' }, 'Say what each step is'],
    [{ from: '' }, 'Say where the numbers come from'],
    [{ way: '' }, "Say how it's updated"],
  ])('does not stand in for %j', (parts, status) => {
    expect(statusOf(withSales({ ...parts, keep: REASON }))).toBe(status);
  });

  test('is for its own step only', () => {
    const map = mapOf([
      { ...CASH, way: 'hand', keep: REASON },
      { ...STORES, way: 'hand' },
      SALES,
      REPORT,
    ]);
    expect(nextStep(map).goTo).toEqual({ row: 'a2', part: 'keep' });
  });

  test.each([0, 1, 2])('at step %i of a loop closes it', (index) => {
    const loop = [step('A', 'B'), step('B', 'C'), step('C', 'A')];
    expect(statusOf([...loop, report('R', 'A')])).toBe('Break the loop');
    loop[index].keep = REASON;
    expect(statusOf([...loop, report('R', 'A')])).toBe('Ready');
  });

  test('at one loop leaves another loop of the same step open', () => {
    const map = mapOf([
      step('A', 'B, C'),
      { ...step('B', 'A'), keep: REASON },
      step('C', 'A'),
      report('R', 'A'),
    ]);
    expect(nextStep(map)).toMatchObject({
      message:
        '"A" and "C" get their numbers from each other. Which one comes first? Take the other one out of its "Gets its numbers from", or say why the loop is fine under "Keep it because".',
      goTo: { row: 'a1', part: 'from' },
    });
  });

  test('a reason for an update by hand says nothing about the others', () => {
    const rows = [
      { ...STORES, way: 'hand', keep: REASON },
      step('Data warehouse', 'Store list'),
      report('A', 'Data warehouse'),
      report('B', 'Data warehouse'),
    ];
    expect(nextStep(mapOf(rows)).goTo).toEqual({ row: 'a2', part: 'keep' });
    rows[1].keep = REASON;
    expect(statusOf(rows)).toBe('Ready');
    // When it is the only one, there is one place for both reasons.
    const only = [
      { ...STORES, way: 'hand', keep: REASON },
      report('A', 'Store list'),
      report('B', 'Store list'),
    ];
    expect(statusOf(only)).toBe('Ready');
  });

  test('a loop of three names the first two', () => {
    const map = mapOf([
      step('A', 'B'),
      step('B', 'C'),
      step('C', 'A'),
      report('R', 'A'),
    ]);
    expect(nextStep(map).message).toMatch(
      /^"A" gets its numbers from itself, through "B" and others\. Which one/,
    );
  });

  test.each([0, 1])('AC-22: at one that all need closes both: %i', (index) => {
    const both = [CASH, step('Sales', 'Cash register')];
    const reports = [report('A', 'Sales'), report('B', 'Sales')];
    expect(statusOf([...both, ...reports])).toBe(
      'Plan for the step every report needs',
    );
    const kept = both.map((row, at) =>
      at === index ? { ...row, keep: REASON } : row,
    );
    expect(statusOf([...kept, ...reports])).toBe('Ready');
  });
});

describe('R4: the counts', () => {
  test.each([
    ['zero is still shown', [], [0, 0, 0]],
    ['AC-30: nothing to change', withSales({}), [4, 1, 0]],
    ['one is written as one', [CASH], [1, 0, 0]],
    ['a report that is asked for is no step', [CASH, STORES], [2, 0, 0]],
    [
      'two that every report needs are one weak spot',
      [
        CASH,
        step('Sales', 'Cash register'),
        report('A', 'Sales'),
        report('B', 'Sales'),
      ],
      [4, 2, 1],
    ],
    [
      'each step counts once',
      withSales({ from: 'Old list, Unknown', who: '', way: 'hand' }),
      [4, 1, 1],
    ],
    // All but the first three. The loop is open, so nothing is said of step 1.
    ['every problem', EVERYTHING, [13, 2, 10]],
    [
      'too many boxes is not about a step',
      names(31).map((name) => ({ ...CASH, name })),
      [31, 0, 0],
    ],
  ])('%s', (_, rows, [steps, reports, change]) => {
    expect(
      counts(mapOf(rows)).map(({ count, words }) => ({ count, words })),
    ).toEqual([
      { count: steps, words: steps === 1 ? 'step' : 'steps' },
      { count: reports, words: reports === 1 ? 'report' : 'reports' },
      { count: change, words: 'to change' },
    ]);
  });
});

describe('R8: names and links', () => {
  // The links as '0>2', with the number that the rows have in the list.
  const flow = (rows) => {
    const { links, missing, unknown } = flowOf(mapOf(rows));
    return {
      links: links.map(({ from, to }) => `${from}>${to}`).sort(),
      missing,
      unknown,
    };
  };

  test('AC-23: the example has three links', () => {
    expect(flow(withSales({}))).toEqual({
      links: ['0>2', '1>2', '2>3'],
      missing: [],
      unknown: [],
    });
  });

  test.each([
    ['AC-15: a comma', 'Cash register, store list', ['0>2', '1>2']],
    ['a semicolon', 'Cash register;Store list', ['0>2', '1>2']],
    ['letter case and spaces', '  CASH   register ', ['0>2']],
    ['twice', 'Cash register, cash register', ['0>2']],
    ['empty parts', ', Cash register,, ;', ['0>2']],
    ['nothing', '', []],
    ['only spaces', '   ', []],
  ])('%s: "%s"', (_, from, links) => {
    expect(flow([CASH, STORES, { ...SALES, from }])).toEqual({
      links,
      missing: [],
      unknown: [],
    });
  });

  test('AC-15: a name with commas is one link', () => {
    const fees = { ...CASH, name: 'Sales, returns and fees' };
    expect(flow([fees, report('A', 'sales, returns  and fees')])).toEqual({
      links: ['0>1'],
      missing: [],
      unknown: [],
    });
    expect(
      flow([fees, STORES, report('A', 'Store list, Sales, returns and fees')]),
    ).toEqual({
      links: ['0>2', '1>2'],
      missing: [],
      unknown: [],
    });
    // The longest name wins, and what is left is a name too.
    const sales = { ...CASH, name: 'Sales' };
    expect(
      flow([fees, sales, report('A', 'Sales, returns and fees, Sales, Old')]),
    ).toEqual({
      links: ['0>2', '1>2'],
      missing: [{ step: 2, name: 'Old' }],
      unknown: [],
    });
  });

  test('a source can get numbers from something too', () => {
    expect(flow([CASH, { ...STORES, from: 'Cash register' }]).links).toEqual([
      '0>1',
    ]);
  });

  test('AC-14: a missing name counts once at each step', () => {
    expect(
      flow([
        step('A', 'Old list, A, old  LIST'),
        step('B', '=Prices; Caf\u00e9 \u{1F680}, Old list'),
        step('Cafe \u{1F680}', 'A'),
      ]),
    ).toEqual({
      links: ['0>0', '0>2'],
      missing: [
        { step: 0, name: 'Old list' },
        { step: 1, name: '=Prices' },
        { step: 1, name: 'Caf\u00e9 \u{1F680}' },
        { step: 1, name: 'Old list' },
      ],
      unknown: [],
    });
  });

  test('AC-16: what nobody can name is not missing', () => {
    expect(
      flow([CASH, step('A', 'Cash register, not sure'), step('B', '?')]),
    ).toEqual({ links: ['0>1'], missing: [], unknown: [1, 2] });
  });

  test('a step that is called "Unknown" is a step', () => {
    expect(
      flow([step('Unknown', 'Unknown source'), step('A', 'unknown')]),
    ).toEqual({ links: ['0>1'], missing: [], unknown: [0] });
  });
});

describe('R9: a source or an owner nobody can name', () => {
  test.each([
    'unknown',
    'not known',
    'unknown source',
    'not sure',
    'no idea',
    "don't know",
    'nobody knows',
    'someone',
    'somewhere',
    'a file',
    'a spreadsheet',
    'an old file',
    'tbd',
    'n/a',
    '?',
    'Unknown.',
    'NOT SURE?',
    'A File',
  ])('AC-16: "%s" is no source', (text) => {
    expect(statusOf(withSales({ from: text }))).toBe('Find the source');
    expect(statusOf(withSales({ from: `Cash register, ${text}` }))).toBe(
      'Find the source',
    );
    const map = mapOf([{ ...CASH, name: text }, report('A', text)]);
    expect(sheet.status(map)).toBe('Find the source');
    expect(nextStep(map)).toMatchObject({
      action: 'Go to step 1',
      goTo: { row: 'a1', part: 'name' },
    });
  });

  test.each([
    'a file from sales',
    'unknown file',
    'someone else',
    'spreadsheet',
    'nobody',
  ])('"%s" is a name', (text) => {
    expect(statusOf(withSales({ from: text }))).toBe('Add the missing step');
    expect(statusOf([{ ...CASH, name: text }, report('A', text)])).toBe(
      'Ready',
    );
  });

  test('only the name of a source counts', () => {
    expect(
      statusOf([
        CASH,
        step('Unknown', 'Cash register'),
        report('A', 'Unknown'),
      ]),
    ).toBe('Ready');
  });

  test.each([
    'nobody',
    'no one',
    'none',
    'unknown',
    'not sure',
    'everyone',
    'tbd',
    'n/a',
    '?',
    '-',
    ' nobody ',
  ])('AC-18: "%s" is no owner', (who) => {
    expect(statusOf(withSales({ who }))).toBe('Say who owns it');
  });

  test.each(['everyone in sales', 'nobody but Finance', 'someone', 'Finance'])(
    'AC-18: "%s" is an owner',
    (who) => {
      expect(statusOf(withSales({ who }))).toBe('Ready');
    },
  );
});

describe('R10: a loop', () => {
  const loop = (rows, index) => loopAt(mapOf(rows), index);

  test('AC-17: two steps, from either side', () => {
    const rows = [step('A', 'B'), step('B', 'A')];
    expect(loop(rows, 0)).toEqual([0, 1]);
    expect(loop(rows, 1)).toEqual([1, 0]);
  });

  test('AC-17: a step with its own name', () => {
    expect(loop([CASH, step('A', 'Cash register, A')], 1)).toEqual([1]);
  });

  test('through three steps, starting with the one that is asked', () => {
    const rows = [step('A', 'B'), step('B', 'C'), step('C', 'A')];
    const found = loop(rows, 1);
    expect(found[0]).toBe(1);
    expect([...found].sort()).toEqual([0, 1, 2]);
  });

  test('the shortest way around counts', () => {
    const rows = [
      step('A', 'B, C'),
      step('B', 'D'),
      step('C', 'A'),
      step('D', 'A'),
    ];
    expect(loop(rows, 0)).toEqual([0, 2]);
  });

  test('a step before or after a loop is not in it', () => {
    const rows = [
      CASH,
      step('A', 'B, Cash register'),
      step('B', 'A'),
      report('R', 'A'),
    ];
    expect(loop(rows, 0)).toBeNull();
    expect(loop(rows, 3)).toBeNull();
  });

  test('two ways to the same step are no loop', () => {
    const rows = [
      CASH,
      step('A', 'Cash register'),
      step('B', 'Cash register'),
      report('R', 'A, B'),
    ];
    expect(rows.map((_, index) => loop(rows, index))).toEqual([
      null,
      null,
      null,
      null,
    ]);
  });
});

describe('R10: a step that every report depends on', () => {
  test.each([
    ['AC-20: one report', withSales({}), []],
    [
      'AC-20: two reports, directly and through a step',
      [
        CASH,
        step('A', 'Cash register'),
        report('R', 'A'),
        report('S', 'Cash register'),
      ],
      [0],
    ],
    [
      'AC-22: more than one',
      [report('R', 'A'), CASH, step('A', 'Cash register'), report('S', 'A')],
      [1, 2],
    ],
    [
      'nothing in common',
      [CASH, STORES, report('R', 'Cash register'), report('S', 'Store list')],
      [],
    ],
    [
      'two of the three',
      [
        CASH,
        STORES,
        report('R', 'Cash register'),
        report('S', 'Cash register'),
        report('T', 'Store list'),
      ],
      [],
    ],
    [
      'a report that is behind every other one',
      [CASH, report('R', 'Cash register'), report('S', 'R'), report('T', 'R')],
      [0, 1],
    ],
    [
      'a report that is behind one of the two others',
      [
        CASH,
        report('R', 'Cash register'),
        report('S', 'R'),
        report('T', 'Cash register'),
      ],
      [0],
    ],
  ])('%s', (_, rows, needed) => {
    expect(neededByAll(mapOf(rows))).toEqual(needed);
  });
});

describe('R11: the diagram', () => {
  const measure = (text, isBold) => text.length * (isBold ? 8 : 7);
  const draw = (rows) => layOut(mapOf(rows), measure);
  const boxOf = ({ boxes }, name) => boxes.find((box) => box.name === name);
  const arrowsOf = ({ lines }) =>
    lines.map(({ from, to }) => `${from} > ${to}`).sort();
  const isBefore = (one, other) => one.x + one.width <= other.x;
  const touching = ({ boxes }) =>
    boxes.flatMap((a, index) =>
      boxes
        .slice(index + 1)
        .filter(
          (b) =>
            a.x < b.x + b.width &&
            b.x < a.x + a.width &&
            a.y < b.y + b.height &&
            b.y < a.y + a.height,
        )
        .map((b) => `${a.name} and ${b.name}`),
    );
  // Every arrow that doesn't go from a box to one on its right.
  const backward = (drawing) =>
    drawing.lines.filter(
      ({ from, to }) => !isBefore(boxOf(drawing, from), boxOf(drawing, to)),
    );

  test('AC-23: the example has four boxes and three arrows, from left to right', () => {
    const drawing = draw(withSales({}));
    expect(drawing.boxes.map(({ name }) => name).sort()).toEqual([
      'Cash register',
      'Monthly sales report',
      'Sales by store',
      'Store list',
    ]);
    expect(arrowsOf(drawing)).toEqual([
      'Cash register > Sales by store',
      'Sales by store > Monthly sales report',
      'Store list > Sales by store',
    ]);
    expect(backward(drawing)).toEqual([]);
    expect(touching(drawing)).toEqual([]);
  });

  test('AC-25: in a loop, no arrow starts where another one ends', () => {
    const drawing = draw([
      step('A', 'B'),
      step('B', 'A'),
      step('C', 'C'),
      report('R', 'A'),
    ]);
    const starts = drawing.lines.map(({ points }) => String(points[0]));
    const ends = drawing.lines.map(({ points }) => String(points.at(-1)));
    expect(starts.filter((point) => ends.includes(point))).toEqual([]);
  });

  test('every fill is a color of the site', () => {
    const tokens = readFileSync('src/styles/tokens.css', 'utf8');
    const { shapes } = {
      shapes: toShapes(draw([CASH, step('A', 'Old, Unknown'), REPORT])),
    };
    const fills = shapes.flatMap(({ shapes: all = [] }) =>
      all.flatMap(({ fill }) => fill ?? []),
    );
    expect(new Set(fills).size).toBe(3);
    for (const fill of fills) expect(tokens).toContain(`--${fill}:`);
  });

  test('AC-25: a report above a loop is still on its right', () => {
    const drawing = draw([
      report('R', 'A'),
      step('A', 'B'),
      step('B', 'A, Cash register'),
      CASH,
    ]);
    expect(isBefore(boxOf(drawing, 'A'), boxOf(drawing, 'R'))).toBe(true);
    expect(isBefore(boxOf(drawing, 'Cash register'), boxOf(drawing, 'A'))).toBe(
      false,
    );
    // Only one arrow of the loop goes back.
    expect(backward(drawing)).toHaveLength(1);
  });

  test('a box is to the right of the last thing it gets its numbers from', () => {
    const drawing = draw([
      report('R', 'Cash register, B'),
      step('B', 'A'),
      step('A', 'Cash register'),
      CASH,
    ]);
    expect(arrowsOf(drawing)).toHaveLength(4);
    expect(backward(drawing)).toEqual([]);
  });

  test('AC-24: a missing name has one box, for every step that needs it', () => {
    const drawing = draw([step('A', 'Old list'), report('R', 'old list, A')]);
    expect(drawing.boxes).toHaveLength(3);
    expect(drawing.lines).toHaveLength(3);
    expect(backward(drawing)).toEqual([]);
  });

  test('AC-24: what nobody can name has a box', () => {
    const drawing = draw([CASH, report('R', 'Cash register, Unknown')]);
    expect(drawing.boxes).toHaveLength(3);
    expect(drawing.lines.map(({ to }) => to)).toEqual(['R', 'R']);
    expect(backward(drawing)).toEqual([]);
  });

  test('AC-25: 30 boxes are drawn, and 31 are not', () => {
    const rows = (number) => names(number).map((name) => step(name, ''));
    expect(draw(rows(30)).boxes).toHaveLength(30);
    expect(draw(rows(31))).toBeNull();
    for (const from of ['Old list', 'Unknown']) {
      expect(draw([...rows(28), step('A', from)]).boxes).toHaveLength(30);
      expect(draw([...rows(29), step('A', from)])).toBeNull();
    }
  });

  test('a step without a name has no box and no arrow', () => {
    expect(draw([])).toBeNull();
    expect(draw([{ name: ' ', kind: 'source' }])).toBeNull();
    const drawing = draw([CASH, step(' ', 'Cash register')]);
    expect(drawing.boxes.map(({ name }) => name)).toEqual(['Cash register']);
    expect(drawing.lines).toEqual([]);
  });

  const ALL = names(30);
  test.each([
    ['30 without a link', ALL.map((name) => step(name, ''))],
    [
      '29 to one',
      ALL.map((name, i) => step(name, i ? '' : ALL.slice(1).join())),
    ],
    ['one to 29', ALL.map((name, i) => step(name, i ? 's1' : ''))],
    ['a chain of 30', ALL.map((name, i) => step(name, ALL[i + 1] ?? ''))],
    [
      'AC-25: a ring of 30',
      ALL.map((name, i) => step(name, ALL[(i + 1) % 30])),
    ],
    [
      'AC-25: 30 that each name themselves',
      ALL.map((name) => step(name, name)),
    ],
    [
      'long names',
      ALL.map((name) => ({
        ...step(`${name}${'x'.repeat(70)}`, ''),
        who: 'y'.repeat(80),
        way: 'hand',
      })),
    ],
  ])('no two boxes touch: %s', (_, rows) => {
    const drawing = draw(rows);
    expect(drawing.boxes).toHaveLength(30);
    expect(touching(drawing)).toEqual([]);
    for (const { x, y, width, height } of drawing.boxes) {
      expect(Math.min(x, y)).toBeGreaterThanOrEqual(0);
      expect(x + width).toBeLessThanOrEqual(drawing.width);
      expect(y + height).toBeLessThanOrEqual(drawing.height);
    }
  });
});

describe('R13: what is behind each report', () => {
  // The points of the list, without their marks.
  const pointsOf = (text) =>
    text
      .split('\n')
      .filter((line) => /^[-*] /.test(line))
      .map((line) => line.slice(2));
  const pointsFor = (rows) => pointsOf(behindText(mapOf(rows)));
  // A step with only a name and where its numbers come from.
  const bare = (name, from, kind = 'step') => ({ name, from, kind });

  test('AC-29: the example, with the nearest first', () => {
    const map = mapOf([CASH, { ...STORES, way: 'hand' }, SALES, REPORT]);
    const points = [
      'Monthly sales report. One page for each region. Gets its numbers from: Sales by store. Owner: Finance.',
      "Sales by store. Adds up each day's sales. Gets its numbers from: Cash register, Store list. Owner: Data team.",
      'Cash register. Owner: Store managers.',
      'Store list. Says which region a store is in. Owner: Sales team. Updated by hand.',
    ];
    const text = behindText(map);
    expect(pointsOf(text)).toEqual(points);
    expect(text).toMatch(/^#+ Monthly sales report$/m);
    const plain = behindPlain(map);
    expect(plain).not.toContain('#');
    expect(plain).toMatch(/^Monthly sales report$/m);
    let at = -1;
    for (const point of points) {
      expect(plain.indexOf(point)).toBeGreaterThan(at);
      at = plain.indexOf(point);
    }
  });

  test('AC-27: each report has its own list, and nothing that is not behind it', () => {
    const text = behindText(
      mapOf([
        bare('Prices', '', 'source'),
        bare('Costs', '', 'source'),
        bare('Margin', 'Costs', 'report'),
        bare('Sales', 'Prices', 'report'),
        bare('Rates', '', 'source'),
      ]),
    );
    expect(pointsOf(text)).toEqual([
      'Margin. Gets its numbers from: Costs.',
      'Costs.',
      'Sales. Gets its numbers from: Prices.',
      'Prices.',
    ]);
    expect(text.match(/^#+ (Margin|Sales)$/gm)).toHaveLength(2);
  });

  test('the shortest way to the report counts', () => {
    expect(
      pointsFor([
        bare('B', 'C'),
        bare('A', 'B'),
        bare('C', '', 'source'),
        bare('R', 'A, C', 'report'),
      ]),
    ).toEqual([
      'R. Gets its numbers from: A, C.',
      'A. Gets its numbers from: B.',
      'C.',
      'B. Gets its numbers from: C.',
    ]);
  });

  test('AC-25: each step in a loop is there once', () => {
    expect(
      pointsFor([bare('A', 'B'), bare('B', 'A'), bare('R', 'A', 'report')]),
    ).toEqual([
      'R. Gets its numbers from: A.',
      'A. Gets its numbers from: B.',
      'B. Gets its numbers from: A.',
    ]);
  });

  test('a report can be behind another one', () => {
    expect(
      pointsFor([bare('R', 'S', 'report'), bare('S', '', 'report')]),
    ).toEqual(['R. Gets its numbers from: S.', 'S.', 'S.']);
  });

  test('a name that is not in the table is a point too', () => {
    expect(pointsFor([bare('R', 'Cash register', 'report')])).toEqual([
      'R. Gets its numbers from: Cash register.',
      'Cash register. Not in the table.',
    ]);
  });

  test.each([
    ['nobody owns it', { who: 'nobody' }, 'R.'],
    [
      'an end that was typed',
      { does: 'Is it fine?', who: 'Sales!' },
      'R. Is it fine? Owner: Sales!',
    ],
    ['a dot that was typed', { does: 'Adds it up.' }, 'R. Adds it up.'],
    ['by itself, with a reason', { way: 'auto', keep: REASON }, 'R.'],
    ['only spaces', { does: '  ', who: ' ' }, 'R.'],
  ])('%s', (_, parts, point) => {
    expect(pointsFor([{ name: 'R', kind: 'report', ...parts }])).toEqual([
      point,
    ]);
  });

  test('there is none while no report has a name', () => {
    for (const rows of [
      [],
      [CASH, SALES],
      [CASH, { ...REPORT, name: ' ' }],
      [{ ...REPORT, kind: '' }],
    ]) {
      expect(behindText(mapOf(rows))).toBe('');
      expect(behindPlain(mapOf(rows))).toBe('');
    }
  });
});
