import { describe, expect, test } from 'vitest';
import { changeField, changeRow } from '../../lib/sheet/work.js';
import { counts, nextStep, sheet, STATUS } from './logic.js';
import { CAKE, CARD, ONLINE, storyOf } from './testStory.js';

const goToField = (part) => ({ action: `Go to ${part}`, goTo: { part } });
const goToSlice = (number, part) => ({
  action: `Go to slice ${number}`,
  goTo: { row: `s${number}`, part },
});
const addSlice = {
  action: 'Add a slice',
  goTo: { add: 'slices', parts: {} },
};

const ASK_WHO = 'Who is this story for?';
const ASK_WHAT = 'What do they want to do?';
const ASK_WHY = 'Why do they want it? A slice can only be judged by that.';
const layer = (number, text) =>
  `Slice ${number}, "${text}", is a layer. Nobody can do anything with it yet. What could somebody do first?`;
const noText = (number) =>
  `Slice ${number} has no text. What can somebody do with it?`;
const noGain = (number) =>
  `What does somebody get from slice ${number}, when it is the only one that is there?`;
const noWay = (number) =>
  `How did you cut slice ${number}: by path, rule, data, role or step?`;

test('the sheet has the names and limits of the spec', () => {
  expect(sheet).toMatchObject({
    key: 'stories',
    item: 'story',
    items: 'stories',
    untitled: 'Untitled story',
    column: 'title',
    ready: 'Ready',
    fields: {
      who: { name: 'who', limit: 80 },
      what: { name: 'what', limit: 200 },
      why: { name: 'why', limit: 200 },
    },
    tables: {
      slices: {
        item: 'slice',
        items: 'slices',
        limit: 30,
        parts: {
          text: { name: 'slice', limit: 200 },
          by: {
            name: 'cut by',
            choices: {
              path: 'Path',
              rule: 'Rule',
              data: 'Data',
              role: 'Role',
              step: 'Step',
            },
          },
          gives: { name: 'what it gives', limit: 200 },
          who: { name: 'for', limit: 80 },
          keep: { name: 'why it can stay', limit: 240 },
        },
      },
    },
  });
  // The order of the columns in the CSV, and of the choices.
  expect(Object.keys(sheet.fields)).toEqual(['who', 'what', 'why']);
  expect(Object.keys(sheet.tables)).toEqual(['slices']);
  const { parts } = sheet.tables.slices;
  expect(Object.keys(parts)).toEqual(['text', 'by', 'gives', 'who', 'keep']);
  expect(Object.values(parts.by.choices)).toEqual([
    'Path',
    'Rule',
    'Data',
    'Role',
    'Step',
  ]);
});

test('the statuses have the words of the spec', () => {
  expect(Object.values(STATUS).sort()).toEqual(
    [
      'Finish the story',
      'Add a slice',
      'Name every slice',
      'Say it once',
      'Cut it another way',
      'Say what each one gives',
      'Say how you cut it',
      'Cut it again',
      'Ready',
    ].sort(),
  );
});

describe('R1 and R3: the status and the callout', () => {
  test.each([
    [
      'AC-11: nothing filled in',
      storyOf([], { who: '', what: '', why: '' }),
      'Finish the story',
      { message: ASK_WHO, ...goToField('who') },
    ],
    [
      'AC-11: no "What" and no "Why"',
      storyOf([CAKE, CARD], { what: '', why: '' }),
      'Finish the story',
      { message: ASK_WHAT, ...goToField('what') },
    ],
    [
      'AC-11: no "Why"',
      storyOf([CAKE, CARD], { why: '' }),
      'Finish the story',
      { message: ASK_WHY, ...goToField('why') },
    ],
    [
      'only spaces under "Who"',
      storyOf([CAKE, CARD], { who: '   ' }),
      'Finish the story',
      { message: ASK_WHO, ...goToField('who') },
    ],
    [
      'only spaces under "Why"',
      storyOf([CAKE, CARD], { why: '   ' }),
      'Finish the story',
      { message: ASK_WHY, ...goToField('why') },
    ],
    [
      'AC-12: no slices',
      storyOf([]),
      'Add a slice',
      {
        message: 'What is the smallest part that already helps somebody?',
        ...addSlice,
      },
    ],
    [
      'the second slice has no text',
      storyOf([CAKE, ['', 'path', 'It is done'], ['']]),
      'Name every slice',
      { message: noText(2), ...goToSlice(2, 'text') },
    ],
    [
      'a slice of only spaces',
      storyOf([['   ', 'path', 'It is done'], CARD]),
      'Name every slice',
      { message: noText(1), ...goToSlice(1, 'text') },
    ],
    [
      'AC-17: the same text in other letter case',
      storyOf([CARD, CAKE, ['PAY by Card', 'path', 'It is quick']]),
      'Say it once',
      {
        message: 'Slices 1 and 3 are the same. What is the difference?',
        ...goToSlice(3, 'text'),
      },
    ],
    [
      'the same text with other spaces',
      storyOf([CARD, ['  pay  by card ', 'path', 'It is quick']]),
      'Say it once',
      {
        message: 'Slices 1 and 2 are the same. What is the difference?',
        ...goToSlice(2, 'text'),
      },
    ],
    [
      'the same accents in other letter case',
      storyOf([
        ['find a caf\u00e9', 'path', 'I can eat'],
        ['find a CAF\u00c9', 'data', 'I can eat'],
      ]),
      'Say it once',
      {
        message: 'Slices 1 and 2 are the same. What is the difference?',
        ...goToSlice(2, 'text'),
      },
    ],
    [
      'AC-14: "build the database"',
      storyOf([['build the database', 'step', 'It is there'], CARD]),
      'Cut it another way',
      { message: layer(1, 'build the database'), ...goToSlice(1, 'text') },
    ],
    [
      'AC-14: "The API", the first of two layers',
      storyOf([CARD, ['The API', 'step', 'x'], ['deploy it', 'step', 'x']]),
      'Cut it another way',
      { message: layer(2, 'The API'), ...goToSlice(2, 'text') },
    ],
    [
      'AC-55: a layer that has only spaces as its reason',
      storyOf([['build the database', 'step', 'It is there', '', '  '], CARD]),
      'Cut it another way',
      { message: layer(1, 'build the database'), ...goToSlice(1, 'text') },
    ],
    [
      'AC-55: a layer with a reason, and then one without',
      storyOf([
        ['build the database', 'step', 'It is there', '', 'We need it now'],
        ['The API', 'step', 'x'],
      ]),
      'Cut it another way',
      { message: layer(2, 'The API'), ...goToSlice(2, 'text') },
    ],
    [
      'AC-55: a layer with a reason, that gives nothing yet',
      storyOf([['build the database', 'step', '', '', 'We need it now'], CARD]),
      'Say what each one gives',
      { message: noGain(1), ...goToSlice(1, 'gives') },
    ],
    [
      'AC-16: the second slice gives nothing',
      storyOf([CAKE, ['pay by card', 'step', '']]),
      'Say what each one gives',
      { message: noGain(2), ...goToSlice(2, 'gives') },
    ],
    [
      'a slice that gives only spaces',
      storyOf([['pay by card', 'step', '  '], CAKE]),
      'Say what each one gives',
      { message: noGain(1), ...goToSlice(1, 'gives') },
    ],
    [
      'AC-16: the second slice has no way',
      storyOf([CAKE, ['pay by card', '', "I don't need cash"]]),
      'Say how you cut it',
      { message: noWay(2), ...goToSlice(2, 'by') },
    ],
    [
      'AC-18: one slice that is complete',
      storyOf([CARD]),
      'Cut it again',
      {
        message:
          'One slice is not a split. What did you leave out of it? That is the next one.',
        ...addSlice,
      },
    ],
  ])('%s', (_, story, status, next) => {
    expect(sheet.status(story)).toBe(status);
    expect(nextStep(story)).toEqual(next);
  });

  test.each([
    ['AC-18: two slices that are complete', ONLINE],
    [
      'AC-15: slices that only look like a layer',
      storyOf([
        ['make a table reservation', 'path', 'I can sit'],
        ['add a page to my album', 'data', 'I keep it'],
        ['see the status of the server', 'role', 'I know'],
      ]),
    ],
    [
      'AC-55: a layer with a reason to stay',
      storyOf([
        CARD,
        ['build the database', 'step', 'It is there', '', 'We need it now'],
      ]),
    ],
    [
      'slices that are nearly the same',
      storyOf([CARD, ['pay by cards', 'step', 'I can choose']]),
    ],
    [
      'slices cut the same way that give the same',
      storyOf([
        ['pay by card', 'rule', 'It is quick'],
        ['pay by phone', 'rule', 'It is quick'],
      ]),
    ],
    [
      '30 slices, the most',
      storyOf(
        Array.from({ length: 30 }, (_, i) => [`pay ${i} euros`, 'data', 'x']),
      ),
    ],
    [
      'odd text',
      storyOf(
        [
          ['=1+1', 'path', '-5'],
          ['\u{1F680}', 'data', '@home'],
          ['x'.repeat(200), 'step', 'y'.repeat(200)],
        ],
        { who: '+', what: '0', why: '\u00e9' },
      ),
    ],
  ])('is Ready with %s', (_, story) => {
    expect(sheet.status(story)).toBe('Ready');
    expect(nextStep(story)).toBeNull();
  });

  test('the first status that fits wins, whatever comes after it', () => {
    // Each one puts right what the one before it says.
    const steps = [
      storyOf([], { why: '' }),
      storyOf([]),
      storyOf([['build the API'], ['build the api'], ['']]),
      storyOf([['build the API'], ['build the api'], ['pay']]),
      storyOf([['build the API'], ['pay']]),
      storyOf([['pay', '', 'x'], ['go']]),
      storyOf([
        ['pay', 'path', 'x'],
        ['go', '', 'x'],
      ]),
      storyOf([['pay', 'path', 'x']]),
      storyOf([
        ['pay', 'path', 'x'],
        ['go', 'path', 'x'],
      ]),
    ];
    expect(steps.map(sheet.status)).toEqual([
      'Finish the story',
      'Add a slice',
      'Name every slice',
      'Say it once',
      'Cut it another way',
      'Say what each one gives',
      'Say how you cut it',
      'Cut it again',
      'Ready',
    ]);
  });

  test.each([
    ['is a layer', ['build the database'], 'Cut it another way'],
    ['gives nothing', ['pay by card', 'step'], 'Say what each one gives'],
    ['has no way', ['pay by card', '', 'x'], 'Say how you cut it'],
  ])('one slice that %s is told that first', (_, slice, status) => {
    expect(sheet.status(storyOf([slice]))).toBe(status);
  });
});

describe('R4: the counts', () => {
  test.each([
    ['no slices', [], ['0 slices', '0 of 5 ways', '0 give nothing yet']],
    [
      'one slice, still empty',
      [['']],
      ['1 slice', '0 of 5 ways', '1 gives nothing yet'],
    ],
    [
      'one slice that is complete',
      [CARD],
      ['1 slice', '1 of 5 ways', '0 give nothing yet'],
    ],
    [
      'AC-21: slices cut by path and by role',
      [
        ['One', 'path', 'x'],
        ['Two', 'role', '  '],
        ['Three', 'path', ''],
        ['Four', '', 'x'],
      ],
      ['4 slices', '2 of 5 ways', '2 give nothing yet'],
    ],
    [
      'every way',
      ['path', 'rule', 'data', 'role', 'step'].map((by) => [by, by, 'x']),
      ['5 slices', '5 of 5 ways', '0 give nothing yet'],
    ],
  ])('%s', (_, slices, words) => {
    const all = counts(storyOf(slices));
    expect(all.map(({ id }) => id)).toEqual(['slices', 'ways', 'open']);
    expect(all.map(({ count, words: after }) => `${count} ${after}`)).toEqual(
      words,
    );
  });
});

test.each([
  ['who', 80],
  ['what', 200],
  ['why', 200],
])('typing stops at the limit of "%s"', (part, limit) => {
  const next = changeField(sheet, storyOf(), part, 'x'.repeat(limit + 1));
  expect(next[part]).toBe('x'.repeat(limit));
});

test.each(['text', 'gives'])('typing stops at the limit of "%s"', (part) => {
  const long = 'x'.repeat(201);
  const next = changeRow(sheet, ONLINE, 'slices', 's1', part, long);
  expect(next.slices[0][part]).toBe('x'.repeat(200));
});

test('nothing changes the story it is given', () => {
  const story = storyOf([CAKE, ['build the API'], ['']]);
  const before = structuredClone(story);
  sheet.status(story);
  nextStep(story);
  counts(story);
  expect(story).toEqual(before);
});
