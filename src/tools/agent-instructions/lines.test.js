// What stands under a step: rules R8 and R9 of specs/agent-instructions.md.
import { describe, expect, test } from 'vitest';
import { createItem, newRow } from '../../lib/sheet/work.js';
import { linesFor } from './lines.js';
import { findingsOf, setReason, sheet } from './logic.js';

const SHOW = 'Show me the list, and wait for my yes';
const DELETE = 'Delete the old tickets';
const setOf = (steps, { stops = [], nevers = [], ...more } = {}) => ({
  ...createItem(sheet, 'i1', '2027-01-01T00:00:00.000Z'),
  ...more,
  steps: steps.map((parts, at) => newRow(sheet, 'steps', `s${at + 1}`, parts)),
  stops: stops.map((when, at) =>
    newRow(sheet, 'stops', `m${at + 1}`, { when }),
  ),
  nevers: nevers.map((never, at) =>
    newRow(sheet, 'nevers', `n${at + 1}`, { never }),
  ),
});
const under = (item, number = 1) => linesFor(item.steps[number - 1], item);
const ask = (words, more) => ({
  part: 'stop',
  ask: words,
  waits: true,
  ...more,
});
const suggested = (words) =>
  ask(`"${words}"`, { answers: [{ words: 'Use this', value: words }] });
const GONE = suggested('Show me the list of what goes, and wait for my yes.');
const OR_SAY = {
  part: 'undo',
  ask: 'Or say:',
  waits: true,
  answers: [
    { words: 'It can be undone', value: 'yes', goTo: 'why' },
    { words: "It can't be undone", value: 'no', goTo: 'stop' },
    { words: 'It changes nothing', value: 'nothing', staysClosed: true },
    { words: 'It was agreed before', value: 'agreed', goTo: 'why' },
  ],
};
const question = (number, does) =>
  ask(
    `Does step ${number} ${does} something? If so, say what the agent shows you first.`,
    { isStrong: true },
  );

describe('a step without a stop', () => {
  test('before there is an answer it asks, suggests a stop, and gives the answers', () => {
    const item = setOf([{ step: DELETE }]);
    expect(under(item)).toEqual([question(1, 'delete'), GONE, OR_SAY]);
  });
  test('only the first one without an answer has the four answers', () => {
    const item = setOf([
      { step: 'Count the tickets' },
      { step: DELETE, undo: 'no' },
      { step: DELETE },
      { step: 'Erase the old drive' },
    ]);
    expect(under(item, 1)).toEqual([]);
    expect(under(item, 2)).toEqual([
      ask(
        'Step 2 deletes the old tickets, and these rules see no stop for it.',
        { isStrong: true },
      ),
      GONE,
    ]);
    expect(under(item, 3)).toEqual([question(3, 'delete'), GONE, OR_SAY]);
    expect(under(item, 4)).toEqual([question(4, 'erase'), GONE]);
  });
  test('a word of the list is not needed when it says that it cannot be undone', () => {
    const item = setOf([{ step: 'Move the stock to the shed', undo: 'no' }]);
    expect(under(item)).toEqual([
      ask("Step 1 can't be undone, and these rules see no stop for it.", {
        isStrong: true,
      }),
      suggested('Show me what you will do, and wait for my yes.'),
    ]);
  });
  test('a stop that is no stop', () => {
    const item = setOf([{ step: DELETE, undo: 'no', stop: 'Be careful' }]);
    expect(under(item)).toEqual([
      ask(
        "That doesn't say what the agent shows you, or that it waits for your yes.",
        { isStrong: true },
      ),
      GONE,
    ]);
  });
  test('agreed before, and not what', () => {
    const item = setOf([{ step: DELETE, undo: 'agreed', why: 'ok' }]);
    expect(under(item)).toEqual([
      ask('What exactly was agreed? Say what it may do, and with what.', {
        isStrong: true,
      }),
    ]);
  });
});

describe('a step that is closed', () => {
  test.each([
    ['it is empty', { step: '   ', undo: 'yes' }],
    ['it does nothing of the list', { step: 'Count the tickets' }],
    ['it has a stop', { step: DELETE, undo: 'no', stop: SHOW }],
    ['it has a stop and no answer', { step: DELETE, stop: SHOW }],
    ['it changes nothing', { step: DELETE, undo: 'nothing' }],
    ['it can be undone, and how', { step: DELETE, undo: 'yes', why: 'A copy' }],
    [
      'it was agreed, and what',
      { step: DELETE, undo: 'agreed', why: 'Only tickets of last year' },
    ],
  ])('nothing stands there when %s', (_, parts) =>
    expect(under(setOf([parts]))).toEqual([]),
  );
  test.each(['', '  '])('"Yes" asks how, with "%s" under "Why"', (why) =>
    expect(under(setOf([{ step: DELETE, undo: 'yes', why }]))).toEqual([
      ask('How can it be undone?'),
    ]),
  );
  test.each(['', 'nothing'])(
    'what is no stop is not in the files, with the answer "%s"',
    (undo) =>
      expect(
        under(setOf([{ step: 'Count the tickets', stop: 'None', undo }])),
      ).toEqual([
        ask(
          'What is under "Stop first" is no stop, so it isn\'t in the files. Put it in the step, if it matters.',
        ),
      ]),
  );
  test('a finding at another step says nothing about this one', () => {
    const item = setOf([
      { step: DELETE },
      { step: 'Count the tickets', stop: 'None' },
    ]);
    expect(under(item, 2)).toHaveLength(1);
    expect(under(item, 2)[0].ask).toContain("isn't in the files");
  });
});

describe('two things in one step', () => {
  const TWO = 'Send the report and delete the old one';
  const BOTH = [
    ask(
      'It has "send" and "delete". Does the stop show you both? If not, make it two steps.',
    ),
  ];
  test('with a stop of its own', () =>
    expect(under(setOf([{ step: TWO, undo: 'no', stop: SHOW }]))).toEqual(
      BOTH,
    ));
  test('with the stop in its words', () =>
    expect(
      under(setOf([{ step: `Ask me for an OK, then ${TWO.toLowerCase()}` }])),
    ).toEqual(BOTH));
  test('with the stop in an earlier step', () =>
    expect(
      under(setOf([{ step: SHOW }, { step: TWO, undo: 'no' }]), 2),
    ).toEqual(BOTH));
  test('with a line that holds for both', () =>
    expect(
      under(
        setOf([{ step: TWO, undo: 'no' }], {
          stops: ["Before anything that can't be undone"],
        }),
      ),
    ).toEqual([ask('The stop for this is under "When to stop and ask".')]));
  test.each([
    { undo: 'nothing' },
    { undo: 'yes', why: 'There is a copy of both' },
  ])('not when it is closed: %o', (parts) =>
    expect(under(setOf([{ step: TWO, stop: SHOW, ...parts }]))).toEqual([]),
  );
  test('two of the same kind are one thing', () =>
    expect(
      under(setOf([{ step: 'Send it and email the list', stop: SHOW }])),
    ).toEqual([]));
});

describe('a stop that stands somewhere else', () => {
  const COUNT = { step: 'Count the tickets' };
  test.each(['', 'no'])('in an earlier step, with the answer "%s"', (undo) =>
    expect(
      under(setOf([COUNT, { step: SHOW }, COUNT, { step: DELETE, undo }]), 4),
    ).toEqual([ask('The stop for this is in step 2. Does it show you this?')]),
  );
  test('in an earlier step, for one without a word of the list', () =>
    expect(
      under(
        setOf([COUNT, { step: SHOW }, { step: 'Move the stock', undo: 'no' }]),
        3,
      ),
    ).toEqual([ask('The stop for this is in step 2.')]));
  test.each([
    [
      { stops: ['Before you delete anything'] },
      'The stop for this is under "When to stop and ask".',
    ],
    [
      { nevers: ['Delete anything without my yes'] },
      'The stop for this is under "What it may never do".',
    ],
  ])('in a list: %o', (lists, words) => {
    expect(under(setOf([{ step: DELETE, undo: 'no' }], lists))).toEqual([
      ask(words),
    ]);
    // It only says so when the visitor said that it can't be undone.
    expect(under(setOf([{ step: DELETE }], lists))).toEqual([]);
  });
});

describe('the names of what else was found', () => {
  const see = (part, name) => ({
    part,
    ask: `${name}. See "What was found".`,
    waits: true,
  });
  test('a step that nobody can check', () =>
    expect(under(setOf([{ step: 'Check everything' }]))).toEqual([
      see('check', 'A step that nobody can check'),
    ]));
  test('text from others, only at its own step', () => {
    const item = setOf([{ step: 'Read the emails' }, { step: 'Count them' }], {
      outside: 'no',
    });
    expect(under(item, 1)).toEqual([see('step', 'Text from others')]);
    expect(under(item, 2)).toEqual([]);
  });
  test('behind the lines about the stop', () => {
    const item = setOf([
      { step: 'Delete the files as you see fit', undo: 'no' },
    ]);
    expect(under(item).map(({ ask: words }) => words)).toEqual([
      'Step 1 deletes the files, and these rules see no stop for it.',
      '"Show me the list of what goes, and wait for my yes."',
      'Left to its own judgment. See "What was found".',
    ]);
  });
  test('one with a reason is not there any more', () => {
    const item = setOf([{ step: 'Check everything' }]);
    const kept = setReason(item, findingsOf(item)[0], 'The list has it');
    expect(under(kept)).toEqual([]);
  });
});
