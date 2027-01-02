import { describe, expect, test } from 'vitest';
import { createItem, newRow } from '../../lib/sheet/work.js';
import { findingsIn } from './findings.js';
import { counts, findingsOf, setReason, sheet } from './logic.js';
import {
  agentsFile,
  canMake,
  instructions,
  readMade,
  skillFile,
} from './make.js';

const NOW = '2027-01-01T00:00:00.000Z';
const STOP = 'Show me what you chose and who gets it, and wait for my yes';

const rows = (table, list) =>
  list.map((parts, index) =>
    newRow(sheet, table, `${table}-${index + 1}`, parts),
  );
// Ready to try, with nothing found, but for what it is given.
const done = ({ steps, nevers = [], stops = [], ...fields } = {}) => ({
  ...createItem(sheet, 'i1', NOW),
  title: 'Weekly report',
  name: 'weekly-report',
  does: 'Writes the weekly report of the support team.',
  when: 'When somebody asks for the numbers, or on Friday.',
  outside: 'yes',
  result: 'One page with 3 numbers.',
  ...fields,
  steps: rows('steps', steps ?? [{ step: 'Count the tickets by kind' }]),
  nevers: rows(
    'nevers',
    nevers.map((never) => ({ never })),
  ),
  stops: rows(
    'stops',
    stops.map((when) => ({ when })),
  ),
});
const found = (item, id) => findingsIn(item).filter((one) => one.id === id);

// Made of pieces, so that no scanner takes one for a real key.
const KEYS = {
  aws: ['AK', 'IA', 'Q3ZK7TWM', '2NB5XH4R'].join(''),
  github: ['gh', 'p_', 'a8Kd02LmQx7Rt5Vz', 'B3nW9cYe4Hj6Pu1SgFoT'].join(''),
  stripe: ['sk', '_li', 've_', '51Hq8ZtR2mWx', 'Vb7NcK4dLpYs'].join(''),
  block: ['-----BEGIN ', 'RSA PRIV', 'ATE KEY-----'].join(''),
};
const KEY_WORDS =
  'Anybody who gets these instructions can read it. Take it out. If you sent or shared it before, replace it too.';

test('AC-11: nothing is found in one that is finished', () => {
  expect(findingsIn(done())).toEqual([]);
  expect(sheet.status(done())).toBe('Ready to try');
});

describe('finding 1: no stop before something that cannot be undone', () => {
  const four = (parts) =>
    done({
      steps: [
        { step: 'Count the tickets by kind' },
        { step: 'Add up the counts' },
        { step: 'Write the report' },
        parts,
      ],
    });

  test('with "No" it says so', () => {
    const [one, ...others] = findingsIn(
      four({ step: 'Send an email to the customer', undo: 'no' }),
    );
    expect(one).toMatchObject({
      nr: 1,
      id: 'stop',
      at: 'steps',
      row: 'steps-4',
      words: 'Step 4 sends an email, and these rules see no stop for it.',
      canKeep: false,
    });
    expect(one.isQuestion).not.toBe(true);
    expect(others).toEqual([]);
  });

  test.each([
    [
      'Send an email to the customer',
      'Does step 4 send something? If so, say what the agent shows you first.',
    ],
    [
      'Delete the old tickets',
      'Does step 4 delete something? If so, say what the agent shows you first.',
    ],
  ])('without an answer it asks: "%s"', (step, words) => {
    expect(findingsIn(four({ step }))).toMatchObject([
      { nr: 1, id: 'stop', row: 'steps-4', words, isQuestion: true },
    ]);
  });

  test.each([
    ['there is a stop', { undo: 'no', stop: STOP }],
    ['it can be undone, and how', { undo: 'yes', why: 'Take it back' }],
    ['it changes nothing', { undo: 'nothing' }],
    ['it was agreed', { undo: 'agreed', why: 'It goes to me only' }],
  ])('closed: %s', (_, parts) => {
    const item = four({ step: 'Send an email to the customer', ...parts });
    const open = findingsOf(item).filter(({ isKept }) => !isKept);
    expect(open).toEqual([]);
  });
});

describe('finding 2: it does not say when', () => {
  const WORDS =
    'Many agents decide by this text if they open the skill. Say when, such as: when somebody asks for a weekly report.';
  // 10 words, without small ones.
  const TEN =
    'Counts open tickets, groups customers, checks totals, writes weekly summary';

  test.each([
    [
      'the same text',
      'Writes the weekly report of the support team.',
      'Writes the weekly report of the support team.',
    ],
    [
      'only a small word and the letter case differ',
      'Writes the weekly report of the support team.',
      'writes a weekly report for the support team',
    ],
    [
      '8 of 10 words are the same',
      TEN,
      'Counts open tickets, groups customers, checks totals, draws monthly summary',
    ],
  ])('flagged: %s', (_, does, when) => {
    expect(found(done({ does, when }), 'when')).toMatchObject([
      { nr: 2, at: 'when', row: '', words: WORDS, canKeep: true },
    ]);
  });

  test.each([
    [
      'it names a moment',
      'Writes the weekly report of the support team.',
      'When somebody asks for the numbers, or on Friday.',
    ],
    [
      '7 of 10 words are the same',
      TEN,
      'Counts open tickets, groups customers, checks totals, draws monthly chart',
    ],
    ['it is empty', 'Writes the weekly report.', ''],
  ])('left alone: %s', (_, does, when) => {
    expect(found(done({ does, when }), 'when')).toEqual([]);
  });
});

describe('finding 3: left to its own judgment', () => {
  const WORDS = 'Say what to choose, or when to ask.';

  test.each([
    'Use your judgment and delete the old files',
    'Delete the old files as you see fit',
    'Refund the customer if appropriate',
    'Open the complaint and handle it',
    'Send a reminder when needed',
    'Cancel the order if necessary',
  ])('flagged: "%s"', (step) => {
    const item = done({ steps: [{ step, undo: 'no' }] });
    expect(found(item, 'judgment')).toMatchObject([
      { nr: 3, at: 'steps', row: 'steps-1', words: WORDS, canKeep: true },
    ]);
  });

  test.each([
    [
      'a stop shows the choice',
      {
        step: 'Delete the old files as you see fit',
        undo: 'no',
        stop: 'Show me which files you chose, and wait for my yes',
      },
    ],
    [
      'it is denied',
      {
        step: "Don't use your judgment, delete only the files of 2020",
        undo: 'no',
      },
    ],
    [
      'it says what it depends on',
      {
        step: 'Delete the old files if necessary, that is when the disk is over 90% full',
        undo: 'no',
      },
    ],
    ['it changes nothing', { step: 'Sort the rows as you see fit' }],
    ['nothing is left open', { step: 'Delete the files of 2020', undo: 'no' }],
  ])('left alone: %s', (_, parts) => {
    expect(found(done({ steps: [parts] }), 'judgment')).toEqual([]);
  });
});

describe('finding 4: a step that nobody can check', () => {
  test.each([
    "Make sure it's good",
    'make sure it\u2019s good.',
    'Check everything',
    'Check everything.',
    'Do it properly',
  ])('flagged: "%s"', (step) => {
    const item = done({ steps: [{ step: 'Count the tickets' }, { step }] });
    expect(findingsIn(item)).toMatchObject([
      {
        nr: 4,
        id: 'check',
        at: 'steps',
        row: 'steps-2',
        words: 'How do you see that it worked?',
        canKeep: true,
      },
    ]);
  });

  test.each([
    ['it says how', { step: 'Check everything', check: 'No cell is empty' }],
    ['something follows', { step: 'Check everything against the export' }],
    ['it says what', { step: 'Check that the counts add up to the total' }],
  ])('left alone: %s', (_, parts) => {
    expect(found(done({ steps: [parts] }), 'check')).toEqual([]);
  });

  test('only spaces do not say how', () => {
    const steps = [{ step: 'Check everything', check: '   ' }];
    expect(found(done({ steps }), 'check')).toHaveLength(1);
  });
});

describe('finding 5: text from others', () => {
  const reads = (step, outside = 'no') =>
    found(done({ outside, steps: [{ step }] }), 'outside');

  test('it has the words of the spec', () => {
    expect(reads('Read the emails of today')).toMatchObject([
      {
        nr: 5,
        at: 'steps',
        row: 'steps-1',
        words: 'Step 1 reads emails. Do others write them? Then choose "Yes".',
        canKeep: true,
      },
    ]);
  });

  test.each([
    'Read the message of the customer',
    // My inbox has the emails of others in it.
    'Read my emails of today',
    'Read the web page of the supplier',
    'Read the tickets of this week',
    'Read the reviews of the product',
    'Read the file from the supplier',
  ])('flagged: "%s"', (step) => {
    expect(reads(step)).toHaveLength(1);
  });

  test.each([
    'Read my notes file of today',
    'Read our file with the prices',
    'Read the template file',
    'Read the file with the style guide',
    'Read these instructions in the file',
    'Count the tickets by kind',
  ])('left alone: "%s"', (step) => {
    expect(reads(step)).toEqual([]);
  });

  test.each(['yes', ''])('left alone when the answer is "%s"', (outside) => {
    expect(reads('Read the emails of today', outside)).toEqual([]);
  });
});

describe('finding 6: a password or a key', () => {
  test.each(Object.entries(KEYS))('a key in a known form: %s', (_, key) => {
    const item = done({ tools: `The mail program. ${key}` });
    const [one] = found(item, 'key');
    expect(one).toMatchObject({
      nr: 6,
      at: 'tools',
      row: '',
      words: KEY_WORDS,
      part: '',
      canKeep: false,
    });
    expect(JSON.stringify(findingsIn(item))).not.toContain(key);
  });

  test.each([
    ['password: hunter22', true],
    ['Password: abc12!', true],
    ['password: abcde!', true],
    ['password: abc1!', false],
    ['password: abcdef', false],
    ['Password: ask the user', false],
    ['The password is in the vault', false],
  ])('"%s"', (tools, isFound) => {
    const all = found(done({ tools }), 'key');
    expect(all).toHaveLength(isFound ? 1 : 0);
    for (const one of all) {
      expect(one).toMatchObject({ words: KEY_WORDS, part: '', canKeep: true });
    }
  });

  test.each([
    'AKIA is how a key of Amazon starts',
    'The commit is 9f2c1a7be04d5c6f8a9b0c1d2e3f405162738495',
    'Open https://example.com/reports/2027/weekly-report',
  ])('no key: "%s"', (tools) => {
    expect(found(done({ tools }), 'key')).toEqual([]);
  });

  test('a word after "password:" can be kept, and then there is a file', () => {
    const item = done({ tools: 'Password: hunter22' });
    expect(sheet.status(item)).toBe('Take out the key');
    expect(canMake(item)).toBe(false);
    const [one] = found(item, 'key');
    const kept = setReason(item, one, 'It is the example of the training');
    expect(sheet.status(kept)).toBe('Ready to try');
    expect(canMake(kept)).toBe(true);
  });
});

describe('AC-12: no file with a key in any part', () => {
  const key = KEYS.aws;
  const text = `Use ${key} for this`;
  const field = (part) => [part, { [part]: text }];
  const step = (part) => [
    `${part} of a step`,
    { steps: [{ step: 'Count the tickets', [part]: text }] },
  ];

  test.each([
    field('title'),
    ['name', { name: key }],
    field('does'),
    field('when'),
    field('whenNot'),
    field('needs'),
    field('tools'),
    field('result'),
    field('example'),
    ['example, on a line of its own', { example: `One\n${key}\nTwo` }],
    ['step', { steps: [{ step: text }] }],
    step('check'),
    step('stop'),
    step('why'),
    ['what it may never do', { nevers: [text] }],
    ['when to stop', { stops: [text] }],
  ])('%s', (_, parts) => {
    const item = done(parts);
    const keys = found(item, 'key');
    expect(keys.length).toBeGreaterThan(0);
    expect(sheet.status(item)).toBe('Take out the key');
    expect(canMake(item)).toBe(false);
    expect(instructions(item)).toBeNull();
    expect(skillFile(item)).toBeNull();
    expect(agentsFile(item)).toBeNull();
  });

  test('in a reason too', () => {
    const item = done({ steps: [{ step: 'Check everything' }] });
    const kept = setReason(item, found(item, 'check')[0], text);
    expect(sheet.status(kept)).toBe('Take out the key');
    expect(canMake(kept)).toBe(false);
    expect(skillFile(kept)).toBeNull();
  });

  test('no reason closes it', () => {
    const item = done({ tools: text });
    const kept = setReason(item, found(item, 'key')[0], 'It is an old one');
    expect(
      findingsOf(kept).filter(({ id, isKept }) => id === 'key' && !isKept),
    ).toHaveLength(1);
    expect(sheet.status(kept)).toBe('Take out the key');
    expect(skillFile(kept)).toBeNull();
  });
});

describe('finding 7: a step asks for what it may never do', () => {
  const both = (step, never) =>
    done({
      steps: [
        { step: 'Count the tickets' },
        { step: 'Add up the counts' },
        { step, undo: 'no', stop: STOP },
      ],
      nevers: [never],
    });

  test('it has the words of the spec', () => {
    expect(found(both('Delete files', 'Delete files'), 'never')).toMatchObject([
      {
        nr: 7,
        at: 'steps',
        row: 'steps-3',
        words: 'Step 3 deletes files, and it may never do that.',
        canKeep: true,
      },
    ]);
  });

  test.each([
    ['Delete the files', 'Delete files'],
    ['Pay the invoice', 'Pay an invoice'],
    ['Send the report to the team', 'Send the report'],
  ])('flagged: "%s" and never "%s"', (step, never) => {
    expect(found(both(step, never), 'never')).toHaveLength(1);
  });

  test.each([
    ['Delete the files', 'Delete folders'],
    ['Send the report to the team', 'Name a customer in the report'],
    ["Don't delete the files", 'Delete files'],
    ['Delete the files', 'Delete files without my yes'],
    ['Delete the files', 'Delete files unless I ask for it'],
    ['Delete the files', 'Delete files until the copy is made'],
    ['Delete the files', 'Delete files before the copy is made'],
    ['Delete the files', 'Delete files outside the export folder'],
    ['Delete the files', 'Delete files other than the export'],
    ['Delete the files', 'Delete files except the export'],
    ['Delete the files', 'Delete more than 10 files'],
    ['Delete the files', 'Delete files over 10 MB'],
    ['Delete the files', 'Delete files if the copy is missing'],
  ])('left alone: "%s" and never "%s"', (step, never) => {
    expect(found(both(step, never), 'never')).toEqual([]);
  });
});

describe('finding 8: very long', () => {
  const WORDS =
    "It's long. The standard advises under 500 lines and about 5,000 tokens. Take out what the agent knows already, or move a part to a file of its own by hand.";
  const withLines = (number) =>
    done({ example: Array(number).fill('a').join('\n') });
  const linesIn = (item) => skillFile(item).split('\n').length;
  // Every line of the example is one line of the file.
  const ofLines = (number) => withLines(10 + number - linesIn(withLines(10)));

  const withLetters = (number) =>
    done({
      example: 'a'.repeat(number),
      steps: Array.from({ length: 18 }, () => ({ step: 'b'.repeat(490) })),
    });
  const ofLetters = (number) =>
    withLetters(1 + number - skillFile(withLetters(1)).length);

  test('502 lines are too many, and 499 are not', () => {
    expect(linesIn(ofLines(502))).toBe(502);
    expect(found(ofLines(502), 'long')).toMatchObject([
      { nr: 8, row: '', words: WORDS, canKeep: true },
    ]);
    expect(linesIn(ofLines(499))).toBe(499);
    expect(found(ofLines(499), 'long')).toEqual([]);
  });

  test('13,001 characters are too many, and 13,000 are not', () => {
    expect(skillFile(ofLetters(13001))).toHaveLength(13001);
    expect(found(ofLetters(13001), 'long')).toHaveLength(1);
    expect(skillFile(ofLetters(13000))).toHaveLength(13000);
    expect(found(ofLetters(13000), 'long')).toEqual([]);
  });

  test('left alone: a short one', () => {
    expect(found(done(), 'long')).toEqual([]);
  });
});

describe('the order, and keeping one with a reason', () => {
  const many = () =>
    done({
      does: 'Writes the weekly report.',
      when: 'Writes the weekly report.',
      outside: 'no',
      steps: [
        { step: 'Check everything' },
        { step: 'Read the emails of today' },
        { step: 'Do it properly' },
        { step: 'Send the report to the team' },
      ],
    });
  const open = (item) => findingsOf(item).filter(({ isKept }) => !isKept);

  test('they are in the order of R9, and then of the page', () => {
    expect(findingsIn(many()).map(({ nr, row }) => [nr, row])).toEqual([
      [1, 'steps-4'],
      [2, ''],
      [4, 'steps-1'],
      [4, 'steps-3'],
      [5, 'steps-2'],
    ]);
  });

  test.each([
    ['when', { does: 'Writes the report.', when: 'Writes the report.' }],
    [
      'judgment',
      {
        steps: [
          {
            step: 'Delete the files as you see fit',
            undo: 'agreed',
            why: 'Only files that I made myself',
          },
        ],
      },
    ],
    ['check', { steps: [{ step: 'Check everything' }] }],
    [
      'outside',
      { outside: 'no', steps: [{ step: 'Read the emails of today' }] },
    ],
    [
      'never',
      {
        steps: [{ step: 'Delete the files', undo: 'no', stop: STOP }],
        nevers: ['Delete files'],
      },
    ],
  ])('"%s" is kept with a reason, and can be opened again', (id, parts) => {
    const item = done(parts);
    const [one] = found(item, id);
    expect(sheet.status(item)).toBe('Look at what was found');

    const kept = setReason(item, one, 'It is meant like this');
    expect(findingsOf(kept).find((other) => other.id === id)).toMatchObject({
      reason: 'It is meant like this',
      isKept: true,
    });
    expect(sheet.status(kept)).toBe('Ready to try');
    expect(counts(kept)[2].count).toBe(0);

    for (const empty of ['', '   ']) {
      const again = setReason(kept, one, empty);
      expect(open(again)).toHaveLength(1);
      expect(sheet.status(again)).toBe('Look at what was found');
    }
  });

  test('a reason is for one of them, and changes nothing else', () => {
    const item = done({
      steps: [{ step: 'Check everything' }, { step: 'Do it properly' }],
    });
    const before = structuredClone(item);
    const kept = setReason(item, findingsIn(item)[0], 'The next step says it');
    expect(item).toEqual(before);
    expect(open(kept).map(({ row }) => row)).toEqual(['steps-2']);
    expect(kept.steps).toEqual(item.steps);
  });

  test('a finding that can be kept stops no file', () => {
    const item = done({ steps: [{ step: 'Check everything' }] });
    expect(readMade(skillFile(item)).name).toBe('weekly-report');
  });
});
