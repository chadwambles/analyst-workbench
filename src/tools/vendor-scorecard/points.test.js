import { describe, expect, test } from 'vitest';
import { createItem, newRow } from '../../lib/sheet/work.js';
import { sheet } from './logic.js';
import { leftOutLine, resultOf, shownProducts, verdictOf } from './points.js';

const NAMES = ['Blue', 'Green', 'Red', 'Black'];

// lines: [[weight, score of product 1, of product 2, ...]]. The needs are called
// "Need 1", "Need 2", and as many products have a name as there are scores.
const cardOf = (lines, fields = {}) => ({
  ...createItem(sheet, 'mine', '2027-05-20T09:00:00.000Z'),
  ...Object.fromEntries(
    NAMES.slice(0, Math.max(0, ...lines.map((line) => line.length - 1))).map(
      (name, index) => [`product${index + 1}`, name],
    ),
  ),
  ...fields,
  needs: lines.map(([weight, ...scores], index) =>
    newRow(sheet, 'needs', `n${index + 1}`, {
      need: `Need ${index + 1}`,
      weight,
      ...Object.fromEntries(
        scores.map((score, at) => [`score${at + 1}`, String(score)]),
      ),
    }),
  ),
});
const resultFor = (lines, fields) => resultOf(cardOf(lines, fields));
const totalsOf = ({ rows }) => rows.map(({ name, total }) => [name, total]);
const namesOf = (rows) => rows.map(({ name }) => name);
// Needs that matter a lot with these scores, for Blue and Green.
const highs = (blue, green) =>
  blue.map((score, index) => ['high', score, green[index]]);
const same = (number, score) => Array(number).fill(score);

const NOBODY =
  'No product has every must-have. Look at more products, or ask whether every must-have really is one.';

describe('R8: the points', () => {
  test('AC-17: the example of the spec', () => {
    // The most is 3 x 3 + 3 x 3 + 1 x 3 = 21.
    // Blue: 9 + 9 + 1 = 19, which is 90.5. Green: 6 + 3 + 3 = 12, which is 57.1.
    const result = resultFor([
      ['must', 3, 2],
      ['high', 3, 1],
      ['low', 1, 3],
    ]);
    expect(result).toMatchObject({
      rows: [
        { number: 1, name: 'Blue', total: 90, failed: [], place: 1 },
        { number: 2, name: 'Green', total: 57, failed: [], place: 2 },
      ],
      isClose: false,
      hasMusts: true,
      leftOut: 0,
    });
    expect(namesOf(result.ranked)).toEqual(['Blue', 'Green']);
    expect(verdictOf(result)).toBe('Blue comes first, 33 ahead of Green.');
    expect(leftOutLine(result)).toBe('');
  });

  test.each([
    // Beside a need that counts once: 9 of 12, 6 of 9 and 3 of 6 for Blue.
    ['must', 75, 25],
    ['high', 75, 25],
    ['medium', 67, 33],
    ['low', 50, 50],
  ])('"%s" counts as often as it should', (weight, blue, green) => {
    const { rows } = resultFor([
      [weight, 3, 0],
      ['low', 0, 3],
    ]);
    const totals = Object.fromEntries(
      rows.map(({ name, total }) => [name, total]),
    );
    expect(totals).toEqual({ Blue: blue, Green: green });
  });

  test('a half goes up', () => {
    // The most is 9 + 9 + 6 = 24. 21 is 87.5, 15 is 62.5 and 3 is 12.5.
    const result = resultFor([
      ['high', 3, 3, 1],
      ['high', 2, 2, 0],
      ['medium', 3, 0, 0],
    ]);
    expect(totalsOf(result)).toEqual([
      ['Blue', 88],
      ['Green', 63],
      ['Red', 13],
    ]);
  });

  test('0 and 100 are the ends of the scale', () => {
    const result = resultFor(Array(60).fill(['high', 3, 0]));
    expect(totalsOf(result)).toEqual([
      ['Blue', 100],
      ['Green', 0],
    ]);
    expect(verdictOf(result)).toBe('Blue comes first, 100 ahead of Green.');
  });

  test.each([
    [0, ['Need 1'], 'Only Green has every must-have.'],
    [1, ['Need 1'], 'Only Green has every must-have.'],
    // 6 of 9 is 66.7.
    [2, [], 'Green comes first, 33 ahead of Blue.'],
  ])('a score of %i on a must-have', (score, failed, words) => {
    const result = resultFor([['must', score, 3]]);
    expect(result.rows.find(({ name }) => name === 'Blue').failed).toEqual(
      failed,
    );
    expect(verdictOf(result)).toBe(words);
  });

  test('a low score only fails a must-have', () => {
    const { rows } = resultFor([
      ['must', 3, 3],
      ['high', 0, 1],
      ['medium', 0, 1],
      ['low', 0, 1],
    ]);
    expect(rows.map(({ failed }) => failed)).toEqual([[], []]);
  });

  test('AC-18: the highest total has no place when it fails a must-have', () => {
    // The most is 4 x 9 = 36. Blue: 3 + 27 = 30. Green: 6 + 9 = 15.
    // Red: 9 + 18 = 27.
    const result = resultFor([
      ['must', 1, 2, 3],
      ['high', 3, 1, 2],
      ['high', 3, 1, 2],
      ['high', 3, 1, 2],
    ]);
    expect(totalsOf(result)).toEqual([
      ['Red', 75],
      ['Green', 42],
      ['Blue', 83],
    ]);
    expect(result.rows[2].failed).toEqual(['Need 1']);
    expect(namesOf(result.ranked)).toEqual(['Red', 'Green']);
    expect(result.ranked.map(({ place }) => place)).toEqual([1, 2]);
    expect(verdictOf(result)).toBe('Red comes first, 33 ahead of Green.');
  });

  test('those that fail come last, in the order they were named', () => {
    const result = resultFor([
      ['must', 0, 2, 1, 3],
      ['must', 1, 2, 3, 3],
    ]);
    expect(namesOf(result.rows)).toEqual(['Black', 'Green', 'Blue', 'Red']);
    expect(result.rows.map(({ failed }) => failed)).toEqual([
      [],
      [],
      ['Need 1', 'Need 2'],
      ['Need 1'],
    ]);
  });

  test('AC-22: a need that misses something counts for no product', () => {
    const result = resultFor([
      ['high', 3, 0],
      ['must', 0, ''],
      ['', 0, 3],
      ['low', '', ''],
    ]);
    expect(result).toMatchObject({ leftOut: 3 });
    expect(totalsOf(result)).toEqual([
      ['Green', 0],
      ['Blue', 100],
    ]);
    expect(result.rows.map(({ failed }) => failed)).toEqual([[], ['Need 2']]);
    expect(leftOutLine(result)).toBe(
      "3 needs don't count yet. Say how much each one matters, and score every product on it.",
    );
  });

  test('AC-22: one need is written as one', () => {
    const result = resultFor([
      ['high', 3, 0],
      ['high', 3, ''],
    ]);
    expect(leftOutLine(result)).toBe(
      "1 need doesn't count yet. Say how much it matters, and score every product on it.",
    );
  });

  test('a need without text or proof still counts', () => {
    const card = cardOf([
      ['high', 3, 0],
      ['high', 0, 3],
    ]);
    card.needs[1].need = '  ';
    const result = resultOf(card);
    expect(result.leftOut).toBe(0);
    expect(totalsOf(result)).toEqual([
      ['Blue', 50],
      ['Green', 50],
    ]);
  });

  test('only products with a name take part', () => {
    const lines = [['high', 0, 3, 2, '']];
    const result = resultFor(lines, { product1: '  ', product4: '' });
    expect(result).toMatchObject({ leftOut: 0 });
    expect(result.rows).toMatchObject([
      { number: 2, name: 'Green', total: 100, place: 1 },
      { number: 3, name: 'Red', total: 67, place: 2 },
    ]);
  });
});

describe('R9: too close to call', () => {
  test.each([
    // The most is 6 x 9 + 1 x 6 = 60, so 3 points are exactly 5.
    ['60 and 57', highs(same(6, 3), [3, 3, 3, 3, 3, 2]), [3, 3], 100, 95],
    // 96.67 and 91.67
    ['58 and 55', highs(same(6, 3), [3, 3, 3, 3, 3, 2]), [2, 2], 97, 92],
    // 66.67 and 61.67
    ['40 and 37', highs(same(6, 2), [2, 2, 2, 2, 2, 1]), [2, 2], 67, 62],
    // 13.33 and 8.33
    ['8 and 5', highs([2, 0, 0, 0, 0, 0], [1, 0, 0, 0, 0, 0]), [1, 1], 13, 8],
  ])(
    'AC-20: %s of 60 show as 5 apart, and that is close',
    (_, lines, last, blue, green) => {
      const result = resultFor([...lines, ['medium', ...last]]);
      expect(totalsOf(result)).toEqual([
        ['Blue', blue],
        ['Green', green],
      ]);
      expect(result.isClose).toBe(true);
      expect(verdictOf(result)).toBe(
        `Blue has ${blue} and Green has ${green}. That is too close to call on points.`,
      );
    },
  );

  test('AC-20: what counts is how far apart the totals show', () => {
    // The most is 6 x 9 + 1 x 3 = 57. 57 is 100 and 54 is 94.7.
    const result = resultFor([
      ...highs(same(6, 3), [3, 3, 3, 3, 3, 2]),
      ['low', 3, 3],
    ]);
    expect(totalsOf(result)).toEqual([
      ['Blue', 100],
      ['Green', 95],
    ]);
    expect(result.isClose).toBe(true);
    // 42 of 45 is 93.3, and 39 of 45 is 86.7: 93 and 87.
    const six = resultFor([
      ...highs(same(4, 3), [3, 3, 3, 2]),
      ['low', 2, 2],
      ['medium', 2, 2],
    ]);
    expect(six.isClose).toBe(false);
    expect(verdictOf(six)).toBe('Blue comes first, 6 ahead of Green.');
  });

  test('exactly the same total is the same place, in the order they were named', () => {
    const result = resultFor([
      ['high', 1, 3, 3],
      ['high', 1, 3, 3],
    ]);
    expect(result.rows.slice(0, 2)).toMatchObject([
      { name: 'Green', total: 100, place: 1 },
      { name: 'Red', total: 100, place: 1 },
    ]);
    expect(result.isClose).toBe(true);
    expect(verdictOf(result)).toBe(
      "Green and Red both have 100. Points can't settle it.",
    );
  });

  test('totals that only show the same keep their own places', () => {
    // The most is 40 x 9 + 1 x 3 = 363. 362 is 99.7.
    const result = resultFor([
      ...Array(40).fill(['high', 3, 3]),
      ['low', 2, 3],
    ]);
    expect(result.rows).toMatchObject([
      { name: 'Green', total: 100, place: 1 },
      { name: 'Blue', total: 100, place: 2 },
    ]);
    expect(verdictOf(result)).toBe(
      "Green and Blue both have 100. Points can't settle it.",
    );
  });

  test('two products with nothing at all are a tie', () => {
    const result = resultFor([['high', 0, 0]]);
    expect(totalsOf(result)).toEqual([
      ['Blue', 0],
      ['Green', 0],
    ]);
    expect(result.isClose).toBe(true);
  });

  test('AC-21: a tie of three or four names them all', () => {
    expect(verdictOf(resultFor([['must', 3, 3, 3]]))).toBe(
      "Blue, Green and Red all have 100. Points can't settle it.",
    );
    // Blue 60 of 60, Green 58 is 97, Red 57 is 95.
    const close = resultFor([
      ...Array(6).fill(['high', 3, 3, 3]),
      ['medium', 3, 2, 3],
      ['low', 3, 3, 3],
      ['low', 3, 3, 2],
    ]);
    expect(verdictOf(close)).toMatch(
      /^Blue has 100, Red has \d+ and Green has \d+\. That is too close to call on points\.$/,
    );
  });

  test('a third that is far behind is not in the tie', () => {
    expect(verdictOf(resultFor([['must', 3, 3, 2]]))).toBe(
      "Blue and Green both have 100. Points can't settle it.",
    );
  });

  test('when the second is far behind, nothing is close', () => {
    // The second and the third have the same total.
    expect(resultFor([['high', 3, 1, 1]]).isClose).toBe(false);
    // Green has the same total as Blue, and fails.
    const fails = resultFor([
      ['must', 3, 1, 2],
      ['high', 1, 3, 0],
    ]);
    // Blue: 12 of 18 is 66.7. Red: 6 of 18 is 33.3.
    expect(fails.isClose).toBe(false);
    expect(verdictOf(fails)).toBe('Blue comes first, 34 ahead of Red.');
  });

  test('a text under "What decides" leaves it close', () => {
    const lines = [['high', 3, 3]];
    const result = resultFor(lines, { tie: 'Blue has a store nearby' });
    expect(result.isClose).toBe(true);
  });
});

describe('R11: the result', () => {
  test.each([
    ['no needs', [], { product1: 'Blue', product2: 'Green' }],
    ['one product', [['must', 3]], {}],
    ['a second name of only spaces', [['must', 3, 3]], { product2: '  ' }],
    [
      'no need that counts',
      [
        ['', 3, 3],
        ['must', 3, ''],
      ],
      {},
    ],
  ])('there is none with %s', (_, lines, fields) => {
    expect(resultFor(lines, fields)).toBeNull();
  });

  test.each([
    ['AC-19: every product fails', [['must', 1, 0]], NOBODY],
    [
      'AC-24: one is left',
      [
        ['must', 3, 1, 0],
        ['high', 0, 3, 3],
      ],
      'Only Blue has every must-have.',
    ],
  ])('%s', (_, lines, words) => {
    const result = resultFor(lines);
    expect(result.isClose).toBe(false);
    expect(verdictOf(result)).toBe(words);
  });

  test('AC-23: without must-haves nobody fails', () => {
    const result = resultFor([['high', 3, 0]]);
    expect(result.hasMusts).toBe(false);
    expect(namesOf(result.ranked)).toEqual(['Blue', 'Green']);
    expect(result.rows.map(({ failed }) => failed)).toEqual([[], []]);
  });
});

describe('R7: the products with columns', () => {
  const cardWith = (parts, fields) => ({
    ...cardOf([], fields),
    needs: [newRow(sheet, 'needs', 'n1', parts)],
  });

  test.each([
    ['none', {}, {}, []],
    ['only spaces', {}, { product1: ' ' }, []],
    [
      'AC-13: two with a name',
      {},
      { product1: 'Blue', product2: 'Green' },
      [
        { number: 1, name: 'Blue' },
        { number: 2, name: 'Green' },
      ],
    ],
    [
      'a score without a name, also a 0',
      { score3: '0' },
      { product1: 'Blue' },
      [
        { number: 1, name: 'Blue' },
        { number: 3, name: 'Product 3' },
      ],
    ],
    [
      'proof without a name',
      { proof1: 'Seen it' },
      { product4: 'Black' },
      [
        { number: 1, name: 'Product 1' },
        { number: 4, name: 'Black' },
      ],
    ],
  ])('%s', (_, parts, fields, products) => {
    expect(shownProducts(cardWith(parts, fields))).toEqual(products);
  });
});

describe('a must-have that is not scored for every product', () => {
  const lines = [['high', 3, 2]];
  const open = (blue, green) => {
    const result = resultFor([...lines, ['must', blue, green]]);
    return result.rows.map(({ name, failed, isOpen }) => [
      name,
      failed.length,
      isOpen,
    ]);
  };

  test('is missed by who scores low, and open for who has no score', () => {
    expect(open(0, '')).toEqual([
      ['Green', 0, true],
      ['Blue', 1, false],
    ]);
  });

  test('is not said to be there', () => {
    expect(verdictOf(resultFor([...lines, ['must', 0, '']]))).toBe(
      "Only Green hasn't missed a must-have so far.",
    );
  });
});
