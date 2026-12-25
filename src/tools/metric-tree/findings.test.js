import { describe, expect, test } from 'vitest';
import { linesOf } from './findings.js';
import { deep, ORDERS, SALES, tree } from './testTree.js';

// Sales with this value, and parts with these.
const whole = (value, how, values) =>
  tree([
    { ...SALES[0], value, how },
    ...values.map((one, index) => ({
      ...SALES[1],
      name: `Part ${index}`,
      value: one,
    })),
  ]);

describe('R13: the line for a sum', () => {
  test.each([
    ['1,000', 'add', ['400', '600'], 'Fits: 400 + 600 = 1,000.'],
    ['1000', 'add', ['400', '600'], 'Fits: 400 + 600 = 1,000.'],
    [
      '1,000',
      'multiply',
      ['40,000', '2.5%'],
      'Fits: 40,000 \u00d7 2.5% = 1,000.',
    ],
    [
      '100.4',
      'multiply',
      ['4,000', '2.5%'],
      'Fits, with rounding: 4,000 \u00d7 2.5% = 100, but the value is 100.4. That is 0.4% off.',
    ],
    [
      '1,000',
      'add',
      ['500', '496'],
      'Fits, with rounding: 500 + 496 = 996, but the value is 1,000. That is 0.4% off.',
    ],
    [
      '1,000',
      'add',
      ['500', '490'],
      'Fits, with rounding: 500 + 490 = 990, but the value is 1,000. That is 1% off.',
    ],
    [
      '1,000',
      'add',
      ['500', '489'],
      "Doesn't fit: 500 + 489 = 989, but the value is 1,000. That is 1.1% off.",
    ],
    [
      '1,000',
      'add',
      ['400', '500'],
      "Doesn't fit: 400 + 500 = 900, but the value is 1,000. That is 10% off.",
    ],
    [
      // 1 of 3
      '3',
      'add',
      ['1', '1'],
      "Doesn't fit: 1 + 1 = 2, but the value is 3. That is 33.3% off.",
    ],
    [
      '0',
      'add',
      ['5', '3'],
      "Doesn't fit: 5 + 3 = 8, but the value is 0. That is 100% off.",
    ],
    ['0.3', 'add', ['0.1', '0.2'], 'Fits: 0.1 + 0.2 = 0.3.'],
    [
      // 20 of 100,000 is 0.02%.
      '100,000',
      'add',
      ['50,000', '49,980'],
      'Fits, with rounding: 50,000 + 49,980 = 99,980, but the value is 100,000. That is less than 0.1% off.',
    ],
    ['100%', 'add', ['60%', '40%'], 'Fits: 60% + 40% = 100%.'],
    [
      '1,234.567',
      'add',
      ['1,000.456', '234.111'],
      'Fits: 1,000.456 + 234.111 = 1,234.567.',
    ],
    ['100', 'multiply', ['800', '0.125'], 'Fits: 800 \u00d7 0.125 = 100.'],
    [
      '1',
      'add',
      ['0.333', '0.333', '0.334'],
      'Fits: 0.333 + 0.333 + 0.334 = 1.',
    ],
    [
      // 0.0024 of 0.012 is 20%.
      '0.012',
      'multiply',
      ['0.96', '0.01'],
      "Doesn't fit: 0.96 \u00d7 0.01 = 0.0096, but the value is 0.012. That is 20% off.",
    ],
    [
      // The difference is 0.001 of 33.333.
      '33.33',
      'multiply',
      ['99.999', '33.3333%'],
      'Fits, with rounding: 99.999 \u00d7 33.3333% = 33.332967, but the value is 33.33. That is less than 0.1% off.',
    ],
    ['0.5', 'add', ['20%', '30%'], 'Fits: 20% + 30% = 50%.'],
    [
      '0.0000001',
      'add',
      ['0.000005%', '0.000005%'],
      'Fits: 0.000005% + 0.000005% = 0.00001%.',
    ],
    ['0', 'add', ['0.1', '0.2', '-0.3'], 'Fits: 0.1 + 0.2 - 0.3 = 0.'],
    [
      '1234567890123',
      'add',
      ['1234567890000', '123'],
      'Fits: 1,234,567,890,000 + 123 = 1,234,567,890,123.',
    ],
    [
      '0.05',
      'add',
      ['0.049', '0'],
      "Doesn't fit: 0.049 + 0 = 0.049, but the value is 0.05. That is 2% off.",
    ],
    ['700', 'add', ['1,000', '-300'], 'Fits: 1,000 - 300 = 700.'],
    ['-700', 'add', ['-1,000', '300'], 'Fits: -1,000 + 300 = -700.'],
    ['25%', 'multiply', ['50%', '50%'], 'Fits: 50% \u00d7 50% = 25%.'],
    [
      '123,456,789,012,345',
      'add',
      ['123,456,789,012,344', '1'],
      'Fits: 123,456,789,012,344 + 1 = 123,456,789,012,345.',
    ],
    [
      '20',
      'add',
      ['1', '2', '3', '4', '5', '6', '-1'],
      'Fits: 1 + 2 + 3 + 4 + 5 + ... - 1 = 20.',
    ],
    [
      '21',
      'add',
      ['1', '2', '3', '4', '5', '6'],
      'Fits: 1 + 2 + 3 + 4 + 5 + 6 = 21.',
    ],
    [
      '28',
      'add',
      ['1', '2', '3', '4', '5', '6', '7'],
      'Fits: 1 + 2 + 3 + 4 + 5 + ... + 7 = 28.',
    ],
  ])('AC-27: %s, %s %j', (value, how, values, line) => {
    expect(linesOf(whole(value, how, values), 0)).toEqual([line]);
  });

  test.each([
    ['nothing under "Its parts"', { 1: { how: '' } }],
    ['no value of its own', { 1: { value: '' } }],
    ['a part with a wrong value', { 3: { value: '40k' } }],
  ])('%s gives no sum', (_, changes) => {
    expect(linesOf(tree(SALES, changes), 0)).toEqual([]);
  });

  test('a sum is on the number, and not on its parts', () => {
    const orders = tree(ORDERS);
    expect(orders.parts.map((_, index) => linesOf(orders, index))).toEqual([
      ['Fits: 40,000 \u00d7 2.5% = 1,000.'],
      ['Fits: 25,000 + 15,000 = 40,000.'],
      [],
      [],
      [],
    ]);
  });
});

describe('R13: the lines for the other findings', () => {
  test.each([
    [
      'one part',
      tree(SALES.slice(0, 2)),
      0,
      ['Only one part: 400 of 1,000. What else drives it?'],
    ],
    [
      "a part you can't change",
      tree(SALES, { 2: { can: 'no' } }),
      1,
      ["Your team can't change it. Why is it in the tree?"],
    ],
    [
      'a number with parts that nobody can change',
      tree(SALES, { 1: { can: 'no' } }),
      0,
      ['Fits: 400 + 600 = 1,000.'],
    ],
    ['the fourth level', tree(deep(4)), 3, []],
    [
      'the fifth level',
      tree(deep(5)),
      4,
      ['On level five. Can you leave a level out?'],
    ],
    [
      'the sixth level',
      tree(deep(6)),
      5,
      ['On level six. Can you leave a level out?'],
    ],
    [
      "the fifth level, and you can't change it",
      tree(deep(5), { 5: { can: 'no' } }),
      4,
      [
        'On level five. Can you leave a level out?',
        "Your team can't change it. Why is it in the tree?",
      ],
    ],
  ])('%s', (_, item, index, lines) => {
    expect(linesOf(item, index)).toEqual(lines);
  });

  test.each([
    ['400', 'multiply', '1,000', 'Only one part. What else drives it?'],
    ['400', '', '', 'Only one part. What else drives it?'],
    ['1000', '', '1,000', 'Only one part. What else drives it?'],
    ['40%', '', '100%', 'Only one part: 40% of 100%. What else drives it?'],
  ])('one part of %s, %j, for %j', (part, how, value, line) => {
    const one = tree(SALES.slice(0, 2), {
      1: { how, value },
      2: { value: part },
    });
    expect(linesOf(one, 0)).toEqual([line]);
  });

  test('AC-20: with a reason the lines stay the same', () => {
    const keep = 'The rest is too small to count';
    expect(
      linesOf(tree(SALES, { 1: { keep }, 3: { value: '500' } }), 0),
    ).toEqual([
      "Doesn't fit: 400 + 500 = 900, but the value is 1,000. That is 10% off.",
    ]);
  });
});
