import { describe, expect, test } from 'vitest';
import { createItem, renameItem } from '../../lib/sheet/work.js';
import { counts, isToLookAgain, nextStep, sheet } from './logic.js';

const NOW = '2027-01-01T00:00:00.000Z';
const fresh = () => createItem(sheet, 'i1', NOW);

const ANSWERS = {
  rule: 'no',
  same: 'no',
  noticed: 'yes',
  cost: 'small',
  data: 'yes',
  tell: 'yes',
  examples: 'yes',
  people: 'no',
};
const DONE = {
  goesIn: 'About 200 emails a day',
  comesOut: 'One of 8 teams',
  ...ANSWERS,
  decision: 'try',
  because: 'A wrong team costs a day, and we can see it',
  who: 'Head of support',
  again: '2027-06-30',
};
const done = (parts = {}) => ({ ...fresh(), ...DONE, ...parts });

const DESCRIBE = [
  'Describe the job',
  'What goes in, and what has to come out? Take one job, not a department.',
  'Go to "What goes in"',
];
const HARM = [
  'Name who checks it',
  'A mistake here can hurt somebody. Who checks the answer before it is used?',
  'Go to "Who checks it"',
];
const PERSON = [
  'Name who checks it',
  'This is about a person. Who checks the answer before it is used?',
  'Go to "Who checks it"',
];
const DECIDE = [
  'Write down the decision',
  "What do you do, and why? The tool doesn't decide for you.",
  'Go to "The decision"',
];
const WHO = [
  'Say who decided',
  'Who made this decision?',
  'Go to "Who decided"',
];
const AGAIN = [
  'Say when to look again',
  'AI and your work both change. When do you look at this again?',
  'Go to "Look at it again on"',
];
const FIRST_QUESTION =
  'Can you write the rule down? "I don\'t know" is an answer too.';

const expectStep = (item, [status, message, action]) => {
  expect(sheet.status(item)).toBe(status);
  expect(nextStep(item)).toMatchObject({ message, action });
};

describe('the sheet', () => {
  test('it has the names of the spec', () => {
    expect(sheet).toMatchObject({
      key: 'jobs',
      untitled: 'Untitled job',
      ready: 'Ready',
    });
  });

  test('AC-1: a new job has no answers and no decision', () => {
    const empty = Object.keys(DONE).map((part) => [part, '']);
    expect(fresh()).toMatchObject({
      title: 'Untitled job',
      ...Object.fromEntries(empty),
    });
  });

  test.each(['', '   '])('AC-5: the title "%s" is untitled again', (title) => {
    expect(renameItem(sheet, done(), title).title).toBe('Untitled job');
  });

  test.each([
    ['goesIn', 400],
    ['comesOut', 400],
    ['often', 120],
    ['now', 400],
    ['pays', 200],
    ['notes', 1000],
    ['checker', 120],
    ['first', 400],
    ['because', 400],
    ['who', 120],
  ])('"%s" has up to %d characters', (part, limit) => {
    expect(sheet.fields[part].limit).toBe(limit);
  });
});

describe('AC-16: the status and the callout', () => {
  test('everything is missing, and is filled in from the top down', () => {
    let item = { ...fresh(), cost: 'harm' };
    const fill = (parts) => {
      item = { ...item, ...parts };
    };
    expectStep(item, DESCRIBE);
    fill({ goesIn: 'Emails', comesOut: 'A team' });
    expect(sheet.status(item)).toBe('Answer the questions');
    expect(nextStep(item).message).toBe(FIRST_QUESTION);
    fill({ ...ANSWERS, cost: 'harm' });
    expectStep(item, HARM);
    fill({ checker: 'The nurse who uses it' });
    expectStep(item, DECIDE);
    fill({ decision: 'ai', because: 'It saves a day' });
    expectStep(item, WHO);
    fill({ who: 'Head of support' });
    expectStep(item, AGAIN);
    fill({ again: '2027-06-30' });
    expect(sheet.status(item)).toBe('Ready');
    expect(nextStep(item)).toBeNull();
  });

  test.each([
    ['nothing goes in', { goesIn: '' }],
    ['only spaces go in', { goesIn: '   ' }],
  ])('%s', (_, parts) => {
    expectStep(done(parts), DESCRIBE);
  });

  test.each(['', '  '])('"%s" comes out', (comesOut) => {
    const item = done({ comesOut });
    expect(sheet.status(item)).toBe('Describe the job');
    expect(nextStep(item).message).toBe(DESCRIBE[1]);
  });

  test.each([
    ['rule', 'Can you write the rule down?'],
    ['same', 'Does the same input always need the same answer?'],
    ['noticed', 'Does somebody see a mistake before it does harm?'],
    ['cost', 'What does a mistake cost?'],
    ['data', 'May this data go to an AI service?'],
    ['tell', 'Can you tell a right answer from a wrong one?'],
    ['examples', 'Do you have examples with the right answer?'],
    ['people', 'Does it decide something about a person'],
  ])('"%s" has no answer', (part, question) => {
    const item = done({ [part]: '' });
    expect(sheet.status(item)).toBe('Answer the questions');
    expect(nextStep(item).message).toContain(question);
  });

  test('the first question without an answer is asked', () => {
    const { message } = nextStep(done({ rule: '', people: '' }));
    expect(message).toBe(FIRST_QUESTION);
  });

  test.each([
    ['nothing is chosen', { decision: '' }],
    ['nothing is chosen, and no reason', { decision: '', because: '' }],
  ])('%s', (_, parts) => {
    expectStep(done(parts), DECIDE);
  });

  test.each(['', '   '])('the reason is "%s"', (because) => {
    const item = done({ because });
    expect(sheet.status(item)).toBe('Write down the decision');
    expect(nextStep(item).message).toBe(DECIDE[1]);
  });

  test.each(['', '   '])('"%s" decided', (who) => {
    expectStep(done({ who }), WHO);
  });

  test('there is no day to look again', () => {
    expectStep(done({ again: '' }), AGAIN);
  });
});

describe('AC-13: a person who checks it', () => {
  test.each(['', '   ', 'the AI', 'The AI', 'nobody', 'the user', 'n/a'])(
    'a mistake can hurt somebody, and "%s" checks it',
    (checker) => {
      expectStep(done({ cost: 'harm', checker }), HARM);
    },
  );

  test.each([
    ['yes', PERSON],
    [
      'unknown',
      [PERSON[0], PERSON[1].replace('This is', 'This may be'), PERSON[2]],
    ],
  ])('about a person: %s', (people, step) => {
    expectStep(done({ people }), step);
    expectStep(done({ people, checker: 'the customer' }), step);
  });

  test('it is asked before the decision', () => {
    expectStep(done({ cost: 'harm', decision: '', because: '' }), HARM);
  });

  test.each([
    ['a role is named', { cost: 'harm', checker: 'The nurse who uses it' }],
    ['a person does it', { cost: 'harm', decision: 'person' }],
    ['it is decided later', { people: 'yes', decision: 'later' }],
    ['a mistake costs money', { cost: 'money' }],
  ])('not needed: %s', (_, parts) => {
    expect(sheet.status(done(parts))).toBe('Ready');
  });
});

describe('AC-14: a decision is written down', () => {
  test.each(['ai', 'try', 'rule', 'person', 'later'])(
    '"%s" is ready, and has no callout',
    (decision) => {
      const item = done({ decision });
      expect(sheet.status(item)).toBe('Ready');
      expect(nextStep(item)).toBeNull();
    },
  );

  test('also when the answers speak against it', () => {
    const item = done({
      rule: 'yes',
      data: 'no',
      tell: 'no',
      examples: 'no',
      decision: 'ai',
    });
    expect(sheet.status(item)).toBe('Ready');
  });
});

test('AC-17: with everything that is needed no callout shows', () => {
  expect(sheet.status(done())).toBe('Ready');
  expect(nextStep(done())).toBeNull();
});

describe('AC-15: the day to look again', () => {
  test.each([
    ['yesterday', '2026-12-31', '2027-01-01', true],
    ['today', '2027-01-01', '2027-01-01', false],
    ['tomorrow', '2027-01-02', '2027-01-01', false],
    ['a year ago', '2026-01-01', '2027-01-01', true],
    ['later in an earlier year', '2026-12-31', '2027-01-02', true],
    ['29 February, on 1 March', '2028-02-29', '2028-03-01', true],
    ['29 February, on the day', '2028-02-29', '2028-02-29', false],
    ['no day', '', '2027-01-01', false],
  ])('%s', (_, again, today, look) => {
    expect(isToLookAgain(done({ again }), today)).toBe(look);
  });

  test('the status is still "Ready"', () => {
    const item = done({ again: '2020-01-01' });
    expect(isToLookAgain(item, '2027-01-01')).toBe(true);
    expect(sheet.status(item)).toBe('Ready');
    expect(nextStep(item)).toBeNull();
  });
});

describe('R4: the counts', () => {
  const shown = (item) =>
    counts(item).map(
      ({ count, words }) => `${count.toLocaleString('en-US')} ${words}`,
    );

  test.each([
    ['a new job', fresh(), ['0 of 8 answered', '0 not known']],
    ['a finished job', done(), ['8 of 8 answered', '0 not known']],
    [
      'two answers are missing and two are not known',
      done({ rule: '', same: '', data: 'unknown', people: 'unknown' }),
      ['6 of 8 answered', '2 not known'],
    ],
  ])('%s', (_, item, words) => {
    expect(shown(item)).toEqual(words);
  });

  test('AC-8: "I don\'t know" counts as an answer', () => {
    const unknown = Object.keys(ANSWERS).map((part) => [part, 'unknown']);
    const item = done(Object.fromEntries(unknown));
    expect(shown(item)).toEqual(['8 of 8 answered', '8 not known']);
    expect(sheet.status(item)).not.toBe('Answer the questions');
  });
});
