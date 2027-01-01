import * as fc from 'fast-check';
import { describe, expect, test } from 'vitest';
import { createItem } from '../../lib/sheet/work.js';
import { counts, nextStep, sheet, withValues } from './logic.js';

const NOW = '2027-05-20T09:00:00.000Z';
const newColumn = () => createItem(sheet, 'c1', NOW);
const paste = (values, answers = {}) => {
  const first = withValues(newColumn(), values);
  return Object.keys(answers).length > 0
    ? withValues({ ...first, ...answers }, values)
    : first;
};
const NUMBERS = { kind: 'number' };
const DATES = { kind: 'date' };
const shown = (item) =>
  counts(item).map(({ count, words }) => `${count} ${words}`);
const twelve = Array.from({ length: 12 }, (_, nr) => `soon ${nr + 1}`);
const clearDates = (count) =>
  Array.from({ length: count }, (_, nr) => `2027-03-${10 + (nr % 20)}`);

describe('the column', () => {
  test('AC-28: the sheet has the names and limits of the spec', () => {
    expect(sheet).toMatchObject({
      key: 'columns',
      item: 'column',
      items: 'columns',
      untitled: 'Untitled column',
      ready: 'Ready',
      fields: {
        program: { start: 'excel' },
        cell: { start: 'A2' },
        keep: { limit: 200 },
      },
      tables: { reasons: { limit: 20 } },
    });
  });
});

describe('AC-28: each condition of R1, with the callout of R3', () => {
  const TO_QUESTION = /^Go to /;
  test.each([
    [
      'nothing pasted',
      newColumn,
      'Paste a column',
      'Copy the column from your sheet and paste it here. Your values are never saved.',
      /^Go to "Values"$/,
    ],
    [
      'not clear what they are',
      () => paste(['45000', '45001']),
      'Say what they are',
      'Are these dates or numbers?',
      TO_QUESTION,
    ],
    [
      'both orders',
      () => paste(['14/3/2027', '3/14/2027', '3/4/2027'], DATES),
      'Two orders in one column',
      '14/3/2027 has the day first and 3/14/2027 has the month first. No formula can fix this. Ask where the column comes from.',
      /^Go to "What was found"$/,
    ],
    [
      'no proof of the order',
      () => paste(['3/4/2027', '5/6/2027'], DATES),
      'Say which comes first',
      'Is 3/4/2027 March 4 or April 3? Nothing in the column proves it.',
      TO_QUESTION,
    ],
    [
      'no proof of the sign',
      () => paste(['1,234', '5,678'], NUMBERS),
      'Say what the comma means',
      'Is 1,234 one thousand two hundred thirty-four, or a little more than one?',
      TO_QUESTION,
    ],
    [
      'a year of two digits',
      () => paste(['14/3/31', '15/3/31'], DATES),
      'Say which century',
      'Is 3/4/31 in 1931 or in 2031?',
      TO_QUESTION,
    ],
    [
      '12 values left',
      () => paste([...clearDates(200), ...twelve], DATES),
      'Look at what is left',
      '12 values are left as they are. Is that fine? If so, say why.',
      /^Go to "Left as they are"$/,
    ],
  ])('%s', (_, make, status, message, action) => {
    const item = make();
    expect(sheet.status(item)).toBe(status);
    const step = nextStep(item);
    expect(step.message).toBe(message);
    expect(step.action).toMatch(action);
  });

  test('only spaces is nothing pasted', () => {
    expect(sheet.status(paste(['  ', '']))).toBe('Paste a column');
  });
  test('the order is asked before the century', () => {
    const item = paste(['3/4/31', '5/6/31'], DATES);
    expect(sheet.status(item)).toBe('Say which comes first');
    const answered = withValues(
      { ...item, order: 'dmy', orderFrom: 'answer' },
      ['3/4/31', '5/6/31'],
    );
    expect(sheet.status(answered)).toBe('Say which century');
  });
  test('a question comes before what is left', () => {
    const item = paste(['3/4/2027', '5/6/2027', 'soon'], DATES);
    expect(sheet.status(item)).toBe('Say which comes first');
  });
  test('the status needs only what is saved', () => {
    const item = paste([...clearDates(20), 'soon'], DATES);
    const saved = JSON.parse(JSON.stringify(item));
    expect(sheet.status(saved)).toBe('Look at what is left');
    expect(nextStep(saved)).toEqual(nextStep(item));
  });
});

describe('AC-29: ready', () => {
  const expectReady = (item) => {
    expect(sheet.status(item)).toBe('Ready');
    expect(nextStep(item)).toBe(null);
  };
  test.each([
    ['clear dates', clearDates(3), DATES],
    ['dates with proof', ['3/4/2027', '14/3/2027'], DATES],
    ['the same day and month', ['3/3/2027'], DATES],
    ['numbers with proof', ['1,234', '1,5'], NUMBERS],
    ['a heading and empty lines', ['Day', '', '2027-03-04'], DATES],
    [
      'an answer for the order',
      ['3/4/2027', '5/6/2027'],
      { ...DATES, order: 'mdy', orderFrom: 'answer' },
    ],
    [
      'an answer for the sign',
      ['1,234', '5,678'],
      { ...NUMBERS, mark: 'period', markFrom: 'answer' },
    ],
    ['an answer for the century', ['14/3/31'], { ...DATES, years: '2000' }],
  ])('%s', (_, values, answers) => {
    expectReady(paste(values, answers));
  });
  test('a reason closes what is left, and only spaces do not', () => {
    const item = paste([...clearDates(20), 'soon'], DATES);
    expect(sheet.status({ ...item, keep: '   ' })).toBe('Look at what is left');
    expectReady({ ...item, keep: 'Cancelled orders' });
  });
  test('a reason closes a column with both orders', () => {
    const item = paste(['14/3/2027', '3/14/2027', '3/4/2027'], DATES);
    expect(sheet.status({ ...item, keep: ' ' })).toBe(
      'Two orders in one column',
    );
    expectReady({ ...item, keep: 'I asked the owner' });
  });
  test('a reason answers no question', () => {
    const item = paste(['3/4/2027'], DATES);
    expect(sheet.status({ ...item, keep: 'Fine' })).toBe(
      'Say which comes first',
    );
  });
});

describe('AC-28: the counts of R4', () => {
  test('340 values, 328 clean, 12 left', () => {
    const item = paste([...clearDates(328), ...twelve], DATES);
    expect(shown(item)).toEqual(['340 values', '328 clean', '12 left']);
    expect(item).toMatchObject({ total: '340', clean: '328', left: '12' });
  });
  test('zero is still shown', () => {
    expect(shown(newColumn())).toEqual(['0 values', '0 clean', '0 left']);
    expect(shown(paste(clearDates(3), DATES))).toEqual([
      '3 values',
      '3 clean',
      '0 left',
    ]);
  });
  test('empty lines and a heading are not counted', () => {
    const item = paste(['Day', '', '2027-03-04', ' ', '2027-03-05'], DATES);
    expect(shown(item)).toEqual(['2 values', '2 clean', '0 left']);
  });
  test('how many are left for each reason', () => {
    const values = [...clearDates(9), '31/4/2027', '30/2/2027', 'soon'];
    const { reasons, left } = paste(values, DATES);
    expect(left).toBe('3');
    expect(reasons.map(({ count }) => count).sort()).toEqual(['1', '2']);
    expect(new Set(reasons.map(({ id }) => id)).size).toBe(2);
  });
});

describe('AC-8: no value is saved', () => {
  test.each([
    [
      'dates',
      [
        'Secret heading',
        '3/4/2027',
        '14/3/2027',
        '31/4/2027',
        'Jansen 7',
        '=SECRET(1)',
      ],
      DATES,
    ],
    [
      'both orders',
      ['14/3/2027', '3/14/2027', '3/4/2027'],
      { ...DATES, keep: 'I asked' },
    ],
    [
      'numbers',
      ['1,234', '1.234,56', '00123987', '1234567890123456', '58 kg', '$77.10'],
      NUMBERS,
    ],
  ])('%s', (_, values, answers) => {
    const item = paste(values, answers);
    const saved = JSON.stringify(item);
    for (const value of values) expect(saved).not.toContain(value);
    for (const word of ['Secret', 'SECRET', 'Jansen', '2027-03-14', '1234.56'])
      expect(saved).not.toContain(word);
    expect(item.title).toBe('Untitled column');
  });
  test('of any text that is pasted', async () => {
    // Nine signs that nothing else in the work has.
    const secret = fc
      .stringMatching(/^[qxz]{9}$/)
      .map((text) => `${text} 14/3/2027`);
    await fc.assert(
      fc.property(
        fc.array(secret, { minLength: 1, maxLength: 9 }),
        fc.constantFrom('date', 'number'),
        (values, kind) => {
          const saved = JSON.stringify(
            paste(['14/3/2027', ...values], { kind }),
          );
          for (const value of values)
            expect(saved).not.toContain(value.slice(0, 9));
          expect(saved).not.toContain('14/3/2027');
        },
      ),
      { numRuns: 200 },
    );
  });
  test('the choices and how they are known are saved', () => {
    expect(paste(['3/4/2027', '14/3/2027'], DATES)).toMatchObject({
      kind: 'date',
      order: 'dmy',
      orderFrom: 'proof',
    });
    expect(paste(['1,234', '1,5'], NUMBERS)).toMatchObject({
      kind: 'number',
      mark: 'comma',
      markFrom: 'proof',
    });
    expect(
      paste(['3/4/2027'], { ...DATES, order: 'mdy', orderFrom: 'answer' }),
    ).toMatchObject({ order: 'mdy', orderFrom: 'answer' });
  });
  test('the work that is given is not changed', () => {
    const item = Object.freeze(newColumn());
    withValues(item, ['14/3/2027']);
    expect(item).toEqual(newColumn());
  });
});
