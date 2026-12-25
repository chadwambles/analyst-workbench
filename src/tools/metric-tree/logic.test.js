import { describe, expect, test } from 'vitest';
import { deleteRows, holdRow, restoreRow } from '../../lib/sheet/work.js';
import { counts, nextStep, sheet } from './logic.js';
import { readValue } from './numbers.js';
import { deep, ORDERS, SALES, tree } from './testTree.js';
import { treeOf } from './tree.js';

const REASON = 'The rest is too small to count';
const statusOf = (rows, changes) => sheet.status(tree(rows, changes));
// Visits is the only part of Sales.
const ONE = SALES.slice(0, 2);
// Part 4 is under itself, and has everything else.
const CIRCLE = [...SALES, { ...SALES[2], name: 'Letters', parent: 4 }];

test('the sheet has the names and limits of the spec', () => {
  expect(sheet).toMatchObject({
    key: 'trees',
    item: 'tree',
    items: 'trees',
    untitled: 'Untitled tree',
    column: 'tree',
    ready: 'Ready',
    tables: {
      parts: {
        item: 'part',
        items: 'parts',
        limit: 40,
        parts: {
          name: { name: 'part', limit: 80 },
          parent: { name: 'part of', rowOf: 'parts' },
          value: { name: 'value', limit: 20 },
          how: {
            name: 'its parts',
            choices: { add: 'Add up', multiply: 'Multiply' },
          },
          source: { name: 'source', limit: 200 },
          can: {
            name: 'can you change it',
            choices: { yes: 'Yes', no: 'No' },
          },
          keep: { name: 'keep it because', limit: 200 },
        },
      },
    },
  });
  expect(Object.keys(sheet.tables)).toEqual(['parts']);
  // The order of the columns.
  expect(Object.keys(sheet.tables.parts.parts)).toEqual([
    'name',
    'parent',
    'value',
    'how',
    'source',
    'can',
    'keep',
  ]);
});

describe('R1 and R3: the status and the callout', () => {
  const goTo = (number, part) => ({
    action: `Go to part ${number}`,
    goTo: { row: `p${number}`, part },
  });
  // The spec doesn't say which field.
  const anyField = expect.any(String);

  test.each([
    [
      'a new tree',
      tree([]),
      'Add the number',
      'Which number do you want to explain?',
      { action: 'Add a part', goTo: 'parts' },
    ],
    [
      'a part without a name',
      tree(SALES, { 2: { name: '  ' } }),
      'Name every part',
      'Part 2 has no name. What does it measure?',
      goTo(2, 'name'),
    ],
    [
      'AC-12: a part under itself',
      tree(SALES, { 2: { parent: 2 } }),
      'Break the circle',
      '"Visits" is a part of itself. What is it really a part of?',
      goTo(2, 'parent'),
    ],
    [
      'AC-12: two parts under each other',
      tree(SALES, { 2: { parent: 3 }, 3: { parent: 2 } }),
      'Break the circle',
      '"Visits" is a part of itself. What is it really a part of?',
      goTo(2, 'parent'),
    ],
    [
      'a part that is only under a circle',
      tree(SALES, { 2: { parent: 3 }, 3: { parent: 3 } }),
      'Break the circle',
      '"Calls" is a part of itself. What is it really a part of?',
      goTo(3, 'parent'),
    ],
    [
      'AC-11: two parts at the top',
      tree(SALES, { 3: { parent: 0 } }),
      'Say what it is part of',
      '"Calls" is at the top too. Which number is it a part of?',
      goTo(3, 'parent'),
    ],
    [
      'AC-13: a part on the fifth level',
      tree(deep(5)),
      'Too many levels',
      '"Level 5" is on level five. Can you leave a level out?',
      goTo(5, 'parent'),
    ],
    [
      'a part on the sixth level',
      tree(deep(6)),
      'Too many levels',
      '"Level 6" is on level six. Can you leave a level out?',
      goTo(6, 'parent'),
    ],
    [
      'only the number to explain',
      tree([{ name: 'Sales' }]),
      'Break it down',
      'What makes "Sales" go up or down?',
      { action: 'Add a part', goTo: { add: 'parts', parts: { parent: 'p1' } } },
    ],
    [
      'the same name twice under one number',
      tree([...SALES, { ...SALES[1], name: ' VISITS ' }], {
        1: { value: '1,400' },
        2: { name: 'Visits' },
      }),
      'Remove the duplicate',
      expect.stringMatching(
        /^"\s*visits\s*" is under "Sales" twice\. Which one do you want to keep\?$/i,
      ),
      goTo(4, anyField),
    ],
    [
      'nothing under "Its parts"',
      tree(SALES, { 1: { how: '' } }),
      'Say how the parts combine',
      'Do you add or multiply the parts of "Sales"?',
      goTo(1, 'how'),
    ],
    [
      'AC-15: a number with one part',
      tree(ONE),
      'Find the other parts',
      '"Sales" has only one part, "Visits". What else drives it?',
      goTo(1, 'name'),
    ],
    [
      'a part without a value',
      tree(SALES, { 2: { value: ' ' } }),
      'Fill in or fix a number',
      'What is the value of "Visits"?',
      goTo(2, 'value'),
    ],
    ...['about 40', '40k', '1,20'].map((value) => [
      `AC-16: "${value}"`,
      tree(SALES, { 2: { value } }),
      'Fill in or fix a number',
      `"${value}" can't be read. Write a number like 1200, 1,200 or 2.5%, with 15 digits at most.`,
      goTo(2, 'value'),
    ]),
    [
      'AC-19: 900 for a whole of 1,000',
      tree(SALES, { 3: { value: '500' } }),
      "The parts don't fit",
      'The parts of "Sales" come to 900, but "Sales" is 1,000. That is 10% off. What is missing?',
      goTo(1, 'value'),
    ],
    [
      'AC-22: a part without a source',
      tree(SALES, { 2: { source: '  ' } }),
      'Say where it comes from',
      'Where does the number for "Visits" come from?',
      goTo(2, 'source'),
    ],
    [
      'a part that does not say whether you can change it',
      tree(SALES, { 2: { can: '' } }),
      'Say if you can change it',
      'Can your team make "Visits" go up or down?',
      goTo(2, 'can'),
    ],
    [
      "AC-23: a part you can't change",
      tree(SALES, { 2: { can: 'no' } }),
      'Nobody can change it',
      'Your team can\'t change "Visits". Why is it in the tree?',
      goTo(2, anyField),
    ],
  ])('%s', (_, item, status, message, rest) => {
    expect(sheet.status(item)).toBe(status);
    expect(nextStep(item)).toEqual({ message, ...rest });
  });

  test.each([
    ['the tree in the spec', ORDERS],
    // Sales has parts, so nobody asks for its source or whether it can change.
    ['AC-22: a small one', SALES],
    ['AC-13: four levels', deep(4)],
  ])('%s is ready, without a callout', (_, rows) => {
    expect(statusOf(rows)).toBe('Ready');
    expect(nextStep(tree(rows))).toBeNull();
  });

  test('the first number with parts is the top, also when it is added later', () => {
    const item = tree(SALES, { 1: { parent: 0 } });
    const [sales, visits, calls] = item.parts;
    const turned = {
      ...item,
      parts: [{ ...visits, parent: '' }, calls, sales],
    };
    expect(nextStep(turned).message).toBe(
      '"Visits" is at the top too. Which number is it a part of?',
    );
  });

  test('the same name under two numbers is fine', () => {
    expect(statusOf(ORDERS, { 4: { name: 'Visits per week' } })).toBe('Ready');
  });

  test('of two parts with the same problem, the first counts', () => {
    expect(
      nextStep(tree(SALES, { 2: { can: 'no' }, 3: { can: 'no' } })).message,
    ).toBe('Your team can\'t change "Visits". Why is it in the tree?');
  });

  test('a number with parts that nobody can change is fine', () => {
    expect(statusOf(SALES, { 1: { can: 'no' } })).toBe('Ready');
  });
});

describe('R1: the first rule that fits wins', () => {
  test.each([
    [
      'no name, and a circle',
      SALES,
      { 2: { name: '' }, 3: { parent: 3 } },
      'Name every part',
    ],
    [
      'a circle, and two at the top',
      [...SALES, { name: 'Letters' }],
      { 2: { parent: 2 } },
      'Break the circle',
    ],
    [
      'two at the top, and a fifth level',
      [...deep(5), { name: 'Letters' }],
      {},
      'Say what it is part of',
    ],
    [
      'a fifth level, and a name twice',
      deep(5),
      // Part 6 is beside part 2.
      { 6: { name: 'Level 2' } },
      'Too many levels',
    ],
    [
      'a name twice, and nothing under "Its parts"',
      SALES,
      { 1: { how: '' }, 3: { name: 'visits' } },
      'Remove the duplicate',
    ],
    [
      'nothing under "Its parts", and one part',
      ONE,
      { 1: { how: '' } },
      // One part has nothing to add up or multiply with.
      'Find the other parts',
    ],
    [
      'one part, and no value',
      ONE,
      { 2: { value: '' } },
      'Find the other parts',
    ],
    [
      // 25,000 + 5,000 is not 40,000.
      'a wrong value, and parts that do not fit',
      ORDERS,
      { 3: { value: 'some' }, 5: { value: '5,000' } },
      'Fill in or fix a number',
    ],
    [
      'parts that do not fit, and no source',
      SALES,
      { 2: { value: '1', source: '' } },
      "The parts don't fit",
    ],
    [
      'no source, and no answer about changing it',
      SALES,
      { 2: { can: '' }, 3: { source: '' } },
      'Say where it comes from',
    ],
    [
      "no answer about changing it, and one you can't change",
      SALES,
      { 2: { can: 'no' }, 3: { can: '' } },
      'Say if you can change it',
    ],
  ])('%s', (_, rows, changes, status) => {
    expect(statusOf(rows, changes)).toBe(status);
  });
});

describe('R11: a reason to keep it', () => {
  test.each([
    ['AC-13', 'Too many levels', deep(5), 5, {}],
    ['AC-15', 'Find the other parts', ONE, 1, {}],
    ['AC-20', "The parts don't fit", SALES, 1, { value: '2,000' }],
    ['AC-23', 'Nobody can change it', SALES, 2, { can: 'no' }],
  ])(
    '%s: with a reason it is no longer "%s"',
    (_, status, rows, number, parts) => {
      const withReason = (keep) =>
        statusOf(rows, { [number]: { ...parts, keep } });
      expect(withReason('')).toBe(status);
      expect(withReason('   ')).toBe(status);
      expect(withReason(REASON)).toBe('Ready');
    },
  );

  test.each([
    ["The parts don't fit", SALES, { 2: { value: '300', keep: REASON } }],
    ['Find the other parts', ONE, { 2: { keep: REASON } }],
  ])('"%s" needs the reason on the number itself', (status, rows, changes) => {
    expect(statusOf(rows, changes)).toBe(status);
  });

  test.each([
    ['name', 'Name every part'],
    ['value', 'Fill in or fix a number'],
    ['source', 'Say where it comes from'],
    ['can', 'Say if you can change it'],
  ])('it does not stand in for %s', (part, status) => {
    expect(statusOf(SALES, { 2: { [part]: '', keep: REASON } })).toBe(status);
  });

  test('on a part without findings it changes nothing', () => {
    expect(statusOf(SALES, { 1: { keep: REASON }, 2: { keep: REASON } })).toBe(
      'Ready',
    );
  });
});

describe('R8: numbers', () => {
  test.each([
    ['1,200', 1200],
    ['1200', 1200],
    ['-3.5', -3.5],
    ['2.5%', 0.025],
    ['-10%', -0.1],
    ['$40', 40],
    ['\u20ac1,200.50', 1200.5],
    ['\u00a340', 40],
    ['0', 0],
    ['1,234,567', 1234567],
    [' 1 200 ', 1200],
    ['2.5 %', 0.025],
    ['$ 40', 40],
    ['123,456,789,012,345', 123456789012345],
    ['1.23456789012345', 1.23456789012345],
  ])('%j is %d', (text, number) => {
    expect(readValue(text)).toBe(number);
  });

  test.each([
    '',
    '   ',
    '1,20',
    '40k',
    'about 40',
    '1,2000',
    '1234,567',
    '12,34,567',
    '2,5',
    '1.2.3',
    '--5',
    '1e5',
    '=5',
    '@5',
    '-',
    '%',
    '$',
    '40\u20ac',
    '40 \u{1F680}',
    '1234567890123456',
    '1.234567890123456',
  ])('%j is not a number', (text) => {
    expect(readValue(text)).toBeNull();
  });
});

describe('R10: whether the parts make the whole', () => {
  test.each([
    ['AC-17', '1,000', 'add', ['400', '600'], 'Ready'],
    ['AC-17', '1,000', 'multiply', ['40,000', '2.5%'], 'Ready'],
    ['AC-18', '1,000', 'add', ['500', '496'], 'Ready'],
    // 10 of 1,000 is 1%, and 11 is 1.1%.
    ['just rounding', '1,000', 'add', ['500', '490'], 'Ready'],
    ['just rounding', '1,000', 'add', ['500', '510'], 'Ready'],
    ['just too much', '1,000', 'add', ['500', '489'], "The parts don't fit"],
    ['just too much', '1,000', 'add', ['500', '511'], "The parts don't fit"],
    ['AC-21', '0', 'add', ['5', '-5'], 'Ready'],
    ['AC-21', '0.3', 'add', ['0.1', '0.2'], 'Ready'],
    [
      'any difference from 0',
      '0',
      'add',
      ['5', '-4.99'],
      "The parts don't fit",
    ],
    ['below 0', '-1,000', 'add', ['-400', '-600'], 'Ready'],
    ['below 0', '-1,000', 'add', ['-400', '-500'], "The parts don't fit"],
    ['costs', '700', 'add', ['1,000', '-300'], 'Ready'],
    ['money', '$1,000', 'add', ['400', '\u20ac600'], 'Ready'],
    [
      'the other way',
      '1,000',
      'multiply',
      ['400', '600'],
      "The parts don't fit",
    ],
  ])('%s: %s, %s %j is "%s"', (_, value, how, [a, b], status) => {
    expect(
      statusOf(SALES, { 1: { value, how }, 2: { value: a }, 3: { value: b } }),
    ).toBe(status);
  });

  test('only the parts right under a number count', () => {
    // 40,000 is 25,000 + 5,000 and more. Orders per week still fits.
    expect(nextStep(tree(ORDERS, { 5: { value: '5,000' } })).message).toBe(
      'The parts of "Visits per week" come to 30,000, but "Visits per week" is 40,000. That is 25% off. What is missing?',
    );
  });
});

describe('R4: the counts', () => {
  const words = (rows, changes) =>
    counts(tree(rows, changes)).map((one) => `${one.count} ${one.words}`);

  test.each([
    ['a new tree', [], {}, ['0 parts', '0 levels', '0 to settle']],
    [
      'one part, with nothing open',
      [SALES[1]],
      { 1: { parent: 0 } },
      ['1 part', '1 level', '0 to settle'],
    ],
    [
      'the tree in the spec',
      ORDERS,
      {},
      ['5 parts', '3 levels', '0 to settle'],
    ],
    [
      'only a circle',
      SALES.slice(1, 2),
      { 1: { parent: 1 } },
      ['1 part', '0 levels', '1 to settle'],
    ],
    ['a tree and a circle', CIRCLE, {}, ['4 parts', '2 levels', '1 to settle']],
    [
      'a part with everything open counts once',
      SALES,
      { 2: { name: '', value: '', source: '', can: '' } },
      ['3 parts', '2 levels', '1 to settle'],
    ],
    [
      'two parts',
      SALES,
      { 2: { source: '' }, 3: { can: 'no' } },
      ['3 parts', '2 levels', '2 to settle'],
    ],
  ])('%s', (_, rows, changes, expected) => {
    expect(words(rows, changes)).toEqual(expected);
  });

  test.each([
    ['no name', SALES, { 2: { name: '' } }],
    ['a fifth level', deep(5), {}],
    ['nothing under "Its parts"', SALES, { 1: { how: '' } }],
    ['one part', ONE, {}],
    ['no value', SALES, { 2: { value: '' } }],
    ['a wrong value', SALES, { 2: { value: '40k' } }],
    ['parts that do not fit', SALES, { 2: { value: '300' } }],
    ['no source', SALES, { 2: { source: '' } }],
    ['no answer about changing it', SALES, { 2: { can: '' } }],
    ["one you can't change", SALES, { 2: { can: 'no' } }],
  ])('%s is to settle', (_, rows, changes) => {
    expect(words(rows, changes)[2]).toBe('1 to settle');
  });

  test('with a reason it is settled', () => {
    expect(words(deep(5), { 5: { keep: REASON } })[2]).toBe('0 to settle');
    expect(words(SALES, { 2: { can: 'no', keep: REASON } })[2]).toBe(
      '0 to settle',
    );
  });
});

describe('R12: what is in the diagram', () => {
  test.each([
    ['nothing', [], {}, 0, []],
    ['three levels', ORDERS, {}, 3, []],
    ['every level, also the sixth', deep(6), {}, 6, []],
    ['two at the top', SALES, { 3: { parent: 0 } }, 2, []],
    ['AC-25: a circle', CIRCLE, {}, 2, [4]],
    [
      'AC-25: two in a circle, and one under them',
      ORDERS,
      { 2: { parent: 3 }, 3: { parent: 2 }, 5: { parent: 1 } },
      2,
      [2, 3, 4],
    ],
  ])('%s', (_, rows, changes, levels, left) => {
    expect(treeOf(tree(rows, changes))).toMatchObject({ levels, left });
  });
});

test('AC-14: a deleted part empties "Part of", and Undo fills it again', () => {
  const orders = tree(ORDERS);
  const held = holdRow(sheet, orders, 'parts', 'p2');
  const without = deleteRows(sheet, orders, 'parts', ['p2']);
  expect(without.parts.map(({ parent }) => parent)).toEqual(['', 'p1', '', '']);
  expect(sheet.status(without)).toBe('Say what it is part of');
  expect(restoreRow(sheet, without, held)).toEqual(orders);
});
