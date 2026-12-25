import { describe, expect, test } from 'vitest';
import { createItem, newRow } from '../../lib/sheet/work.js';
import { counts, nextStep, sheet } from './logic.js';

const PHONE = {
  text: 'Order by phone',
  when: 'now',
  result: 'People get an answer the same day',
  seen: 'Calls about late orders go from 40 a week to 10',
};
const ONLINE = {
  text: 'Show open times online',
  when: 'next',
  result: 'People pick their own time',
  seen: 'Half of the repairs are booked online',
};
const FEATURE = { ...ONLINE, result: 'Launch the app' };
const NO_NUMBER = { ...ONLINE, seen: 'Happier customers' };
const DATE = { ...ONLINE, when: 'later', text: 'Sell parts in June' };
const REASON = 'The law takes effect that day';

// A roadmap of these items. Their ids are i1, i2.
const roadmapOf = (rows, much = '') => ({
  ...createItem(sheet, 'a', '2027-05-20T09:00:00.000Z'),
  much,
  items: rows.map((row, index) => newRow(sheet, 'items', `i${index + 1}`, row)),
});
const statusOf = (...rows) => sheet.status(roadmapOf(rows));

test('the sheet has the names and limits of the spec', () => {
  expect(sheet).toMatchObject({
    key: 'roadmaps',
    item: 'roadmap',
    items: 'roadmaps',
    untitled: 'Untitled roadmap',
    column: 'roadmap',
    ready: 'Ready',
    fields: { much: { name: 'why so much now', limit: 200 } },
    tables: {
      items: {
        item: 'item',
        items: 'items',
        limit: 50,
        parts: {
          text: { name: 'what you will do', limit: 200 },
          when: {
            name: 'when',
            choices: { now: 'Now', next: 'Next', later: 'Later' },
          },
          result: { name: 'what it changes', limit: 200 },
          seen: { name: 'how you will see it', limit: 200 },
          keep: { name: 'keep it because', limit: 200 },
        },
      },
    },
  });
  expect(Object.keys(sheet.tables)).toEqual(['items']);
});

test('R7: a new item is not under now, next or later', () => {
  expect(newRow(sheet, 'items', 'i1').when).toBe('');
});

describe('R1 and R3: the status and the callout', () => {
  test('a roadmap without items asks for one', () => {
    expect(statusOf()).toBe('Add an item');
    expect(nextStep(roadmapOf([]))).toEqual({
      message: 'What are you working on now?',
      action: 'Add an item',
      goTo: 'items',
    });
  });

  test.each([
    [
      'R1',
      { text: '' },
      'Write every item',
      'Item 2 has no text. What is it?',
      'text',
    ],
    [
      'AC-11',
      { when: '' },
      'Say when',
      'Is "Order by phone" for now, next or later?',
      'when',
    ],
    [
      'AC-11',
      { result: '' },
      'Say what it changes',
      'What will be different for people once "Order by phone" is done?',
      'result',
    ],
    [
      'AC-12',
      { result: 'Launch the app' },
      'Say more than the feature',
      'The result of "Order by phone" starts with "launch". That is the work, not the result. What changes for people when it is done?',
      'result',
    ],
    [
      'AC-13',
      { result: ' order by  PHONE.' },
      'Say more than the feature',
      'The result of "Order by phone" just repeats the item. What changes for people when it is done?',
      'result',
    ],
    [
      'AC-14',
      { seen: '' },
      'Say how you will see it',
      'How will you see that "Order by phone" worked?',
      'seen',
    ],
    [
      'AC-15',
      { seen: 'happier customers' },
      'Add a number',
      'To see if "Order by phone" worked, you wrote "happier customers". How many, or how much?',
      'seen',
    ],
    [
      'AC-16',
      { when: 'later', result: 'People can call us in June' },
      'Take the date out',
      '"Order by phone" is for later, and it says "June". Take it out, or say why it can stay under "Keep it because".',
      'result',
    ],
  ])('%s: with %j it is "%s"', (_, parts, status, message, part) => {
    const roadmap = roadmapOf([ONLINE, { ...PHONE, ...parts }]);
    expect(sheet.status(roadmap)).toBe(status);
    expect(nextStep(roadmap)).toEqual({
      message,
      action: 'Go to item 2',
      goTo: { row: 'i2', part },
    });
  });

  test('AC-13: a result that ends in "is live" is named too', () => {
    const roadmap = roadmapOf([{ ...PHONE, result: 'The app is live' }]);
    expect(sheet.status(roadmap)).toBe('Say more than the feature');
    expect(nextStep(roadmap).message).toBe(
      'The result of "Order by phone" ends with "is live". That is the work, not the result. What changes for people when it is done?',
    );
    expect(nextStep(roadmap).goTo).toEqual({ row: 'i1', part: 'result' });
  });

  test.each([
    ['text', { text: 'Start in June', result: 'Calls stop in July' }, 'June'],
    ['result', { result: 'Calls stop in July', seen: '9 in August' }, 'July'],
    ['seen', { seen: '9 calls in August' }, 'August'],
  ])('AC-16: the first part with a date is gone to: %s', (part, parts, day) => {
    const { message, goTo } = nextStep(
      roadmapOf([{ ...ONLINE, when: 'later', ...parts }]),
    );
    expect(message).toContain(`it says "${day}"`);
    expect(goTo).toEqual({ row: 'i1', part });
  });

  test.each([
    ['text', 'Write every item'],
    ['result', 'Say what it changes'],
    ['seen', 'Say how you will see it'],
  ])('only spaces in %s count as empty', (part, status) => {
    expect(statusOf({ ...PHONE, [part]: '  \n ' })).toBe(status);
  });

  test('the first status that fits wins, wherever it is in the table', () => {
    const rows = [
      PHONE,
      PHONE,
      PHONE,
      PHONE,
      DATE,
      NO_NUMBER,
      { ...ONLINE, seen: '' },
      FEATURE,
      { ...ONLINE, result: '' },
      { ...ONLINE, when: '' },
      { ...ONLINE, text: '' },
    ];
    const statuses = [];
    // Each time the last one is taken out, until three are left.
    for (let left = rows.length; left > 2; left -= 1) {
      statuses.push(statusOf(...rows.slice(0, left)));
    }
    expect(statuses).toEqual([
      'Write every item',
      'Say when',
      'Say what it changes',
      'Say more than the feature',
      'Say how you will see it',
      'Add a number',
      'Take the date out',
      'Do less now',
      'Ready',
    ]);
  });

  test('within a status, the first item with the problem counts', () => {
    expect(
      nextStep(roadmapOf([PHONE, NO_NUMBER, { ...PHONE, seen: 'Smiles' }])),
    ).toMatchObject({
      message:
        'To see if "Show open times online" worked, you wrote "Happier customers". How many, or how much?',
      goTo: { row: 'i2', part: 'seen' },
    });
  });

  test('a complete roadmap is ready, without a callout', () => {
    const roadmap = roadmapOf([PHONE, ONLINE]);
    expect(sheet.status(roadmap)).toBe('Ready');
    expect(nextStep(roadmap)).toBeNull();
  });

  test('nothing under now is fine', () => {
    expect(statusOf(ONLINE)).toBe('Ready');
  });
});

describe('R11: too much now', () => {
  const now = (number) => Array(number).fill(PHONE);

  test('AC-20: four is too much, and the callout says how many', () => {
    expect(statusOf(...now(4))).toBe('Do less now');
    expect(nextStep(roadmapOf([ONLINE, ...now(4)]))).toEqual({
      message:
        'You have 4 things under "Now". Move some to "Next", or say why there are so many.',
      action: 'Go to the reason',
      goTo: { part: 'much' },
    });
    expect(nextStep(roadmapOf(now(5))).message).toBe(
      'You have 5 things under "Now". Move some to "Next", or say why there are so many.',
    );
  });

  test('AC-21, AC-22: a reason or three under "Now" is fine', () => {
    expect(sheet.status(roadmapOf(now(4), 'We have two teams'))).toBe('Ready');
    expect(sheet.status(roadmapOf(now(4), '   '))).toBe('Do less now');
    expect(statusOf(...now(3))).toBe('Ready');
    expect(statusOf(...now(3), ONLINE)).toBe('Ready');
  });

  test('a reason beside the items is not one for so many', () => {
    const kept = now(4).map((item) => ({ ...item, keep: REASON }));
    expect(statusOf(...kept)).toBe('Do less now');
  });
});

describe('R12: a reason to keep it', () => {
  test.each([
    ['Say more than the feature', FEATURE],
    ['Add a number', NO_NUMBER],
    ['Take the date out', DATE],
  ])('AC-18: with a reason it is no longer "%s"', (status, item) => {
    expect(statusOf(item)).toBe(status);
    expect(statusOf({ ...item, keep: '   ' })).toBe(status);
    expect(statusOf({ ...item, keep: REASON })).toBe('Ready');
  });

  test('one reason closes everything found in the item', () => {
    const all = {
      ...DATE,
      result: 'Launch the app',
      seen: 'Happier customers',
    };
    expect(statusOf(all)).toBe('Say more than the feature');
    expect(statusOf({ ...all, keep: REASON })).toBe('Ready');
  });

  test('an item that is kept is passed over', () => {
    expect(
      nextStep(roadmapOf([{ ...FEATURE, keep: REASON }, FEATURE])).goTo,
    ).toEqual({ row: 'i2', part: 'result' });
  });

  test.each([
    ['text', 'Write every item'],
    ['when', 'Say when'],
    ['result', 'Say what it changes'],
    ['seen', 'Say how you will see it'],
  ])('AC-19: a reason does not stand in for %s', (part, status) => {
    expect(statusOf({ ...PHONE, keep: REASON, [part]: '' })).toBe(status);
  });

  test('a reason on an item without findings changes nothing', () => {
    expect(statusOf({ ...PHONE, keep: REASON })).toBe('Ready');
  });
});

describe('R4: the counts', () => {
  const words = (...rows) =>
    counts(roadmapOf(rows)).map((one) => `${one.count} ${one.words}`);

  test('zero is still shown', () => {
    expect(words()).toEqual(['0 now', '0 next', '0 later', '0 to change']);
  });

  test.each([
    ['text', { text: '' }],
    ['result', { result: '' }],
    ['a feature', { result: 'Launch the app' }],
    ['seen', { seen: '' }],
    ['a number', { seen: 'Happier customers' }],
    ['a date', { result: 'Calls stop in June' }],
  ])('each of the statuses 2 to 8 is to change: %s', (_, parts) => {
    expect(words({ ...ONLINE, when: 'later', ...parts })).toEqual([
      '0 now',
      '0 next',
      '1 later',
      '1 to change',
    ]);
  });

  test('an item without a "When" is only in the last number', () => {
    expect(words({ ...PHONE, when: '' })).toEqual([
      '0 now',
      '0 next',
      '0 later',
      '1 to change',
    ]);
  });

  test('items count, not what is missing, and too much now is not to change', () => {
    expect(
      words(
        PHONE,
        PHONE,
        PHONE,
        PHONE,
        { ...FEATURE, seen: 'Smiles' },
        { ...DATE, keep: REASON },
        {},
      ),
      // To change are 5 and 7.
    ).toEqual(['4 now', '1 next', '1 later', '2 to change']);
  });
});
