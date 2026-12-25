import { describe, expect, test } from 'vitest';
import { createItem, newRow } from '../../lib/sheet/work.js';
import { counts, nextStep, sheet, STATUS } from './logic.js';

const CHECK = {
  assumption: 'Drivers check the app before a shift',
  basis: 'guess',
  harm: 'stop',
  test: 'Send a fake schedule change at 6 a.m., and count who opens it',
  stop: 'Fewer than 8 of 15 open it',
  length: 'day',
};
const PHONE = {
  assumption: 'Drivers have a phone that runs the app',
  basis: 'seen',
  harm: 'stop',
  evidence: '15 of 15 showed theirs',
};
const PLANNERS = {
  assumption: 'Planners stop calling',
  basis: 'told',
  harm: 'change',
  evidence: 'Two of three planners said so',
};
const FACT = { ...CHECK, assumption: 'Drivers of course want this' };
const POLITE = { ...CHECK, test: 'Then ask if they like it' };
const LONG = { ...CHECK, length: 'longer' };
const REASON = 'We went through it with the drivers';

// An idea of these assumptions. Their ids are a1, a2.
const ideaOf = (...rows) => ({
  ...createItem(sheet, 'mine', '2027-05-20T09:00:00.000Z'),
  assumptions: rows.map((row, index) =>
    newRow(sheet, 'assumptions', `a${index + 1}`, row),
  ),
});
const statusOf = (...rows) => sheet.status(ideaOf(...rows));

test('the sheet has the names and limits of the spec', () => {
  expect(sheet).toMatchObject({
    key: 'ideas',
    item: 'idea',
    items: 'ideas',
    untitled: 'Untitled idea',
    column: 'idea',
    ready: 'Ready',
    tables: {
      assumptions: {
        item: 'assumption',
        items: 'assumptions',
        limit: 50,
        parts: {
          assumption: { name: 'what has to be true', limit: 200 },
          basis: {
            name: 'how you know',
            choices: {
              seen: 'We saw it happen',
              told: 'People told us',
              guess: "It's a guess",
            },
          },
          harm: {
            name: "if it's wrong",
            choices: {
              stop: 'The idea fails',
              change: 'We change the plan',
              small: 'Not much happens',
            },
          },
          evidence: { name: 'what you saw or heard', limit: 200 },
          test: { name: 'how to test it', limit: 200 },
          stop: { name: 'stop if', limit: 200 },
          length: {
            name: 'how long it takes',
            choices: {
              day: 'A day or less',
              week: 'A week or less',
              longer: 'Longer',
            },
          },
          keep: { name: 'keep it because', limit: 200 },
        },
      },
    },
  });
  expect(Object.keys(sheet.tables)).toEqual(['assumptions']);
});

test('a new assumption has nothing chosen', () => {
  expect(newRow(sheet, 'assumptions', 'a1')).toMatchObject({
    basis: '',
    harm: '',
    length: '',
  });
});

test('R1: these are all the statuses', () => {
  expect(new Set(Object.values(STATUS))).toEqual(
    new Set([
      'Add an assumption',
      'Write every assumption',
      'Say how you know',
      'Say what you saw or heard',
      'Reword the guess',
      'Say how bad it is',
      'Change the idea',
      'Plan a test',
      'Make a test that can fail',
      'Say when to stop',
      'Say how long it takes',
      'Look for a shorter test',
      'Ready',
    ]),
  );
});

describe('R1 and R3: the status and the callout', () => {
  test('an idea without assumptions asks for one', () => {
    expect(statusOf()).toBe('Add an assumption');
    expect(nextStep(ideaOf())).toEqual({
      message:
        'What has to be true for this idea to work? Think about who has to want it, who has to pay, and what people have to stop doing.',
      action: 'Add an assumption',
      goTo: 'assumptions',
    });
  });

  test.each([
    [
      'AC-11',
      { assumption: '' },
      'Write every assumption',
      'Assumption 2 has no text. What has to be true?',
      'assumption',
    ],
    [
      'AC-11',
      { basis: '' },
      'Say how you know',
      'How do you know "Drivers check the app before a shift"? A guess is a fine answer.',
      'basis',
    ],
    [
      'AC-12',
      { basis: 'seen' },
      'Say what you saw or heard',
      'What did you see or hear about "Drivers check the app before a shift"? If you can\'t say, choose "It\'s a guess".',
      'evidence',
    ],
    [
      'AC-12',
      { basis: 'told' },
      'Say what you saw or heard',
      'What did you see or hear about "Drivers check the app before a shift"? If you can\'t say, choose "It\'s a guess".',
      'evidence',
    ],
    [
      'AC-13',
      { assumption: FACT.assumption },
      'Reword the guess',
      '"Drivers of course want this" is a guess, but "of course" makes it sound like a fact. How would you say it if you weren\'t sure?',
      'assumption',
    ],
    [
      'AC-15',
      { harm: '' },
      'Say how bad it is',
      'What happens to the idea if "Drivers check the app before a shift" is wrong?',
      'harm',
    ],
    [
      'AC-18',
      { basis: 'wrong', evidence: 'Only 3 of 15 opened it' },
      'Change the idea',
      '"Drivers check the app before a shift" turned out wrong. Change the idea so that it no longer depends on this, or say why you go on under "Keep it because".',
      'assumption',
    ],
    [
      'AC-20',
      { test: '' },
      'Plan a test',
      'Test "Drivers check the app before a shift" first. What\'s the quickest way to find out if it\'s wrong?',
      'test',
    ],
    [
      'AC-21',
      { test: POLITE.test },
      'Make a test that can fail',
      'Your test for "Drivers check the app before a shift" can\'t fail, because it says "ask if they like". People are polite. What could you watch them do instead?',
      'test',
    ],
    [
      'AC-22',
      { stop: 'Nothing' },
      'Make a test that can fail',
      'You wrote "Nothing" under "Stop if", so your test for "Drivers check the app before a shift" can\'t fail. What result would make you stop or change the idea?',
      'stop',
    ],
    [
      'AC-22',
      { stop: '' },
      'Say when to stop',
      'What result would make you stop or change the idea? Decide that before you test "Drivers check the app before a shift".',
      'stop',
    ],
    [
      'R1',
      { length: '' },
      'Say how long it takes',
      'How long does it take to test "Drivers check the app before a shift"?',
      'length',
    ],
    [
      'AC-23',
      { length: 'longer' },
      'Look for a shorter test',
      'Your test for "Drivers check the app before a shift" takes longer than a week. What could you find out in a day?',
      'test',
    ],
  ])('%s: with %j it is "%s"', (_, parts, status, message, part) => {
    const idea = ideaOf(PHONE, { ...CHECK, ...parts });
    expect(sheet.status(idea)).toBe(status);
    expect(nextStep(idea)).toEqual({
      message,
      action: 'Go to assumption 2',
      goTo: { row: 'a2', part },
    });
  });

  test.each([
    [CHECK, 'assumption', 'Write every assumption'],
    [PHONE, 'evidence', 'Say what you saw or heard'],
    [CHECK, 'test', 'Plan a test'],
    [CHECK, 'stop', 'Say when to stop'],
  ])('only spaces count as empty: %j without %s', (row, part, status) => {
    expect(statusOf({ ...row, [part]: '  \n ' })).toBe(status);
  });

  test.each([
    ['x'.repeat(60), 'x'.repeat(60)],
    ['x'.repeat(61), `${'x'.repeat(60)}...`],
    ['x'.repeat(200), `${'x'.repeat(60)}...`],
  ])('R7: a long text is cut in the callout: %s', (assumption, shown) => {
    expect(nextStep(ideaOf({ ...CHECK, assumption, harm: '' })).message).toBe(
      `What happens to the idea if "${shown}" is wrong?`,
    );
  });

  test('the first status that fits wins, wherever it is in the table', () => {
    // 3 x 2 = 6 points, so that the one without a test, with 9, is first.
    const told = { ...CHECK, basis: 'told', evidence: 'They said so' };
    const rows = [
      PHONE,
      { ...told, length: 'longer' },
      { ...told, length: '' },
      { ...told, stop: '' },
      { ...told, test: POLITE.test },
      { ...CHECK, test: '', stop: '', length: '' },
      { ...CHECK, basis: 'wrong', evidence: 'Nobody did' },
      { ...CHECK, harm: '' },
      FACT,
      { ...PHONE, evidence: '' },
      { ...CHECK, basis: '' },
      { ...CHECK, assumption: '' },
    ];
    const statuses = [];
    // Each time the last one is taken out.
    for (let left = rows.length; left > 0; left -= 1) {
      statuses.push(statusOf(...rows.slice(0, left)));
    }
    expect(statuses).toEqual([
      'Write every assumption',
      'Say how you know',
      'Say what you saw or heard',
      'Reword the guess',
      'Say how bad it is',
      'Change the idea',
      'Plan a test',
      'Make a test that can fail',
      'Say when to stop',
      'Say how long it takes',
      'Look for a shorter test',
      'Ready',
    ]);
  });

  test('within a status, the first assumption with the problem counts', () => {
    expect(
      nextStep(ideaOf(CHECK, { ...PHONE, harm: '' }, { ...PLANNERS, harm: '' }))
        .goTo,
    ).toEqual({ row: 'a2', part: 'harm' });
  });

  test('AC-20: only the one to test first needs a test', () => {
    const bare = { ...CHECK, test: '', stop: '', length: '' };
    // 2 x 2 = 4 for the planners, and 3 x 3 = 9 for the third.
    expect(nextStep(ideaOf(PHONE, PLANNERS, bare))).toMatchObject({
      action: 'Go to assumption 3',
      goTo: { row: 'a3', part: 'test' },
    });
    expect(statusOf(CHECK, bare, PLANNERS)).toBe('Ready');
    // Of two that are the same, the first one needs it.
    expect(statusOf(bare, CHECK)).toBe('Plan a test');
  });

  test('AC-24: a second one with a test needs the rest too', () => {
    const second = { ...PLANNERS, test: 'Count the calls for a day' };
    expect(statusOf(CHECK, second)).toBe('Say when to stop');
    const stop = 'They call as often';
    expect(statusOf(CHECK, { ...second, stop })).toBe('Say how long it takes');
    expect(statusOf(CHECK, { ...second, stop, length: 'week' })).toBe('Ready');
  });

  test('AC-12: a guess needs nothing under "What you saw or heard"', () => {
    expect(statusOf({ ...CHECK, evidence: '' })).toBe('Ready');
  });

  test('AC-13: the same words are fine for something you saw or were told', () => {
    const told = { ...FACT, basis: 'told', evidence: 'They said so' };
    expect(statusOf(told)).toBe('Ready');
    expect(statusOf({ ...told, basis: 'seen' })).toBe('Ready');
  });

  test('AC-18: nothing needs a test, so it is ready', () => {
    expect(statusOf(PHONE)).toBe('Ready');
    expect(
      statusOf(PHONE, {
        assumption: 'The icon is green',
        basis: 'guess',
        harm: 'small',
      }),
    ).toBe('Ready');
  });

  test.each(['day', 'week'])('AC-23: "%s" is short enough', (length) => {
    expect(statusOf({ ...CHECK, length })).toBe('Ready');
  });

  test('AC-29: a complete idea is ready, without a callout', () => {
    const idea = ideaOf(CHECK, PHONE, PLANNERS);
    expect(sheet.status(idea)).toBe('Ready');
    expect(nextStep(idea)).toBeNull();
  });
});

describe('a reason to keep it', () => {
  test.each([
    ['AC-14', 'Reword the guess', FACT],
    ['R10', 'Make a test that can fail', POLITE],
    ['R10', 'Make a test that can fail', { ...CHECK, stop: 'Nothing' }],
    ['AC-23', 'Look for a shorter test', LONG],
  ])('%s: with a reason it is no longer "%s"', (_, status, row) => {
    expect(statusOf(row)).toBe(status);
    expect(statusOf({ ...row, keep: '   ' })).toBe(status);
    expect(statusOf({ ...row, keep: REASON })).toBe('Ready');
  });

  test('AC-25: one reason closes everything', () => {
    const all = { ...FACT, test: POLITE.test, length: 'longer' };
    expect(statusOf({ ...all, keep: REASON })).toBe('Ready');
  });

  test('a reason closes only its own assumption', () => {
    expect(nextStep(ideaOf({ ...FACT, keep: REASON }, FACT)).goTo).toEqual({
      row: 'a2',
      part: 'assumption',
    });
  });

  test.each([
    ['assumption', 'Write every assumption'],
    ['basis', 'Say how you know'],
    ['harm', 'Say how bad it is'],
    ['test', 'Plan a test'],
    ['stop', 'Say when to stop'],
    ['length', 'Say how long it takes'],
  ])('a reason does not stand in for %s', (part, status) => {
    expect(statusOf({ ...CHECK, keep: REASON, [part]: '' })).toBe(status);
  });
});

describe('R4: the counts', () => {
  const words = (...rows) =>
    counts(ideaOf(...rows)).map((one) => `${one.count} ${one.words}`);

  test('zero is still shown', () => {
    expect(words()).toEqual(['0 assumptions', '0 guesses', '0 to change']);
  });

  test('one is "1 assumption" and "1 guess"', () => {
    expect(words(CHECK)).toEqual(['1 assumption', '1 guess', '0 to change']);
  });

  test.each([
    ['text', { ...CHECK, assumption: '' }],
    ['how you know', { ...CHECK, basis: '' }],
    ['what you saw', { ...PHONE, evidence: '' }],
    ['a fact', FACT],
    ['how bad', { ...CHECK, harm: '' }],
    ['the test', { ...CHECK, test: '' }],
    ["a test that can't fail", POLITE],
    ['when to stop', { ...CHECK, stop: '' }],
    ['how long', { ...CHECK, length: '' }],
    ['a long test', LONG],
  ])('each of the statuses 2 to 11 is to change: %s', (_, row) => {
    expect(words(PHONE, row)[2]).toBe('1 to change');
  });

  test('each assumption counts once, and only one of them misses a test', () => {
    const bare = { ...CHECK, test: '', stop: '', length: '' };
    expect(
      words(
        {},
        bare,
        bare,
        PHONE,
        { ...FACT, stop: '', length: 'longer' },
        { ...FACT, keep: REASON },
      ),
      // To change: the empty one, the first bare one and the first fact.
    ).toEqual(['6 assumptions', '4 guesses', '3 to change']);
  });
});

describe('AC-19 and AC-24: once it is tested', () => {
  const wrong = { ...CHECK, basis: 'wrong', evidence: 'Only 3 of 15 did' };

  test('something that turned out wrong is fine with a reason, or when not much happens', () => {
    expect(sheet.status(ideaOf({ ...wrong, evidence: '' }))).toBe(
      'Say what you saw or heard',
    );
    expect(sheet.status(ideaOf(wrong))).toBe('Change the idea');
    expect(sheet.status(ideaOf({ ...wrong, harm: 'change' }))).toBe(
      'Change the idea',
    );
    expect(sheet.status(ideaOf({ ...wrong, keep: 'We go on' }))).toBe('Ready');
    expect(sheet.status(ideaOf({ ...wrong, harm: 'small' }))).toBe('Ready');
  });

  test('nothing more is asked about the test', () => {
    const over = { test: 'Get feedback', stop: '', length: '' };
    const seen = { ...CHECK, basis: 'seen', evidence: '12 of 15 did' };
    expect(sheet.status(ideaOf({ ...seen, ...over }))).toBe('Ready');
    expect(sheet.status(ideaOf({ ...seen, length: 'longer' }))).toBe('Ready');
  });
});
