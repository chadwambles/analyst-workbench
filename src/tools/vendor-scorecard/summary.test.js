import { describe, expect, test } from 'vitest';
import { createItem, newRow } from '../../lib/sheet/work.js';
import { sheet } from './logic.js';
import { summaryPlain, summaryText } from './summary.js';

const OFFLINE = {
  need: 'Works without internet for a day',
  weight: 'must',
  score1: '3',
  proof1: 'Unplugged it on June 3',
  score2: '2',
  proof2: 'Unplugged it on June 4',
};
const TEXTS = {
  need: 'Sends a text the day before',
  weight: 'high',
  score1: '3',
  proof1: 'Got one on my phone',
  score2: '1',
  proof2: 'Texts an hour before, not the day before',
};
const WEEKS = {
  need: 'Shows two weeks on one screen',
  weight: 'low',
  score1: '1',
  proof1: 'One week at a time',
  score2: '3',
  proof2: 'Seen in the demo',
};
const cardOf = (rows, fields = {}) => ({
  ...createItem(sheet, 'mine', '2027-05-20T09:00:00.000Z'),
  title: 'Booking software for the clinic',
  product1: 'Blue',
  product2: 'Green',
  order: 'before',
  ...fields,
  needs: rows.map((row, index) => newRow(sheet, 'needs', `n${index + 1}`, row)),
});
const linesOf = (rows, fields) =>
  summaryPlain(cardOf(rows, fields)).split('\n');

describe('R12: the summary', () => {
  test('AC-25, AC-27: the example of the spec as Markdown', () => {
    // 19 of 21 is 90.5, and 12 of 21 is 57.1.
    expect(summaryText(cardOf([OFFLINE, TEXTS, WEEKS])))
      .toBe(`# Booking software for the clinic

Blue comes first, 33 ahead of Green.

## Totals

- Blue: 90 of 100. Has every must-have.
- Green: 57 of 100. Has every must-have.

## Blue: weak points

- Shows two weeks on one screen: 1, does part of it. One week at a time.

## Green: weak points

- Sends a text the day before: 1, does part of it. Texts an hour before, not the day before.
`);
  });

  test('AC-27: the same as plain text, without marks', () => {
    expect(summaryPlain(cardOf([OFFLINE, TEXTS, WEEKS])).trimEnd())
      .toBe(`Booking software for the clinic

Blue comes first, 33 ahead of Green.

Totals
- Blue: 90 of 100. Has every must-have.
- Green: 57 of 100. Has every must-have.

Blue: weak points
- Shows two weeks on one screen: 1, does part of it. One week at a time.

Green: weak points
- Sends a text the day before: 1, does part of it. Texts an hour before, not the day before.`);
  });

  test('AC-26: a product without a weak point has no heading', () => {
    for (const text of [summaryText, summaryPlain]) {
      const words = text(cardOf([OFFLINE, TEXTS]));
      expect(words).not.toContain('Blue: weak points');
      expect(words).toContain('Green: weak points');
      expect(text(cardOf([OFFLINE]))).not.toContain('weak points');
    }
  });

  test('AC-18: a product that fails says what it fails', () => {
    // The most is 9 + 9 + 9 = 27. Blue: 3 + 0 + 9 = 12. Green: 6 + 6 + 0 = 12.
    const must = { ...OFFLINE, score1: '1', need: 'Works offline' };
    const lines = linesOf([
      must,
      { ...must, need: 'Exports to Excel', score1: '0', proof1: 'No button' },
      { ...TEXTS, score2: '0' },
    ]);
    expect(lines).toEqual(
      expect.arrayContaining([
        'Only Green has every must-have.',
        '- Green: 44 of 100. Has every must-have.',
        '- Blue: 44 of 100. Not in the ranking. Misses: Works offline, Exports to Excel.',
        "- Exports to Excel: 0, doesn't do it. No button.",
        "- Sends a text the day before: 0, doesn't do it. Texts an hour before, not the day before.",
      ]),
    );
  });

  test('a must-have that is not scored yet is said, and nothing without must-haves', () => {
    const open = { ...OFFLINE, need: 'Exports to Excel', score1: '' };
    expect(linesOf([OFFLINE, open])).toEqual(
      expect.arrayContaining([
        '- Blue: 100 of 100. Not every must-have is scored yet.',
        '- Green: 67 of 100. Has every must-have.',
      ]),
    );
    expect(linesOf([TEXTS])).toContain('- Blue: 100 of 100.');
  });

  test('AC-22: it says how many needs do not count yet', () => {
    expect(linesOf([OFFLINE, { ...TEXTS, score1: '' }])).toContain(
      "1 need doesn't count yet. Say how much it matters, and score every product on it.",
    );
    expect(linesOf([OFFLINE]).join('\n')).not.toContain('count yet');
  });

  test('it has what decides when there is something under it', () => {
    const summary = (tie) =>
      summaryPlain(cardOf([{ ...OFFLINE, score2: '3' }], { tie }));
    expect(summary('Blue has a store nearby')).toMatch(
      /Points can't settle it\.[^]*What decides[^]*Blue has a store nearby[^]*Totals/,
    );
    expect(summary('  ')).not.toContain('What decides');
  });

  test('the rule of thumb is not in it', () => {
    expect(summaryPlain(cardOf([OFFLINE]))).not.toContain('rule of thumb');
  });

  test('marks that were typed show as typed', () => {
    const card = cardOf([OFFLINE, { ...TEXTS, need: 'Sends *all* texts' }]);
    expect(summaryText(card)).toContain('\n- Sends \\*all\\* texts: 1,');
    expect(summaryPlain(card)).toContain('\n- Sends *all* texts: 1,');
  });

  test.each([
    ['no needs', [], {}],
    ['one product', [OFFLINE], { product2: ' ' }],
    ['no need that counts', [{ ...OFFLINE, weight: '' }], {}],
  ])('there is none with %s', (_, rows, fields) => {
    expect(summaryText(cardOf(rows, fields))).toBe('');
    expect(summaryPlain(cardOf(rows, fields))).toBe('');
  });
});
