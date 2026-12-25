import { describe, expect, test } from 'vitest';
import { createItem, newRow } from '../../lib/sheet/work.js';
import { counts, nextStep, sheet } from './logic.js';

const TIME = {
  text: 'You can pick your own time',
  kind: 'new',
  who: 'Customers',
};
const CARD = {
  text: 'The old card numbers stop working on June 1',
  kind: 'improved',
  who: 'People with an old card',
  action: 'yes',
  todo: 'Ask for a new card at the desk',
  by: 'June 1',
};
const WORD = { ...TIME, text: 'We refactored the cart' };
const ACTION = { ...TIME, text: 'To pay, you need to choose a bank' };
const REASON = 'Our readers are developers';

// A release with these changes. Their ids are c1, c2.
const releaseOf = (...rows) => ({
  ...createItem(sheet, 'a', '2027-05-20T09:00:00.000Z'),
  changes: rows.map((row, index) =>
    newRow(sheet, 'changes', `c${index + 1}`, row),
  ),
});
const statusOf = (...rows) => sheet.status(releaseOf(...rows));

test('the sheet has the names and limits of the spec', () => {
  expect(sheet).toMatchObject({
    key: 'releases',
    item: 'release',
    items: 'releases',
    untitled: 'Untitled release',
    column: 'release',
    ready: 'Ready',
    fields: {
      day: { name: 'day or version', limit: 40 },
      intro: { name: 'first line', limit: 300 },
    },
    tables: {
      changes: {
        item: 'change',
        items: 'changes',
        limit: 100,
        parts: {
          text: { name: 'change', limit: 300 },
          kind: {
            name: 'kind',
            choices: {
              new: 'New',
              improved: 'Improved',
              fixed: 'Fixed',
              inside: 'Not in the notes',
            },
          },
          who: { name: 'who notices', limit: 100 },
          action: {
            name: 'people need to act',
            choices: { no: 'No', yes: 'Yes' },
          },
          todo: { name: 'what to do', limit: 200 },
          by: { name: 'by when', limit: 60 },
          keep: { name: 'keep it because', limit: 200 },
        },
      },
    },
  });
  expect(Object.keys(sheet.tables)).toEqual(['changes']);
});

test('R7: a new change has no kind, and nobody needs to act', () => {
  expect(newRow(sheet, 'changes', 'c1')).toMatchObject({
    kind: '',
    action: 'no',
  });
});

describe('R1 and R3: the status and the callout', () => {
  test('a release without changes asks for one', () => {
    expect(statusOf()).toBe('Add a change');
    expect(nextStep(releaseOf())).toEqual({
      message: 'What is different after this release?',
      action: 'Add a change',
      goTo: 'changes',
    });
  });

  test.each([
    [
      'R1',
      { text: '' },
      'Write every change',
      'Change 2 has no text. What is different?',
      'text',
    ],
    [
      'AC-11',
      { kind: '' },
      'Choose a kind',
      'Is change 2 new, improved or fixed?',
      'kind',
    ],
    [
      'AC-13',
      { text: 'We refactored the cart' },
      'Use words people know',
      'Change 2 says "refactored". What does a customer notice?',
      'text',
    ],
    ['AC-11', { who: '' }, 'Say who it is for', 'Who notices change 2?', 'who'],
    [
      'AC-18',
      { text: 'To pay, you need to choose a bank', action: 'no' },
      'Does it need action?',
      'Change 2 says "you need to". Do people have to do something?',
      'action',
    ],
    [
      'AC-19',
      { todo: '', by: '' },
      'Say what to do',
      'People need to act on change 2. What exactly do they need to do?',
      'todo',
    ],
    [
      'AC-19',
      { by: '' },
      'Say by when',
      'By when do people need to act on change 2?',
      'by',
    ],
  ])('%s: with %j it is "%s"', (_, parts, status, message, part) => {
    const release = releaseOf(TIME, { ...CARD, ...parts });
    expect(sheet.status(release)).toBe(status);
    expect(nextStep(release)).toEqual({
      message,
      action: 'Go to change 2',
      goTo: { row: 'c2', part },
    });
  });

  test.each([
    ['text', 'Write every change'],
    ['who', 'Say who it is for'],
    ['todo', 'Say what to do'],
    ['by', 'Say by when'],
  ])('only spaces in %s count as empty', (part, status) => {
    expect(statusOf({ ...CARD, [part]: '  \n ' })).toBe(status);
  });

  test('the first status that fits wins, wherever it is in the table', () => {
    const rows = [
      TIME,
      CARD,
      TIME,
      { ...CARD, by: '' },
      { ...CARD, todo: '' },
      ACTION,
      { ...TIME, who: '' },
      WORD,
      { ...TIME, kind: '' },
      { ...TIME, text: '' },
    ];
    const statuses = [];
    // Each time the last one is taken out, until two are left.
    for (let left = rows.length; left > 1; left -= 1) {
      statuses.push(statusOf(...rows.slice(0, left)));
    }
    expect(statuses).toEqual([
      'Write every change',
      'Choose a kind',
      'Use words people know',
      'Say who it is for',
      'Does it need action?',
      'Say what to do',
      'Say by when',
      'Remove the duplicate',
      'Ready',
    ]);
  });

  test('within a status, the first change with the problem counts', () => {
    expect(
      nextStep(releaseOf(TIME, { ...CARD, who: '' }, { ...TIME, who: '' })),
    ).toMatchObject({
      message: 'Who notices change 2?',
      goTo: { row: 'c2', part: 'who' },
    });
  });

  test('the same words twice are named, and the later one is gone to', () => {
    const release = releaseOf(
      TIME,
      CARD,
      { ...TIME, text: 'You can pay online' },
      { ...TIME, text: ' you can PICK  your own time ' },
    );
    expect(sheet.status(release)).toBe('Remove the duplicate');
    expect(nextStep(release)).toEqual({
      message: 'Changes 1 and 4 say the same thing. Which one stays?',
      action: 'Go to change 4',
      goTo: { row: 'c4', part: 'text' },
    });
  });

  test('AC-27: a complete release is ready, without a callout', () => {
    const release = releaseOf(TIME, CARD);
    expect(sheet.status(release)).toBe('Ready');
    expect(nextStep(release)).toBeNull();
  });
});

describe('a change that is not in the notes', () => {
  const INSIDE = {
    text: 'SHOP-214: you need to restart',
    kind: 'inside',
    action: 'yes',
  };

  test('AC-12: nothing is asked about it', () => {
    expect(statusOf(TIME, INSIDE)).toBe('Ready');
    expect(statusOf(TIME, { ...INSIDE, action: 'no' })).toBe('Ready');
  });

  test('it still needs a text, and to be there once', () => {
    expect(statusOf(TIME, { ...INSIDE, text: ' ' })).toBe('Write every change');
    expect(statusOf(TIME, INSIDE, INSIDE)).toBe('Remove the duplicate');
  });

  test('AC-17: with only those there is nothing to tell', () => {
    const release = releaseOf(INSIDE, { ...INSIDE, text: 'Moved the files' });
    expect(sheet.status(release)).toBe('Nothing to tell');
    expect(nextStep(release)).toMatchObject({
      message:
        'Every change is marked "Not in the notes". Is there really nothing people will notice? If so, say why under "Keep it because".',
      action: 'Go to change 1',
      goTo: { row: 'c1' },
    });
    expect(statusOf(INSIDE, { ...INSIDE, text: 'Moved', keep: REASON })).toBe(
      'Ready',
    );
  });
});

describe('R10: a reason to keep it', () => {
  test.each([
    ['Use words people know', WORD],
    ['Does it need action?', ACTION],
  ])('AC-16, AC-18: with a reason it is no longer "%s"', (status, change) => {
    expect(statusOf(change)).toBe(status);
    expect(statusOf({ ...change, keep: '   ' })).toBe(status);
    expect(statusOf({ ...change, keep: REASON })).toBe('Ready');
  });

  test('AC-18: with "Yes" the next thing is what to do', () => {
    expect(statusOf({ ...ACTION, action: 'yes' })).toBe('Say what to do');
  });

  test('a duplicate can stay with a reason beside the second one', () => {
    const kept = { ...TIME, keep: 'It is in two apps' };
    expect(statusOf(TIME, kept)).toBe('Ready');
    expect(statusOf(kept, TIME)).toBe('Remove the duplicate');
  });

  test('a change that is kept is passed over', () => {
    expect(
      nextStep(
        releaseOf(
          { ...WORD, keep: REASON },
          { ...TIME, text: 'A new endpoint' },
        ),
      ).message,
    ).toBe('Change 2 says "endpoint". What does a customer notice?');
  });

  test.each([
    ['text', 'Write every change'],
    ['kind', 'Choose a kind'],
    ['who', 'Say who it is for'],
    ['todo', 'Say what to do'],
    ['by', 'Say by when'],
  ])('a reason does not stand in for %s', (part, status) => {
    expect(statusOf({ ...CARD, keep: REASON, [part]: '' })).toBe(status);
  });
});

describe('R4: the counts', () => {
  const words = (...rows) =>
    counts(releaseOf(...rows)).map((one) => `${one.count} ${one.words}`);

  test('zero is still shown', () => {
    expect(words()).toEqual(['0 changes', '0 in the notes', '0 to change']);
  });

  test('one is "1 change"', () => {
    expect(words(TIME)).toEqual(['1 change', '1 in the notes', '0 to change']);
  });

  test.each([
    ['text', { text: '' }],
    ['kind', { kind: '' }],
    ['a word', { text: WORD.text }],
    ['who', { who: '' }],
    ['action', { text: ACTION.text, action: 'no' }],
    ['what to do', { todo: '' }],
    ['by when', { by: '' }],
  ])('each of the statuses 2 to 8 is to change: %s', (_, parts) => {
    expect(words({ ...CARD, ...parts })[2]).toBe('1 to change');
  });

  test('changes count, not what is missing, and the second of a pair is to change', () => {
    expect(
      words(
        TIME,
        TIME,
        { ...WORD, who: '' },
        { ...ACTION, keep: REASON },
        { text: 'SHOP-214: moved the files', kind: 'inside' },
        { text: 'You can pay online' },
      ),
      // In the notes are 1 to 4. To change are 2, 3 and 6.
    ).toEqual(['6 changes', '4 in the notes', '3 to change']);
  });
});
