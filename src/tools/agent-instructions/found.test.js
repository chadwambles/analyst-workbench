// More of what was found: rule R9 of specs/agent-instructions.md.
import { describe, expect, test } from 'vitest';
import { createItem, newRow } from '../../lib/sheet/work.js';
import { findingsIn, keysAt, keysIn, textsOf } from './findings.js';
import { sheet } from './logic.js';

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
const idsOf = (...given) => findingsIn(setOf(...given)).map(({ id }) => id);
const PASSWORD = 'password: sunflower7';
// In pieces, so that no scanner takes it for a real key.
const KEY = ['AK', 'IA', 'Q3ZK7TWM', '2NB5XH4R'].join('');
const KEY_WORDS =
  'Anybody who gets these instructions can read it. Take it out. If you sent or shared it before, replace it too.';

describe('everything that a finding has', () => {
  test('a stop, in each way', () => {
    const stop = { nr: 1, id: 'stop', at: 'steps', canKeep: false };
    expect(
      findingsIn(
        setOf([
          { step: 'Delete the files ' },
          { step: 'Delete it', undo: 'no' },
          { step: 'Move the stock', undo: 'no' },
          { step: 'Pay the bill', undo: 'agreed', why: 'ok' },
        ]),
      ),
    ).toEqual([
      {
        ...stop,
        row: 's1',
        part: 'Delete the files',
        isQuestion: true,
        words:
          'Does step 1 delete something? If so, say what the agent shows you first.',
      },
      {
        ...stop,
        row: 's2',
        part: 'Delete it',
        isQuestion: false,
        words: 'Step 2 deletes something, and these rules see no stop for it.',
      },
      {
        ...stop,
        row: 's3',
        part: 'Move the stock',
        isQuestion: false,
        words: "Step 3 can't be undone, and these rules see no stop for it.",
      },
      {
        ...stop,
        row: 's4',
        part: 'Pay the bill',
        isQuestion: false,
        words: 'Say what exactly was agreed for step 4, under "Why".',
      },
    ]);
  });
  test('it does not say when', () =>
    expect(
      findingsIn(
        setOf([], { does: 'Writes the report', when: ' Writes the report ' }),
      ),
    ).toEqual([
      {
        nr: 2,
        id: 'when',
        at: 'when',
        row: '',
        part: 'Writes the report',
        canKeep: true,
        words:
          'Many agents decide by this text if they open the skill. Say when, such as: when somebody asks for a weekly report.',
      },
    ]));
  test('a password and a key', () =>
    expect(
      findingsIn(
        setOf([{ step: PASSWORD, check: KEY }, { step: 'Count' }], {
          needs: KEY,
          tools: PASSWORD,
        }),
      ),
    ).toEqual(
      [
        { at: 'needs', row: '', canKeep: false, field: 'needs' },
        { at: 'tools', row: '', canKeep: true, field: 'tools' },
        // A key that can't be kept goes before a word that can.
        { at: 'steps', row: 's1', canKeep: false, field: 'check' },
      ].map((one) => ({
        nr: 6,
        id: 'key',
        part: '',
        words: KEY_WORDS,
        ...one,
      })),
    ));
  test('a key goes before a password, and the first key before the next', () => {
    const fieldOf = (parts) => findingsIn(setOf([parts]))[0].field;
    expect(fieldOf({ step: PASSWORD })).toBe('step');
    expect(fieldOf({ step: KEY, check: KEY })).toBe('step');
    expect(fieldOf({ step: KEY, check: PASSWORD })).toBe('step');
  });
  test('very long', () =>
    expect(findingsIn(setOf([], { example: 'x\n'.repeat(600) }))).toEqual([
      {
        nr: 8,
        id: 'long',
        at: '',
        row: '',
        part: '',
        canKeep: true,
        words:
          "It's long. The standard advises under 500 lines and about 5,000 tokens. Take out what the agent knows already, or move a part to a file of its own by hand.",
      },
    ]));
});

describe('it does not say when: 8 of 10 words', () => {
  const does = 'Writes weekly reports about tickets';
  test.each([
    ['Writes weekly reports about customers', true],
    ['Writes weekly reports customers', false],
    ['Use it for this', false],
    ['Every week writes weekly reports about tickets', false],
  ])('"%s": %s', (when, is) =>
    expect(idsOf([], { does, when }).includes('when')).toBe(is),
  );
});

describe('left to its own judgment', () => {
  const step = 'Delete the files as you see fit';
  const has = (steps, lists) =>
    findingsIn(setOf(steps, lists)).some(({ id }) => id === 'judgment');
  const JUDGED = { step, undo: 'no' };
  const COUNT = { step: 'Show the total in the list' };
  test.each([
    ['no stop', [JUDGED], {}, true],
    [
      'a stop that shows it',
      [{ ...JUDGED, stop: 'Show me the list first' }],
      {},
      false,
    ],
    [
      'a stop that does not',
      [{ ...JUDGED, stop: 'Ask me for a yes' }],
      {},
      true,
    ],
    [
      'its words show it',
      [
        {
          step: `Ask me which ones may go and get my yes, then ${step.toLowerCase()}`,
        },
      ],
      {},
      false,
    ],
    [
      'its words do not',
      [{ step: `Ask me for a yes, then ${step.toLowerCase()}` }],
      {},
      true,
    ],
    [
      'an earlier step shows it',
      [
        { step: 'Count them' },
        { step: 'Show me the list and wait for my yes' },
        JUDGED,
      ],
      {},
      false,
    ],
    [
      'an earlier step does not',
      [COUNT, { step: 'Wait for my yes' }, JUDGED],
      {},
      true,
    ],
    [
      'a moment shows it',
      [JUDGED],
      { stops: ['It is late', 'Ask me which ones before you delete anything'] },
      false,
    ],
    [
      'a moment does not',
      [JUDGED],
      { stops: ['The list is old', 'Before you delete anything'] },
      true,
    ],
    [
      'a limit shows it',
      [JUDGED],
      { nevers: ['Guess', 'Delete anything without my yes on the list'] },
      false,
    ],
    [
      'a limit does not',
      [JUDGED],
      { nevers: ['Show a name', 'Delete anything without my yes'] },
      true,
    ],
    ['it can be undone', [{ step, undo: 'yes', why: 'A copy' }], {}, false],
  ])('%s', (_, steps, lists, is) => expect(has(steps, lists)).toBe(is));
});

test('spaces around a step that nobody can check', () =>
  expect(idsOf([{ step: '  Check everything  ' }])).toEqual(['check']));
test('a limit with a condition is left alone, and the next one is not', () => {
  const steps = [{ step: 'Delete the files', undo: 'nothing' }];
  expect(idsOf(steps, { nevers: ['Delete files over 1 MB'] })).toEqual([]);
  expect(
    idsOf(steps, { nevers: ['Delete files over 1 MB', 'Delete files'] }),
  ).toEqual(['never']);
});

describe('the keys in a text', () => {
  test('nothing', () => {
    expect(keysIn('')).toEqual({ kind: null, words: [] });
    expect(keysIn('  ')).toEqual({ kind: null, words: [] });
    expect(keysIn('Count the tickets')).toEqual({ kind: null, words: [] });
  });
  test('a password can be something else, and a key cannot', () => {
    expect(keysIn(PASSWORD)).toEqual({ kind: 'maybe', words: ['sunflower7'] });
    expect(keysIn(`Use ${KEY}`).kind).toBe('known');
    expect(new Set(keysIn(`Use ${KEY}`).words)).toEqual(new Set([KEY]));
    expect(keysIn('password: ask the user').kind).toBeNull();
    expect(keysIn('password: abc12').kind).toBeNull();
  });
  test('a word of only letters behind "Bearer" is no key', () =>
    expect(keysIn('Bearer abcdefghijklmnopqrst').kind).toBeNull());
  test('at one place only', () => {
    const item = setOf([{ step: PASSWORD, why: 'password: autumn26' }], {
      needs: 'password: winter27',
    });
    expect(keysAt(item, { at: 'steps', row: 's1' })).toBe(
      'sunflower7\nautumn26',
    );
    expect(keysAt(item, { at: 'needs', row: '' })).toBe('winter27');
    expect(keysAt(item, { at: 'tools', row: '' })).toBe('');
    const two = setOf([{ step: PASSWORD }, { step: 'password: autumn26' }]);
    expect(keysAt(two, { at: 'steps', row: 's2' })).toBe('autumn26');
  });
  test('every text of a set is looked at, in the order of the page', () => {
    const item = setOf([{ step: 'Count' }], {
      stops: ['It is late'],
      nevers: ['Guess'],
    });
    expect(
      textsOf(item).map(({ at, row, field }) => `${at} ${row} ${field}`),
    ).toEqual([
      'title  title',
      'name  name',
      'does  does',
      'when  when',
      'whenNot  whenNot',
      'needs  needs',
      'tools  tools',
      'steps s1 step',
      'steps s1 check',
      'steps s1 stop',
      'steps s1 why',
      'nevers n1 never',
      'stops m1 when',
      'result  result',
      'example  example',
    ]);
  });
});
