import { describe, expect, test } from 'vitest';
import { createItem, newRow } from '../../lib/sheet/work.js';
import { sheet } from './logic.js';
import {
  aboutCost,
  costRows,
  matterLines,
  NOT_IN_IT,
  toTable,
} from './says.js';

const same = (text) => [text, text, text];

// One use is (2,000 x 2 + 500 x 8) / 1,000,000 = 0.008.
const estimate = (fields = {}, amounts = {}) => ({
  ...createItem(sheet, 'i1', '2027-01-01T00:00:00.000Z'),
  pay: 'tokens',
  unit: 'tokens',
  several: 'no',
  currency: 'USD',
  priceIn: '2.00',
  priceOut: '8.00',
  hour: '40',
  checked: '10',
  ...fields,
  amounts: Object.entries({
    people: ['500', '1,000', '3,000'],
    uses: ['1', '1.5', '3'],
    in: same('500'),
    out: same('500'),
    instructions: same('1,500'),
    cached: same('0'),
    again: same('0'),
    minutes: same('4'),
    ...amounts,
  }).map(([what, [low, likely, high]], nr) =>
    newRow(sheet, 'amounts', `a${nr + 1}`, { what, low, likely, high }),
  ),
});
// The numbers of R9: F = 800, I = 400, O = 300 and R = 600.
const inSteps = (steps, fields, amounts) =>
  estimate(
    { several: 'yes', ...fields },
    {
      instructions: same('800'),
      in: same('400'),
      out: same('300'),
      added: same('600'),
      steps: same(steps),
      ...amounts,
    },
  );
const ROWS = [
  ['0.008', '0.008', '0.008'],
  // 500 x 1, 1,000 x 1.5 and 3,000 x 3 uses
  ['4.00', '12.00', '72.00'],
  // Each x 10 percent x 4 / 60 x 40
  ['133.33', '400.00', '2,400.00'],
  ['137.33', '412.00', '2,472.00'],
  ['1,648.00', '4,944.00', '29,664.00'],
];

describe('R10: the cost', () => {
  test('one use, a month, the time to check, together and a year', () => {
    const rows = costRows(estimate());
    expect(rows.map(([, ...numbers]) => numbers)).toEqual(ROWS);
    const names = rows.map(([name]) => name);
    [/use/i, /AI.*month/, /check.*month/, /month/, /year.*12 months/].forEach(
      (words, nr) => expect(names[nr]).toMatch(words),
    );
  });

  test('for each person there is no cost of one use', () => {
    const item = estimate({ pay: 'person', pricePerson: '25' });
    // 500, 1,000 and 3,000 people x 25
    expect(costRows(item).map(([, ...numbers]) => numbers)).toEqual([
      ['12,500.00', '25,000.00', '75,000.00'],
      ROWS[2],
      ['12,633.33', '25,400.00', '77,400.00'],
      ['151,600.00', '304,800.00', '928,800.00'],
    ]);
  });

  test('the table to copy has the currency, low, likely and high on top', () => {
    const lines = toTable(estimate({ currency: ' EUR' })).split('\n');
    expect(lines).toHaveLength(7);
    expect(lines[0]).toBe('| EUR | Low | Likely | High |');
    expect(lines[5]).toContain('| 137.33 | 412.00 | 2,472.00 |');
  });
});

describe('R9: more steps cost more than single uses', () => {
  const said = (item) =>
    aboutCost(item).filter((words) => words.includes('single uses'));

  test('the number is the one of this estimate', () => {
    expect(said(inSteps('10'))).toEqual([
      expect.stringContaining(
        '10 steps cost 2.7 times as much as 10 single uses',
      ),
    ]);
    // 2 single uses are 2 x (1,200 x 2 + 300 x 8) = 9,600, and 2 steps
    // 3,300 x 2 + 600 x 8 = 11,400
    expect(said(inSteps('2'))).toEqual([
      expect.stringContaining(
        '2 steps cost 1.2 times as much as 2 single uses',
      ),
    ]);
  });

  test('the share from the cache is in it', () => {
    // A million tokens in is 1.10 with half of it at 0.20.
    // 52,500 x 1.1 + 3,000 x 8 = 81,750, and 10 x (1,200 x 1.1 + 300 x 8) = 37,200
    const item = inSteps('10', { priceCached: '0.20' }, { cached: same('50') });
    expect(said(item)).toEqual([expect.stringContaining('cost 2.2 times')]);
  });

  test('the line stays away under 1.1', () => {
    // Only what goes in costs something: 1 + (O + R) / (2 x (F + I)).
    const twoSteps = (added) =>
      inSteps(
        '2',
        { priceOut: '0' },
        {
          instructions: same('600'),
          in: same('400'),
          out: same('100'),
          added: same(added),
        },
      );
    expect(said(twoSteps('102'))).toHaveLength(1);
    expect(said(twoSteps('98'))).toEqual([]);
  });

  test('without steps, or when nothing costs anything, there is none', () => {
    expect(said(estimate())).toEqual([]);
    expect(said(inSteps('1'))).toEqual([]);
    expect(said(inSteps('10', { priceIn: '0', priceOut: '0' }))).toEqual([]);
  });
});

describe('R9: the most that can come from the cache', () => {
  const said = (item) =>
    aboutCost(item).filter((words) => words.includes('from the cache'));
  const CACHE = { priceCached: '0.20' };

  test('a share that is higher is named, with the most', () => {
    // (52,500 - 400 - 9 x 900) / 52,500 is 83.8 percent
    expect(said(inSteps('10', CACHE, { cached: same('84') }))).toEqual([
      expect.stringContaining('about 84 percent is the most'),
    ]);
    expect(said(inSteps('10', CACHE, { cached: same('83') }))).toEqual([]);
  });

  test('one of the three that is higher is enough', () => {
    const item = inSteps('10', CACHE, { cached: ['0', '50', '90'] });
    expect(said(item)).toHaveLength(1);
  });

  test('exactly the most is fine', () => {
    // (2,000 - 500) / 2,000
    const at = (share) => estimate(CACHE, { cached: same(share) });
    expect(said(at('75'))).toEqual([]);
    expect(said(at('75.1'))).toEqual([expect.stringContaining('75 percent')]);
  });

  test('it is not said when you pay for each person', () => {
    const item = estimate(
      { pay: 'person', pricePerson: '25' },
      { cached: same('100') },
    );
    expect(said(item)).toEqual([]);
  });
});

test('AC-15: the month with twice as many people', () => {
  const said = aboutCost(estimate()).filter((words) => /twice/i.test(words));
  expect(said).toHaveLength(1);
  expect(said[0]).toContain('2,000');
  // 2 x 412
  expect(said[0]).toContain('USD 824.00');
  expect(said[0]).toContain('with the time to check');
});

describe('AC-12: which guess matters most', () => {
  test('the largest difference is on top, with its two months', () => {
    // One use with the time to check is 0.008 + 0.1 x 4 / 60 x 40 = 0.27466...
    const { lines, under } = matterLines(estimate());
    expect(lines).toEqual([
      // 750 and 4,500 uses
      'People: between USD 206.00 and USD 1,236.00 a month.',
      // 1,000 and 3,000 uses
      'Uses: between USD 274.67 and USD 824.00 a month.',
    ]);
    expect(under).toMatch(/^Find out more about the first one\. /);
    for (const name of ['Goes in', 'Comes out', 'Instructions'])
      expect(under).toContain(`${name}, `);
    expect(under).not.toContain('People');
    expect(under).not.toContain('Steps');
  });

  test('the cheapest month comes first, also for the cache', () => {
    const item = estimate(
      { priceCached: '0.20' },
      {
        people: same('1,000'),
        uses: same('1'),
        cached: ['0', '50', '100'],
        minutes: same('0'),
      },
    );
    // 1,000 x (2,000 x 0.20 + 4,000) and 1,000 x (2,000 x 2 + 4,000), in millionths
    expect(matterLines(item).lines).toEqual([
      'From the cache: between USD 4.40 and USD 8.00 a month.',
    ]);
  });

  test('when every guess has a low and a high, none is named under it', () => {
    const item = estimate(
      { pay: 'person', pricePerson: '25' },
      { minutes: ['1', '4', '6'] },
    );
    expect(matterLines(item).lines).toHaveLength(3);
    expect(matterLines(item).under).toBe('Find out more about the first one.');
  });

  test('without any low and high there is no first one', () => {
    const item = estimate({}, { people: same('1,000'), uses: same('1.5') });
    const { lines, under } = matterLines(item);
    expect(lines).toEqual([]);
    expect(under).not.toContain('first one');
    expect(under).toContain('People, Uses, ');
  });
});

test.each([
  /cache by the hour/,
  /pictures, sound and video/,
  /fees for a search or a tool/,
  /very long texts/,
  /region or speed/,
  /second AI/,
  /own tests/,
  /searching and hosting/,
  /people you didn't plan for/,
  /discounts/,
  /taxes/,
  /costs to build/,
])('R9: what is not in it names %s', (words) => {
  expect(
    NOT_IN_IT.filter((line) => new RegExp(words, 'i').test(line)),
  ).toHaveLength(1);
});
