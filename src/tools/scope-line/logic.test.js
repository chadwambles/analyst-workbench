import { describe, expect, test } from 'vitest';
import { createItem, newRow } from '../../lib/sheet/work.js';
import { isNobody, isNoDay, otherSideOf } from './findings.js';
import { counts, nextStep, sheet, STATUS } from './logic.js';
import { pagePlain, pageText } from './page.js';

// Each is complete, as its side needs it.
const PAY = {
  thing: 'Pay by card',
  side: 'in',
  why: 'Most customers ask for it',
  who: 'Head of sales',
};
const REFUND = {
  thing: 'Refunds in the app',
  side: 'out',
  why: 'The stores do them',
  who: 'Head of sales',
  told: 'Store managers',
};
const SUNDAY = {
  thing: 'Delivery on Sundays',
  side: 'later',
  why: 'No drivers until fall',
  who: 'Head of delivery',
  told: 'Customer service',
};
const GIFT = {
  thing: 'Gift cards',
  side: 'open',
  why: "We don't know the cost",
  who: 'Head of sales',
  by: 'June 12',
};
const REASON = 'Two teams mean two things';

// The ids of the items are a1, a2.
const scopeOf = (rows, all = '') => ({
  ...createItem(sheet, 'mine', '2027-05-20T09:00:00.000Z'),
  title: 'Online ordering',
  all,
  items: rows.map((row, index) => newRow(sheet, 'items', `a${index + 1}`, row)),
});
const statusOf = (rows, all) => sheet.status(scopeOf(rows, all));

test('the sheet has the names and limits of the spec', () => {
  expect(sheet).toMatchObject({
    key: 'scopes',
    item: 'scope',
    items: 'scopes',
    untitled: 'Untitled scope',
    column: 'scope',
    ready: 'Ready',
    fields: { all: { name: 'why nothing is out', limit: 200 } },
    tables: {
      items: {
        item: 'item',
        items: 'items',
        limit: 100,
        parts: {
          thing: { name: 'what it is', limit: 200 },
          side: {
            name: 'in or out',
            choices: {
              in: 'In',
              out: 'Out',
              later: 'Out for now',
              open: 'Undecided',
            },
          },
          why: { name: 'why', limit: 200 },
          who: { name: 'who agreed', limit: 80 },
          told: { name: 'who was told', limit: 80 },
          by: { name: 'decide by', limit: 40 },
          keep: { name: 'keep it because', limit: 200 },
        },
      },
    },
  });
  expect(Object.keys(sheet.tables)).toEqual(['items']);
  expect(newRow(sheet, 'items', 'a1').side).toBe('');
});

test('R1: these are all the statuses', () => {
  expect(Object.values(STATUS).sort()).toEqual(
    [
      'Add an item',
      'Name every item',
      "Say if it's in or out",
      'Choose one side',
      "Say why it's out",
      'Say who agreed',
      'Say who decides',
      "Say when you'll decide",
      "Tell someone it's out",
      'Say what is out',
      'Ready',
    ].sort(),
  );
});

describe('R1 and R3: the status and the callout', () => {
  test('a scope without items asks for one, also with a reason', () => {
    expect(statusOf([], REASON)).toBe('Add an item');
    expect(nextStep(scopeOf([]))).toEqual({
      message:
        "What will this project do? Start with one thing that is in, and one that people might expect but won't get.",
      action: 'Add an item',
      goTo: 'items',
    });
  });

  test.each([
    [
      'AC-11',
      { ...REFUND, thing: '' },
      'Name every item',
      'Item 2 has no text. What is it about?',
      'thing',
    ],
    [
      'AC-11',
      { ...REFUND, thing: '   ' },
      'Name every item',
      'Item 2 has no text. What is it about?',
      'thing',
    ],
    [
      'AC-11',
      { ...REFUND, side: '' },
      "Say if it's in or out",
      'Is "Refunds in the app" in or out? If you don\'t know yet, choose "Undecided".',
      'side',
    ],
    [
      'AC-12',
      { ...REFUND, thing: 'the pay by card.' },
      'Choose one side',
      '"the pay by card." is out here, but in under item 1. Which one is right? Change the other. If both are right, say why under "Keep it because".',
      'side',
    ],
    [
      'AC-12',
      { ...SUNDAY, thing: 'Pay by card' },
      'Choose one side',
      '"Pay by card" is out for now here, but in under item 1. Which one is right? Change the other. If both are right, say why under "Keep it because".',
      'side',
    ],
    [
      'AC-15',
      { ...REFUND, why: ' ' },
      "Say why it's out",
      'Why is "Refunds in the app" out? Someone will ask.',
      'why',
    ],
    [
      'AC-16',
      { ...REFUND, who: ' ' },
      'Say who agreed',
      'Who agreed that "Refunds in the app" is out?',
      'who',
    ],
    [
      'AC-16',
      { ...SUNDAY, who: '' },
      'Say who agreed',
      'Who agreed that "Delivery on Sundays" is out for now?',
      'who',
    ],
    [
      'AC-16',
      { ...PAY, thing: 'Pay later', who: '' },
      'Say who agreed',
      'Who agreed that "Pay later" is in?',
      'who',
    ],
    [
      'AC-16',
      { ...GIFT, who: ' ' },
      'Say who decides',
      'Who decides on "Gift cards"?',
      'who',
    ],
    [
      'AC-17',
      { ...GIFT, by: ' ' },
      "Say when you'll decide",
      'When do you need a decision on "Gift cards"? Write a date, such as June 12.',
      'by',
    ],
    [
      'AC-18',
      { ...REFUND, told: ' ' },
      "Tell someone it's out",
      'Who expects "Refunds in the app"? Tell them it\'s out, and write down who you told. If nobody expects it, write "Nobody expects it".',
      'told',
    ],
  ])('%s: with %j it is "%s"', (_, row, status, message, part) => {
    const scope = scopeOf([PAY, row]);
    expect(sheet.status(scope)).toBe(status);
    expect(nextStep(scope)).toEqual({
      message,
      action: 'Go to item 2',
      goTo: { row: 'a2', part },
    });
  });

  test.each([
    [{ why: '' }, "Say why it's out", 'why'],
    [{ told: '' }, "Tell someone it's out", 'told'],
  ])('out for now needs the same as out: %j', (parts, status, part) => {
    const scope = scopeOf([{ ...SUNDAY, ...parts }]);
    expect(sheet.status(scope)).toBe(status);
    expect(nextStep(scope).goTo).toEqual({ row: 'a1', part });
  });

  test('AC-20: with only items that are in, the button adds one that is out', () => {
    const scope = scopeOf([PAY]);
    expect(sheet.status(scope)).toBe('Say what is out');
    expect(nextStep(scope)).toEqual({
      message:
        'Nothing is out so far. What might people expect that they won\'t get? If nothing is out, say why under "Why nothing is out".',
      action: 'Add an item',
      goTo: { add: 'items', parts: { side: 'out' } },
    });
  });

  test('the first status that fits wins, wherever it is in the table', () => {
    const rows = [
      { ...REFUND, told: '' },
      { ...GIFT, by: '' },
      { ...GIFT, thing: 'Gift wrap', who: '' },
      { ...PAY, who: '' },
      { ...SUNDAY, why: '' },
      { ...REFUND, thing: 'Pay by card' },
      { ...PAY, thing: 'Pay in parts', side: '' },
      { ...PAY, thing: '' },
    ];
    // Each time the last one is taken out, until one is left.
    expect(
      rows.map((_, taken) => statusOf(rows.slice(0, rows.length - taken))),
    ).toEqual([
      'Name every item',
      "Say if it's in or out",
      'Choose one side',
      "Say why it's out",
      'Say who agreed',
      'Say who decides',
      "Say when you'll decide",
      "Tell someone it's out",
    ]);
  });

  test('within a status, the first item with the problem counts', () => {
    const scope = scopeOf([
      PAY,
      { ...REFUND, why: '' },
      { ...SUNDAY, why: '' },
    ]);
    expect(nextStep(scope).goTo).toEqual({ row: 'a2', part: 'why' });
  });

  test('R7: a name is cut at 60 characters in a callout', () => {
    const messageOf = (length) =>
      nextStep(scopeOf([{ ...GIFT, thing: 'x'.repeat(length), who: '' }]))
        .message;
    expect(messageOf(60)).toBe(`Who decides on "${'x'.repeat(60)}"?`);
    expect(messageOf(61)).toBe(`Who decides on "${'x'.repeat(60)}..."?`);
  });

  test('AC-27: a complete scope is ready, without a callout', () => {
    const scope = scopeOf([PAY, REFUND, SUNDAY, GIFT]);
    expect(sheet.status(scope)).toBe('Ready');
    expect(nextStep(scope)).toBeNull();
  });

  test.each([
    ['AC-15: no reason for what is in', { ...PAY, why: '' }],
    ['AC-15: no reason for what is undecided', { ...GIFT, why: '' }],
    ['AC-19: not who was told', { ...PAY, told: 'nobody' }],
    ['AC-19: no day', { ...PAY, by: 'soon' }],
    ['no day for what is out', { ...REFUND, by: 'soon' }],
    ['not who was told for what is undecided', { ...GIFT, told: 'nobody' }],
  ])('what a side does not need is not asked: %s', (_, row) => {
    expect(statusOf([row, SUNDAY])).toBe('Ready');
  });
});

describe('R8: the same thing on two sides', () => {
  test.each([
    'Refunds',
    'REFUNDS',
    '  refunds ',
    'the refunds.',
    'The Refunds',
    'A refunds',
    'an refunds',
    'Refunds!',
  ])('AC-12: "%s" is the same as "Refunds"', (thing) => {
    expect(
      otherSideOf(
        scopeOf([
          { ...PAY, thing: 'Refunds' },
          { ...REFUND, thing },
        ]),
        1,
      ),
    ).toBe(0);
  });

  test.each([
    ['Refunds', 'Refund'],
    ['Refunds', 'Money back'],
    ['Refunds', 'Refunds?'],
    ['Refunds in the app', 'Refunds in app'],
    ['me park', 'Theme park'],
    ['pples', 'Apples'],
  ])('"%s" and "%s" are two things', (one, other) => {
    expect(
      otherSideOf(
        scopeOf([
          { ...PAY, thing: one },
          { ...REFUND, thing: other },
        ]),
        1,
      ),
    ).toBe(-1);
  });

  test('more spaces between the words make no difference', () => {
    const rows = [PAY, { ...REFUND, thing: 'pay  by   card' }];
    expect(otherSideOf(scopeOf(rows), 1)).toBe(0);
  });

  test.each([
    ['only the lower one', ['in', 'out'], [-1, 0]],
    ['out and out for now differ', ['out', 'later'], [-1, 0]],
    ['undecided is a side too', ['in', 'open'], [-1, 0]],
    ['AC-14: twice on one side', ['out', 'out'], [-1, -1]],
    ['AC-14: the lower one has no side', ['in', ''], [-1, -1]],
    ['AC-14: the one above has no side', ['', 'in'], [-1, -1]],
    ['the first one above', ['in', 'in', 'out'], [-1, -1, 0]],
    ['one on another side', ['out', 'in', 'out'], [-1, 0, 1]],
    ['three sides', ['in', 'out', 'later'], [-1, 0, 0]],
    ['one without a side between', ['in', '', 'out'], [-1, -1, 0]],
  ])('%s: %j', (_, sides, found) => {
    const scope = scopeOf(sides.map((side) => ({ thing: 'Refunds', side })));
    expect(sides.map((_side, index) => otherSideOf(scope, index))).toEqual(
      found,
    );
  });

  test('AC-13: a reason of the lower one closes it, and it is still found', () => {
    const under = (upper, lower) =>
      scopeOf([
        { ...PAY, keep: upper },
        { ...REFUND, thing: 'Pay by card', keep: lower },
      ]);
    expect(sheet.status(under(REASON, ''))).toBe('Choose one side');
    expect(sheet.status(under('', '  '))).toBe('Choose one side');
    expect(sheet.status(under('', REASON))).toBe('Ready');
    expect(otherSideOf(under('', REASON), 1)).toBe(0);
  });

  test('a reason is for its own item only', () => {
    const scope = scopeOf([
      PAY,
      { ...REFUND, thing: 'Pay by card', keep: REASON },
      { ...SUNDAY, thing: 'Pay by card' },
    ]);
    expect(nextStep(scope)).toMatchObject({
      action: 'Go to item 3',
      goTo: { row: 'a3', part: 'side' },
    });
  });

  test.each([
    [{ thing: '' }, 'Name every item'],
    [{ side: '' }, "Say if it's in or out"],
    [{ why: '' }, "Say why it's out"],
    [{ who: '' }, 'Say who agreed'],
    [{ told: '' }, "Tell someone it's out"],
  ])('a reason to keep it does not stand in for %j', (parts, status) => {
    expect(statusOf([{ ...REFUND, ...parts, keep: REASON }])).toBe(status);
  });
});

describe('R9: a day to decide', () => {
  test.each([
    '',
    '   ',
    'soon',
    'later',
    'asap',
    'as soon as possible',
    'tbd',
    'to be decided',
    'to be determined',
    'unknown',
    'not sure',
    'sometime',
    'someday',
    'eventually',
    'when we know',
    'n/a',
    'none',
    'no date',
    '?',
    '-',
    'TBD',
    'Soon.',
    ' As Soon As Possible. ',
  ])('AC-17: "%s" is no day', (by) => {
    expect(isNoDay(by)).toBe(true);
    expect(statusOf([{ ...GIFT, by }])).toBe("Say when you'll decide");
  });

  test.each([
    'next Friday',
    'June 12',
    'before the board meets',
    'soon after the launch',
    'later this week',
    'not yet',
    'nobody',
  ])('AC-17: "%s" is fine', (by) => {
    expect(isNoDay(by)).toBe(false);
    expect(statusOf([{ ...GIFT, by }])).toBe('Ready');
  });
});

describe('R10: who was told', () => {
  test.each([
    '',
    '   ',
    'nobody',
    'no one',
    'no-one',
    'noone',
    'to be decided',
    'unknown',
    'none',
    'not yet',
    'nobody yet',
    'no one yet',
    'tbd',
    'n/a',
    '?',
    '-',
    'Nobody',
    'NOT YET.',
  ])('AC-18: "%s" is nobody', (told) => {
    expect(isNobody(told)).toBe(true);
    expect(statusOf([{ ...REFUND, told }])).toBe("Tell someone it's out");
  });

  test.each([
    'Nobody expects it',
    'Nobody expects it.',
    'Store managers',
    'No one in the stores',
    'soon',
  ])('AC-18: "%s" is fine', (told) => {
    expect(isNobody(told)).toBe(false);
    expect(statusOf([{ ...REFUND, told }])).toBe('Ready');
  });
});

describe('R11: something has to be out', () => {
  test.each([
    ['AC-20: only in', [PAY], '', 'Say what is out'],
    ['spaces are no reason', [PAY], '  ', 'Say what is out'],
    ['AC-21: a reason', [PAY], REASON, 'Ready'],
    ['undecided is not out', [PAY, GIFT], '', 'Say what is out'],
    ['AC-21: out for now is out', [PAY, SUNDAY], '', 'Ready'],
    ['one is out', [PAY, REFUND], '', 'Ready'],
    ['AC-22: only undecided', [GIFT], '', 'Ready'],
    ['only out', [REFUND], '', 'Ready'],
  ])('%s', (_, rows, all, status) => {
    expect(statusOf(rows, all)).toBe(status);
  });
});

describe('R4: the counts', () => {
  test.each([
    ['zero is still shown', [], [0, 0, 0, 0]],
    ['out for now is out', [PAY, REFUND, SUNDAY, GIFT], [1, 2, 1, 0]],
    ['nothing out is not about an item', [PAY], [1, 0, 0, 0]],
    [
      // Open are 2 to 9. The second misses two things.
      'each item to change counts once',
      [
        PAY,
        { thing: '', side: '' },
        { ...REFUND, side: '' },
        { ...REFUND, thing: 'Pay by card' },
        { ...REFUND, why: '', who: '', told: '' },
        { ...PAY, thing: 'Pay in parts', who: '' },
        { ...GIFT, who: '' },
        { ...GIFT, by: 'soon' },
        { ...SUNDAY, told: 'nobody' },
        { ...SUNDAY, thing: 'Pay by card', keep: REASON },
      ],
      [2, 4, 2, 8],
    ],
  ])('%s', (_, rows, [inside, out, open, change]) => {
    expect(
      counts(scopeOf(rows)).map(({ count, words }) => ({ count, words })),
    ).toEqual([
      { count: inside, words: 'in' },
      { count: out, words: 'out' },
      { count: open, words: 'undecided' },
      { count: change, words: 'to change' },
    ]);
  });
});

describe('R13: the scope', () => {
  const ROWS = [
    GIFT,
    SUNDAY,
    REFUND,
    PAY,
    { thing: 'Order online', side: 'in' },
  ];
  const lineOf = (row) =>
    pagePlain(scopeOf([row]))
      .split('\n')
      .find((line) => line.startsWith('- '));

  test('AC-24, AC-26: it has the four sides in order', () => {
    expect(pageText(scopeOf(ROWS))).toBe(`# Online ordering

## In

- Pay by card. Why: Most customers ask for it. Agreed by: Head of sales.
- Order online.

## Out

- Refunds in the app. Why: The stores do them. Agreed by: Head of sales. Told: Store managers.

## Out for now

- Delivery on Sundays. Why: No drivers until fall. Agreed by: Head of delivery. Told: Customer service.

## Undecided

- Gift cards. Why: We don't know the cost. Who decides: Head of sales. Decide by: June 12.
`);
  });

  test('AC-26: as plain text it has no marks', () => {
    expect(pagePlain(scopeOf(ROWS)).trimEnd()).toBe(`Online ordering

In
- Pay by card. Why: Most customers ask for it. Agreed by: Head of sales.
- Order online.

Out
- Refunds in the app. Why: The stores do them. Agreed by: Head of sales. Told: Store managers.

Out for now
- Delivery on Sundays. Why: No drivers until fall. Agreed by: Head of delivery. Told: Customer service.

Undecided
- Gift cards. Why: We don't know the cost. Who decides: Head of sales. Decide by: June 12.`);
  });

  test('a side without items is left out', () => {
    expect(pageText(scopeOf([{ thing: 'Refunds', side: 'out' }]))).toBe(
      '# Online ordering\n\n## Out\n\n- Refunds.\n',
    );
  });

  test.each([
    [
      { ...REFUND, why: ' ' },
      'Refunds in the app. Agreed by: Head of sales. Told: Store managers.',
    ],
    [
      { ...REFUND, who: '' },
      'Refunds in the app. Why: The stores do them. Told: Store managers.',
    ],
    [
      { ...REFUND, told: 'Not yet.' },
      'Refunds in the app. Why: The stores do them. Agreed by: Head of sales.',
    ],
    [
      { ...REFUND, told: 'Nobody expects it' },
      'Refunds in the app. Why: The stores do them. Agreed by: Head of sales. Told: Nobody expects it.',
    ],
    [
      { ...GIFT, by: 'soon' },
      "Gift cards. Why: We don't know the cost. Who decides: Head of sales.",
    ],
    [{ ...GIFT, why: '', who: '' }, 'Gift cards. Decide by: June 12.'],
    [
      { ...PAY, told: 'Store managers', by: 'June 12' },
      'Pay by card. Why: Most customers ask for it. Agreed by: Head of sales.',
    ],
    [
      { ...REFUND, by: 'June 12' },
      'Refunds in the app. Why: The stores do them. Agreed by: Head of sales. Told: Store managers.',
    ],
    [
      { ...GIFT, told: 'Store managers' },
      "Gift cards. Why: We don't know the cost. Who decides: Head of sales. Decide by: June 12.",
    ],
    [
      { thing: 'Can I pay?', side: 'in', why: 'They ask!', who: 'Sales.' },
      'Can I pay? Why: They ask! Agreed by: Sales.',
    ],
  ])('AC-25: with %j the point fits', (row, line) => {
    expect(lineOf(row)).toBe(`- ${line}`);
  });

  test('the reason that nothing is out comes after what is in', () => {
    const reason = 'They asked for all of it.';
    for (const toText of [pageText, pagePlain]) {
      expect(toText(scopeOf([GIFT, PAY], reason))).toMatch(
        /Pay by card.*Why nothing is out\W+They asked for all of it\..*Gift cards/s,
      );
      expect(toText(scopeOf([PAY, REFUND], reason))).not.toContain(
        'Why nothing is out',
      );
      expect(toText(scopeOf([PAY]))).not.toContain('Why nothing is out');
    }
  });

  test('marks that were typed show as typed', () => {
    const scope = scopeOf([{ thing: 'Refund *it*', side: 'in' }]);
    expect(pageText(scope)).toContain('\n- Refund \\*it\\*.\n');
    expect(pagePlain(scope)).toContain('\n- Refund *it*.');
  });

  test('AC-25: an item without a side is no point', () => {
    const scope = scopeOf([PAY, { thing: 'Print a receipt' }]);
    expect(pageText(scope)).not.toContain('Print a receipt');
    expect(pagePlain(scope)).not.toContain('Print a receipt');
  });

  test('there is none while no item has text and a side', () => {
    for (const rows of [
      [],
      [{ thing: 'Refunds' }],
      [{ thing: ' ', side: 'in' }],
      [{ thing: 'Refunds' }, { side: 'out' }],
    ]) {
      expect(pageText(scopeOf(rows))).toBe('');
      expect(pagePlain(scopeOf(rows))).toBe('');
    }
  });
});
