import { describe, expect, test } from 'vitest';
import { deleteRows, holdRow, restoreRow } from '../../lib/sheet/work.js';
import { screenWords, withoutPath, withoutPathLine } from './findings.js';
import { counts, nextStep, sheet, STATUS } from './logic.js';
import { casePlain, caseText } from './result.js';
import { caseOf, GIFT, GIFT_COPY, GIFT_PLAIN, DECLINED } from './testCase.js';

const ALL = [
  'Say who it is for',
  'Name the goal',
  'Add a step',
  'Write every step',
  'Say who does it',
  'Leave the screen out',
  'Add a path',
  'Say what else can happen',
  'Say at which step',
  'Say what happens then',
  'Say where it goes',
  'Say what is true after',
  'Ready',
];
const REASON = 'The scanner has only this one button';
const FINE = 'Chooses a gift';
const SCREEN = 'Finds the button';
const NOBODY = { text: 'Pays', who: '' };
const NO_WHEN = { ...DECLINED, when: '' };
const NO_STEP = { ...DECLINED, step: 0 };
const NO_THEN = { ...DECLINED, then: '' };
const NO_END = { ...DECLINED, ends: '', back: 0 };
const NO_BACK = { ...DECLINED, back: 0 };

const statusOf = (...parts) => sheet.status(caseOf(...parts));
const messageOf = (...parts) => nextStep(caseOf(...parts))?.message;
const withPaths = (...paths) => caseOf({}, [FINE, 'Pays'], paths);

test('the sheet has the names, limits and choices of the spec', () => {
  expect(sheet).toMatchObject({
    key: 'cases',
    item: 'use case',
    items: 'use cases',
    untitled: 'Untitled use case',
    column: 'use case',
    ready: 'Ready',
    fields: {
      who: { name: 'who', limit: 80 },
      goal: { name: 'what they want', limit: 200 },
      before: { name: 'what has to be true first', limit: 200 },
      after: { name: 'what is true after', limit: 200 },
      only: { name: 'why nothing else can happen', limit: 200 },
    },
    tables: {
      steps: {
        item: 'step',
        items: 'steps',
        limit: 50,
        parts: {
          text: { name: 'what happens', limit: 200 },
          who: { name: 'who does it', limit: 80 },
          keep: { name: 'keep it because', limit: 200 },
        },
      },
      paths: {
        item: 'path',
        items: 'paths',
        limit: 50,
        parts: {
          when: { name: 'what else can happen', limit: 200 },
          step: { name: 'at step', rowOf: 'steps' },
          then: { name: 'what happens then', limit: 200 },
          ends: {
            name: 'after that',
            choices: {
              back: 'Goes back to a step',
              end: 'It ends there',
            },
          },
          back: { name: 'back to step', rowOf: 'steps' },
        },
      },
    },
  });
});

test('R1: these are all the statuses', () => {
  expect(Object.values(STATUS).sort()).toEqual([...ALL].sort());
});

describe('R1 and R3: the status and the callout', () => {
  const goToStep = (part) => ({
    action: 'Go to step 2',
    goTo: { row: 's2', part },
  });
  const goToPath = (part) => ({
    action: 'Go to path 2',
    goTo: { row: 'p2', part },
  });
  const WHO = {
    message: 'Who wants to get something done?',
    action: 'Go to who',
    goTo: { part: 'who' },
  };
  const GOAL = {
    message: 'What does this person want to get done?',
    action: 'Go to the goal',
    goTo: { part: 'goal' },
  };
  const NO_TEXT = {
    message: 'Step 2 has no text. What happens?',
    ...goToStep('text'),
  };
  const WHO_DOES = {
    message: 'Who does step 2: a person, or the system?',
    ...goToStep('who'),
  };
  const ADD_PATH = {
    message:
      'What else can happen along the way? Go through the steps and ask of each: what could happen instead?',
    action: 'Add a path',
    goTo: 'paths',
  };
  const SAY_WHEN = {
    message: "Path 2 doesn't say what else can happen.",
    ...goToPath('when'),
  };
  const AT_STEP = {
    message: 'At which step does this happen: "The card is declined"?',
    ...goToPath('step'),
  };
  const THEN = {
    message: 'What happens after this: "The card is declined"?',
    ...goToPath('then'),
  };
  const HOW_IT_ENDS = {
    message: 'What is true once it has worked?',
    action: 'Go to "What is true after"',
    goTo: { part: 'after' },
  };

  test.each([
    ['AC-11: nobody', caseOf({ who: '' }), ALL[0], WHO],
    ['who is only spaces', caseOf({ who: '  ' }), ALL[0], WHO],
    ['AC-11: no goal', caseOf({ goal: '' }), ALL[1], GOAL],
    ['a goal of only spaces', caseOf({ goal: '  ' }), ALL[1], GOAL],
    [
      'no steps',
      caseOf({}, [], []),
      ALL[2],
      { message: 'What happens first?', action: 'Add a step', goTo: 'steps' },
    ],
    [
      'AC-12: a step without text',
      caseOf({}, [FINE, { text: '' }]),
      ALL[3],
      NO_TEXT,
    ],
    [
      'a step of only spaces',
      caseOf({}, [FINE, { text: '  ' }]),
      ALL[3],
      NO_TEXT,
    ],
    ['AC-12: nobody does a step', caseOf({}, [FINE, NOBODY]), ALL[4], WHO_DOES],
    [
      'who does it is only spaces',
      caseOf({}, [FINE, { ...NOBODY, who: '  ' }]),
      ALL[4],
      WHO_DOES,
    ],
    [
      'AC-13: a screen detail',
      caseOf({}, [FINE, SCREEN]),
      ALL[5],
      {
        message:
          'Step 2 says "button". What does this step get done, no matter what the screen looks like?',
        ...goToStep('text'),
      },
    ],
    ['AC-16: no other paths', caseOf({}, [FINE], []), ALL[6], ADD_PATH],
    [
      'a reason of only spaces for no other paths',
      caseOf({ only: '  ' }, [FINE], []),
      ALL[6],
      ADD_PATH,
    ],
    [
      'AC-17: no other paths, with a reason',
      caseOf({ only: 'It always works' }, [FINE], []),
      ALL[12],
      null,
    ],
    ['nothing else', withPaths(DECLINED, NO_WHEN), ALL[7], SAY_WHEN],
    [
      'only spaces for what else can happen',
      withPaths(DECLINED, { ...DECLINED, when: '  ' }),
      ALL[7],
      SAY_WHEN,
    ],
    ['AC-18: no step', withPaths(DECLINED, NO_STEP), ALL[8], AT_STEP],
    ['AC-18: nothing happens then', withPaths(DECLINED, NO_THEN), ALL[9], THEN],
    [
      'only spaces for what happens then',
      withPaths(DECLINED, { ...DECLINED, then: '  ' }),
      ALL[9],
      THEN,
    ],
    [
      'nothing after that',
      withPaths(DECLINED, NO_END),
      ALL[10],
      {
        message:
          'Where does path 2 go after that? Back to a step, or does it end there?',
        ...goToPath('ends'),
      },
    ],
    [
      'AC-19: back, and no step',
      withPaths(DECLINED, NO_BACK),
      ALL[10],
      { message: 'Path 2 goes back. To which step?', ...goToPath('back') },
    ],
    [
      'AC-19: it ends there',
      withPaths(DECLINED, { ...NO_BACK, ends: 'end' }),
      ALL[12],
      null,
    ],
    ['nothing true after', caseOf({ after: '' }), ALL[11], HOW_IT_ENDS],
    [
      'only spaces for what is true after',
      caseOf({ after: '  ' }),
      ALL[11],
      HOW_IT_ENDS,
    ],
    ['AC-26: nothing missing', GIFT, ALL[12], null],
  ])('%s', (_, item, status, next) => {
    expect(sheet.status(item)).toBe(status);
    expect(nextStep(item)).toEqual(next);
  });

  test('the first status that fits wins, whatever comes after it', () => {
    const open = { after: '' };
    // Each one puts right what the one before it says.
    const items = [
      caseOf({ ...open, who: '', goal: '' }, [], []),
      caseOf({ ...open, goal: '' }, [], []),
      caseOf(open, [], []),
      caseOf(open, [SCREEN, NOBODY, { text: '' }], []),
      caseOf(open, [SCREEN, NOBODY], []),
      caseOf(open, [SCREEN, 'Pays'], []),
      caseOf(open, [FINE, 'Pays'], []),
      caseOf(open, undefined, [NO_END, NO_THEN, NO_STEP, NO_WHEN]),
      caseOf(open, undefined, [NO_END, NO_THEN, NO_STEP]),
      caseOf(open, undefined, [NO_END, NO_THEN]),
      caseOf(open, undefined, [NO_END]),
      caseOf(open),
      caseOf(),
    ];
    expect(items.map((item) => sheet.status(item))).toEqual(ALL);
  });

  test('the first step or path with the problem counts', () => {
    expect(messageOf({}, [FINE, { text: '' }, { text: '' }])).toBe(
      'Step 2 has no text. What happens?',
    );
    // Both are "Say where it goes".
    expect(messageOf({}, undefined, [NO_BACK, NO_END])).toBe(
      'Path 1 goes back. To which step?',
    );
    expect(messageOf({}, undefined, [NO_END, NO_BACK])).toBe(
      'Where does path 1 go after that? Back to a step, or does it end there?',
    );
  });

  test.each([
    ['x'.repeat(60), 'x'.repeat(60)],
    ['x'.repeat(61), `${'x'.repeat(60)}...`],
  ])('R7: what else can happen is cut at 60: %s', (when, words) => {
    expect(messageOf({}, undefined, [{ ...NO_STEP, when }])).toBe(
      `At which step does this happen: "${words}"?`,
    );
    expect(messageOf({}, undefined, [{ ...NO_THEN, when }])).toBe(
      `What happens after this: "${words}"?`,
    );
  });
});

describe('R8: a screen detail', () => {
  test.each(
    [
      'click, clicks, clicked, double-click, button, buttons, dropdown',
      'drop-down, checkbox, check box, radio button, menu, icon, tab, tabs',
      'scroll, scrolls, scrolling, hover, hovers, swipe, swipes, popup',
      'pop-up, pops up, dialog, modal, text box, textbox, text field',
      'input field, screen, page, pages, left corner, right corner, top left',
      'top right, top of the, bottom of the, blue, green, red, gray, types in',
      'tap, taps, press, presses',
    ].flatMap((line) => line.split(', ')),
  )('"%s" is one, in any letter case', (words) => {
    expect(screenWords(`Then ${words} it`)).toBe(words);
    expect(screenWords(words.toUpperCase())).toBe(words.toUpperCase());
  });

  test.each([
    ['AC-13', 'Clicks the blue button', 'Clicks'],
    ['the first in the text', 'Opens the menu and clicks', 'menu'],
    ['before a dot', 'Finds the button.', 'button'],
    ['in quotes', 'Chooses "Red"', 'Red'],
  ])('%s: "%s" says "%s"', (_, text, words) => {
    expect(screenWords(text)).toBe(words);
  });

  test.each([
    '',
    '   ',
    'Chooses a gift',
    'Pays',
    'Reads the homepage',
    'Sends the ordered gift',
    'Connects over bluetooth',
    'Picks up the tablet',
    'Checks the pressure',
    'Types the address',
    'Gets to the top of a list',
    'Lee el men\u00fa',
    'x'.repeat(200),
  ])('AC-14: "%s" has none', (text) => {
    expect(screenWords(text)).toBe('');
  });

  test('only the main path is looked at', () => {
    const path = { ...DECLINED, when: SCREEN, then: 'Clicks again' };
    expect(statusOf({ goal: SCREEN }, undefined, [path])).toBe('Ready');
  });
});

describe('R10: a reason to keep it', () => {
  test('AC-15: closes a screen detail, and only spaces do not', () => {
    const withKeep = (keep) => statusOf({}, [{ text: SCREEN, keep }, 'Pays']);
    expect(withKeep('  ')).toBe('Leave the screen out');
    expect(withKeep(REASON)).toBe('Ready');
  });

  test('closes its own step only', () => {
    expect(messageOf({}, [{ text: SCREEN, keep: REASON }, 'Taps'])).toMatch(
      /^Step 2 says "Taps"/,
    );
  });

  test('does not stand in for a part that is empty', () => {
    expect(statusOf({}, [{ text: '', keep: REASON }, 'Pays'])).toBe(
      'Write every step',
    );
    expect(
      statusOf({}, [{ text: SCREEN, who: '', keep: REASON }, 'Pays']),
    ).toBe('Say who does it');
  });
});

test('R9: with other paths, a reason for none changes nothing', () => {
  expect(statusOf({ only: 'It always works' })).toBe('Ready');
  expect(statusOf({ only: 'It always works' }, undefined, [NO_THEN])).toBe(
    'Say what happens then',
  );
});

test('AC-20: a deleted step empties what pointed to it, and Undo puts it back', () => {
  const held = holdRow(sheet, GIFT, 'steps', 's3');
  const without = deleteRows(sheet, GIFT, 'steps', ['s3']);
  expect(without.paths).toMatchObject([
    { step: '', back: '' },
    { step: 's2', back: '' },
  ]);
  expect(sheet.status(without)).toBe('Say at which step');
  expect(restoreRow(sheet, without, held)).toEqual(GIFT);
});

describe('R4: the counts', () => {
  test.each([
    [
      'zero still shows',
      caseOf({}, [], []),
      ['0 steps', '0 other paths', '0 to change'],
    ],
    [
      'one is one',
      caseOf({}, [SCREEN], [{ ...NO_THEN, step: 1, back: 1 }]),
      // The step and the path: 1 + 1 = 2
      ['1 step', '1 other path', '2 to change'],
    ],
    [
      'AC-26: nothing to change',
      GIFT,
      ['4 steps', '2 other paths', '0 to change'],
    ],
    [
      'what is about the whole use case does not count',
      caseOf({ who: '', goal: '', after: '' }, [FINE], []),
      ['1 step', '0 other paths', '0 to change'],
    ],
    [
      'each kind counts, and one with more than one problem counts once',
      caseOf(
        {},
        [
          { text: '', who: '' },
          { text: SCREEN, who: '' },
          SCREEN,
          { text: SCREEN, keep: REASON },
          FINE,
        ],
        [{}, NO_WHEN, NO_STEP, NO_THEN, NO_END, NO_BACK, DECLINED],
      ),
      // The first 3 steps and the first 6 paths: 3 + 6 = 9
      ['5 steps', '7 other paths', '9 to change'],
    ],
  ])('%s', (_, item, words) => {
    expect(counts(item).map((one) => `${one.count} ${one.words}`)).toEqual(
      words,
    );
  });
});

describe('R11: the steps where nothing else can happen yet', () => {
  const at = (...steps) =>
    steps.map((step) => ({ ...DECLINED, step, back: 0 }));
  test.each([
    ['AC-22: all but the one with a path', 4, at(2), [1, 3, 4]],
    ['one step is left', 3, at(1, 2, 2), [3]],
    ['a path at no step is at none of them', 2, at(0), [1, 2]],
    ['each step has a path', 2, at(2, 1), []],
    ['there are no other paths', 3, [], []],
    ['there is one step', 1, at(0), []],
    ['there are no steps', 0, at(0), []],
  ])('%s', (_, number, paths, numbers) => {
    expect(withoutPath(caseOf({}, Array(number).fill(FINE), paths))).toEqual(
      numbers,
    );
  });
});

describe('R12: the use case to read', () => {
  const textOf = (...parts) => caseText(caseOf(...parts)).trimEnd();
  const pointOf = (path) => textOf({}, undefined, [path]).split('\n').at(-1);

  test('AC-24, AC-25: as Markdown, and without marks', () => {
    expect(caseText(GIFT).trimEnd()).toBe(GIFT_COPY);
    expect(casePlain(GIFT).trimEnd()).toBe(GIFT_PLAIN);
  });

  test('what is empty is left out, and the numbers stay right', () => {
    const fields = {
      who: ' ',
      goal: '',
      before: 'The customer has an account',
      after: '',
      only: 'It always works.',
    };
    const steps = [{ text: FINE, who: ' ' }, { text: '  ', who: '' }, 'Pays'];
    // There is another path, so the reason for none is left out too.
    expect(textOf(fields, steps, [NO_WHEN])).toBe(`# Mine

- **What has to be true first:** The customer has an account

## Main path

1. Chooses a gift
2. No text yet
3. Customer: Pays`);
  });

  test.each([
    [
      'without a step',
      NO_STEP,
      'The card is declined. The shop asks for another card. Back to step 2.',
    ],
    [
      'without what happens then',
      NO_THEN,
      'At step 2: The card is declined. Back to step 2.',
    ],
    [
      'without what comes after that',
      NO_END,
      'At step 2: The card is declined. The shop asks for another card.',
    ],
    [
      'that goes back, and no step to go to',
      NO_BACK,
      'At step 2: The card is declined. The shop asks for another card.',
    ],
    [
      'that ends there, so a step to go back to does not count',
      { ...DECLINED, ends: 'end' },
      'At step 2: The card is declined. The shop asks for another card. It ends there.',
    ],
    [
      'with ends of its own',
      { ...DECLINED, when: 'No money left?', then: 'The shop waits!' },
      'At step 2: No money left? The shop waits! Back to step 2.',
    ],
    [
      'with a dot already',
      { ...DECLINED, when: 'It fails.', then: 'It stops.' },
      'At step 2: It fails. It stops. Back to step 2.',
    ],
  ])('another path %s', (_, path, words) => {
    expect(pointOf(path)).toBe(`- ${words}`);
  });

  test('without other paths it gives the reason', () => {
    const text = textOf({ only: 'It always works.' }, [FINE], []);
    // Whether this is a point or a line is not in the spec.
    expect(text).toMatch(
      /\n\n## What else can happen\n\n(- )?Nothing\. It always works\.$/,
    );
    expect(textOf({}, [FINE], [])).not.toContain('What else can happen');
  });

  test('without a step that has text there is nothing', () => {
    for (const steps of [[], [{ text: '  ' }]]) {
      expect(caseText(caseOf({}, steps, []))).toBe('');
      expect(casePlain(caseOf({}, steps, []))).toBe('');
    }
  });

  test('marks that were typed show as typed', () => {
    const typed = caseOf({ title: 'Use *it*' }, ['Reads a_b', 'Pays']);
    expect(caseText(typed)).toMatch(/^# Use \\\*it\\\*\n/);
    expect(caseText(typed)).toContain('1. Customer: Reads a\\_b\n');
    expect(casePlain(typed)).toMatch(/^Use \*it\*\n/);
    expect(casePlain(typed)).toContain('1. Customer: Reads a_b\n');
  });
});

test('R11: a path counts for a step when it says what else can happen', () => {
  const steps = ['Chooses', '', 'Pays'];
  const at = (when, step) => ({ ...DECLINED, when, step });
  expect(withoutPath(caseOf({}, steps, [at('No card', 1)]))).toEqual([3]);
  expect(withoutPath(caseOf({}, steps, [at(' ', 1)]))).toEqual([1, 3]);
});

test('R8: a link to reset a password is no screen detail', () => {
  expect(screenWords('Sends a link to reset the password')).toBe('');
  expect(screenWords('Submits the form by clicking Save')).toBe('clicking');
});

test('R11: the line about the steps without another path', () => {
  const line = (count, steps) =>
    withoutPathLine(
      caseOf(
        {},
        Array.from({ length: count }, (_, index) => `Step ${index}`),
        steps.map((step) => ({ ...DECLINED, step, back: 1 })),
      ),
    );
  expect(line(3, [1, 2, 3])).toBe('');
  expect(line(3, [])).toBe('');
  expect(line(3, [1, 3])).toBe(
    "You haven't said what else can happen at this step: 2.",
  );
  expect(line(4, [2])).toBe(
    "You haven't said what else can happen at these steps: 1, 3 and 4.",
  );
});

test('R12: spaces around a text are left out, and a reason gets its end', () => {
  const text = casePlain(
    caseOf({ only: 'It works' }, [{ text: ' Pays ', who: ' Customer ' }], []),
  );
  expect(text).toContain('1. Customer: Pays\n');
  expect(text).toContain('Nothing. It works.\n');
});
