import { describe, expect, test } from 'vitest';
import { createItem, newRow } from '../../lib/sheet/work.js';
import { findingsOf } from './findings.js';
import { counts, nextStep, openFindings, sheet } from './logic.js';

const GOOD = 'The shop must close at 6';
const VAGUE = 'The shop must be fast';
const NO_NUMBER = 'The shop must answer within the time agreed';
const TWO = 'The shop must pack and send the order';
const NO_ACTOR = 'Password reset by email';
const REASON = 'The law uses this word';

// A list of these requirements, each a text or its parts. Their ids are r1, r2.
const listOf = (...rows) => ({
  ...createItem(sheet, 'a', '2027-05-20T09:00:00.000Z'),
  requirements: rows.map((row, index) =>
    newRow(
      sheet,
      'requirements',
      `r${index + 1}`,
      typeof row === 'string' ? { text: row } : row,
    ),
  ),
});
const statusOf = (...rows) => sheet.status(listOf(...rows));
const kept = (text) => ({ text, keep: REASON });
const goTo = (number) => ({
  action: `Go to requirement ${number}`,
  goTo: { row: `r${number}`, part: 'text' },
});

test('the sheet has the names and limits of the spec', () => {
  expect(sheet).toMatchObject({
    key: 'lists',
    item: 'list',
    items: 'lists',
    untitled: 'Untitled list',
    column: 'list',
    ready: 'Ready',
    tables: {
      requirements: {
        item: 'requirement',
        items: 'requirements',
        limit: 200,
        parts: {
          text: { name: 'requirement', limit: 500 },
          ref: { name: 'reference', limit: 40 },
          keep: { name: 'why it can stay', limit: 240 },
        },
      },
    },
  });
  expect(Object.keys(sheet.tables)).toEqual(['requirements']);
});

describe('R1 and R3: the status and the callout', () => {
  test.each([
    [
      [],
      'Add a requirement',
      {
        message: 'What does it have to do?',
        action: 'Add a requirement',
        goTo: 'requirements',
      },
    ],
    [
      [GOOD, ''],
      'Write every requirement',
      {
        message: 'Requirement 2 is empty. What does it have to do?',
        ...goTo(2),
      },
    ],
    [
      ['  ', GOOD],
      'Write every requirement',
      {
        message: 'Requirement 1 is empty. What does it have to do?',
        ...goTo(1),
      },
    ],
    [
      [GOOD, NO_ACTOR],
      'Say who does it',
      {
        message:
          'Requirement 2 does not say who does it. Who, or which system?',
        ...goTo(2),
      },
    ],
    [
      [GOOD, TWO],
      'Split two needs',
      {
        message:
          'Requirement 2 holds two needs. If only one of them works, is it done?',
        ...goTo(2),
      },
    ],
    [
      [GOOD, NO_NUMBER],
      'Add a number',
      {
        message: 'Requirement 2 says "within" without a number. How much?',
        ...goTo(2),
      },
    ],
    [
      [GOOD, VAGUE],
      'Replace vague words',
      {
        message: 'Requirement 2 says "fast". How would you measure it?',
        ...goTo(2),
      },
    ],
    [
      [GOOD, 'The till must close at 6', 'The shop must open at 6', GOOD],
      'Take out the one that is there twice',
      {
        message: 'Requirements 1 and 4 say the same. Which one stays?',
        ...goTo(4),
      },
    ],
    [[GOOD], 'Ready', null],
  ])('%j: %s', (rows, status, next) => {
    expect(statusOf(...rows)).toBe(status);
    expect(nextStep(listOf(...rows))).toEqual(next);
  });

  test('AC-26: the first status that fits wins, wherever it is in the table', () => {
    const rows = [GOOD, GOOD, VAGUE, NO_NUMBER, TWO, NO_ACTOR, ''];
    const statuses = [];
    // Each time the last one is taken out.
    for (let left = rows.length; left > 0; left -= 1) {
      statuses.push(statusOf(...rows.slice(0, left)));
    }
    expect(statuses).toEqual([
      'Write every requirement',
      'Say who does it',
      'Split two needs',
      'Add a number',
      'Replace vague words',
      'Take out the one that is there twice',
      'Ready',
    ]);
  });

  test('AC-26: a reason closes them one by one', () => {
    const rows = [VAGUE, NO_NUMBER, TWO, NO_ACTOR];
    const statuses = [4, 3, 2, 1, 0].map((open) =>
      statusOf(...rows.slice(0, open), ...rows.slice(open).map(kept)),
    );
    expect(statuses).toEqual([
      'Say who does it',
      'Split two needs',
      'Add a number',
      'Replace vague words',
      'Ready',
    ]);
  });

  test('a requirement that is kept is passed over', () => {
    expect(nextStep(listOf(kept(VAGUE), 'The till must be easy'))).toEqual({
      message: 'Requirement 2 says "easy". How would you measure it?',
      ...goTo(2),
    });
  });

  test('a reason does not stand in for the text', () => {
    expect(statusOf(kept(''))).toBe('Write every requirement');
  });

  test.each([
    'the SHOP must close at 6',
    '  The shop  must close at 6 ',
    'The shop must\nclose at 6',
  ])('AC-27: %j is the same text', (text) => {
    expect(statusOf(GOOD, text)).toBe('Take out the one that is there twice');
  });

  test('AC-27: a reason does not make the same text fine', () => {
    expect(statusOf(kept(GOOD), kept(GOOD))).toBe(
      'Take out the one that is there twice',
    );
  });

  test('AC-28: other texts with the same reference are ready', () => {
    const list = listOf(
      { text: GOOD, ref: 'REQ-1' },
      { text: 'The shop must close at 7', ref: 'REQ-1' },
    );
    expect(sheet.status(list)).toBe('Ready');
    expect(nextStep(list)).toBeNull();
  });
});

describe('R12: a reason to stay', () => {
  const requirement = (text, keep) => ({ id: 'r1', text, ref: '', keep });

  test.each(['', '   ', '\n'])(
    'AC-25: with %j as the reason, findings count',
    (keep) => {
      expect(openFindings(requirement(VAGUE, keep))).toEqual([
        { kind: 'vague', words: 'fast', places: [[17, 21]] },
      ]);
      expect(statusOf({ text: VAGUE, keep })).toBe('Replace vague words');
    },
  );

  test('AC-24: a reason closes every finding, and they can still be found', () => {
    const text = 'It must be fast';
    expect(openFindings(requirement(text, ''))).toHaveLength(2);
    expect(openFindings(requirement(text, 'x'))).toEqual([]);
    expect(findingsOf(text)).toHaveLength(2);
  });

  test('without findings or text there is nothing to close', () => {
    expect(openFindings(requirement(GOOD, ''))).toEqual([]);
    expect(openFindings(requirement(GOOD, REASON))).toEqual([]);
    expect(openFindings(requirement(' ', ''))).toEqual([]);
  });
});

describe('R4: the counts', () => {
  const words = (...rows) =>
    counts(listOf(...rows)).map((one) => `${one.count} ${one.words}`);

  test('each has an id, a number and words', () => {
    expect(counts(listOf(GOOD))).toEqual([
      { id: 'all', count: 1, words: 'requirement' },
      { id: 'toChange', count: 0, words: 'to change' },
      { id: 'kept', count: 0, words: 'kept' },
    ]);
  });

  test('zero is still shown', () => {
    expect(words()).toEqual(['0 requirements', '0 to change', '0 kept']);
  });

  test('requirements count, not findings', () => {
    expect(
      words('It must be fast', NO_NUMBER, kept(TWO), GOOD, '', {
        text: VAGUE,
        keep: ' ',
      }),
    ).toEqual(['6 requirements', '3 to change', '1 kept']);
  });
});
