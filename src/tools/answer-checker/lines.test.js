// The lines under a claim, and what an import asks. Rules R8 to R11 and R15.
import { describe, expect, test } from 'vitest';
import { createItem, newRow } from '../../lib/sheet/work.js';
import { importAsks, linesFor } from './lines.js';
import { sheet, withWords } from './logic.js';

const SURE = {
  claim: 'The hall has 12 doors.',
  matters: 'work',
  how: 'other',
  where: 'The plan',
  result: 'right',
};
const QUOTE = 'The mayor said "we will build a new bridge" at the meeting.';
const answerOf = (...rows) => ({
  ...createItem(sheet, 'a1', '2027-01-01T00:00:00.000Z'),
  claims: rows.map((row, at) => newRow(sheet, 'claims', `c${at + 1}`, row)),
});
// The lines without the first one, which says why it came up.
const under = (more, ...others) => {
  const item = answerOf({ ...SURE, ...more }, ...others);
  return linesFor(item.claims[0], item).slice(1);
};
const asks = (...about) => under(...about).map(({ ask }) => ask);

const AI =
  'Claim 1 was checked by asking an AI. It can repeat the same mistake. If the two answers differ, that is a reason to look it up. Did the AI give you a page, and did you read it? Then choose that.';
const LINK = 'The link works. Did you read on the page what the claim says?';
const WHERE = 'Where did you find it? Then somebody else can look there too.';
const COMPARE =
  "Compare the quote word for word. Small changes are easy to miss. A translated quote can't be compared like that: say so in the reason.";
const FINE = { words: "That's fine, because", goTo: 'keep' };

describe('why a claim came up', () => {
  test('R8 a claim with nothing to find has only that line', () => {
    const item = answerOf(SURE);
    expect(linesFor(item.claims[0], item)).toEqual([
      { part: 'claim', ask: 'It has a number.', waits: true },
    ]);
  });

  test.each([
    ['without words', { how: 'ai', result: 'wrong' }],
    ['with only spaces', { claim: '  ', how: 'ai', result: 'wrong' }],
    ['with nothing to check', { claim: 'You may go in.' }],
  ])('R8 a claim %s has no lines', (name, row) => {
    const item = answerOf(row);
    expect(linesFor(item.claims[0], item)).toEqual([]);
  });
});

describe('a claim whose words changed', () => {
  const askAfter = (said) => {
    const item = answerOf({ ...SURE, ...said });
    const { claim, was } = withWords(item.claims[0], 'It has 9 doors.');
    return linesFor(claim, { ...item, claims: [claim] }, was).slice(1);
  };

  test.each([
    ['right', 'Right'],
    ['wrong', 'Wrong'],
    ['unknown', "Can't be found"],
  ])('R9 it asks if "%s" is still so', (result, called) => {
    expect(askAfter({ result })).toEqual([
      {
        part: 'result',
        ask: `You changed this after checking it. You called it "${called}". Is that still so?`,
        waits: true,
        isStrong: true,
        answers: [
          { words: 'Yes', value: result, staysClosed: true },
          { words: 'No', act: 'forget', staysClosed: true },
        ],
      },
    ]);
  });

  test('R9 without a result there is nothing to ask', () => {
    expect(askAfter({ result: '', keep: 'We know this' })).toEqual([]);
  });
});

describe('what was found about a claim', () => {
  test('R11 a finding can be closed with a reason', () => {
    expect(under({ how: 'ai' })).toEqual([
      { part: 'keep', ask: AI, waits: true, isStrong: true, answers: [FINE] },
    ]);
  });

  test('R11 one on a claim that can harm somebody has no such answer', () => {
    expect(under({ how: 'ai', matters: 'harm' })).toEqual([
      {
        part: 'keep',
        ask: `${AI} This one can harm somebody, so it needs another check.`,
        waits: true,
        isStrong: true,
        answers: [],
      },
    ]);
  });

  test('R11 a reason on such a claim still closes the others', () => {
    const lines = under({ how: 'ai', matters: 'harm', where: '' });
    expect(lines.map(({ ask, answers }) => [ask, answers])).toEqual([
      [`${AI} This one can harm somebody, so it needs another check.`, []],
      [WHERE, [FINE]],
    ]);
  });

  test('R11 a quote can be compared, or have a reason', () => {
    expect(under({ claim: QUOTE, matters: 'harm' })).toEqual([
      {
        part: 'quote',
        ask: COMPARE,
        waits: true,
        isStrong: true,
        answers: [
          { words: 'I compared it', value: 'yes', staysClosed: true },
          FINE,
        ],
      },
    ]);
  });

  test('R11 the answer stands at the last finding, and says for how many', () => {
    const lines = under({ how: 'link', where: '' });
    expect(lines).toEqual([
      { part: 'keep', ask: LINK, waits: true, isStrong: true, answers: [] },
      {
        part: 'keep',
        ask: WHERE,
        waits: true,
        isStrong: true,
        answers: [FINE],
      },
      { part: 'keep', ask: 'One reason counts for 2 of these.', waits: true },
    ]);
  });

  test.each([
    [{ how: 'link' }, ['Your reason counts for 1 finding.']],
    [{ how: 'link', where: '' }, ['Your reason counts for 2 findings.']],
    [{}, []],
  ])('R11 a reason says for how many it counts: %o', (more, words) => {
    const lines = under({ ...more, keep: 'We know this' });
    expect(lines).toEqual(
      words.map((ask) => ({ part: 'keep', ask, waits: true })),
    );
  });

  test('R11 what was found about another claim stays there', () => {
    expect(under({}, { ...SURE, how: 'ai' })).toEqual([]);
  });
});

describe('what was done with a claim', () => {
  const OWN = "Change it in your own text too. This tool doesn't change it.";
  const DID = 'What did you do with it?';
  const WHY = 'You left it in. Why is that fine?';

  test.each([
    ['wrong', 'work', '', '', [DID]],
    ['wrong', 'little', '', '', [DID]],
    ['wrong', 'work', 'out', '', [OWN]],
    ['wrong', 'work', 'corrected', '', [OWN]],
    ['wrong', 'work', 'left', '', [WHY]],
    ['wrong', 'work', 'left', '  ', [WHY]],
    ['wrong', 'work', 'left', 'We know this', []],
    ['unknown', 'harm', '', '', [DID]],
    ['unknown', 'harm', 'out', '', [OWN]],
    ['unknown', 'little', '', '', []],
    ['unknown', 'little', 'left', '', []],
    ['right', 'harm', '', '', []],
    ['right', 'harm', 'left', '', []],
  ])(
    'R10 result "%s", matters "%s", done "%s", reason "%s"',
    (result, matters, done, keep, words) => {
      expect(asks({ result, matters, done, keep })).toEqual(words);
    },
  );

  test('R10 the three answers', () => {
    expect(under({ result: 'wrong' })).toEqual([
      {
        part: 'done',
        ask: DID,
        waits: true,
        isStrong: true,
        answers: [
          { words: 'Took it out', value: 'out', staysClosed: true },
          { words: 'Corrected it', value: 'corrected', staysClosed: true },
          { words: 'Left it in', value: 'left', goTo: 'keep' },
        ],
      },
    ]);
  });

  test('R10 what was left in asks for a reason', () => {
    expect(under({ result: 'wrong', done: 'left' })).toEqual([
      {
        part: 'done',
        ask: WHY,
        waits: true,
        isStrong: true,
        answers: [{ words: 'Say why', goTo: 'keep' }],
      },
    ]);
  });

  test('R13 the line about your own text stands at what was done', () => {
    expect(under({ result: 'wrong', done: 'out' })).toEqual([
      { part: 'done', ask: OWN, waits: true },
    ]);
  });
});

describe('what an import asks', () => {
  const OPEN = { claim: SURE.claim };
  const [empty, keep] = importAsks.answers;

  test.each([
    ['no result', [answerOf(OPEN, OPEN), answerOf()], null],
    [
      'one result',
      [answerOf(OPEN, SURE), answerOf(OPEN)],
      '1 claim already has a result. Did a person check it?',
    ],
    [
      'results in two answers',
      [answerOf(SURE, { ...SURE, result: 'unknown' }), answerOf(OPEN, SURE)],
      '3 claims already have a result. Did a person check them?',
    ],
  ])('R15 with %s', (name, answers, words) => {
    expect(importAsks.question(answers)).toBe(words);
  });

  test('R15 emptying comes first, and keeps what is no result', () => {
    const item = answerOf(
      { ...SURE, result: 'wrong', quote: 'yes', done: 'left', keep: 'Known' },
      OPEN,
    );
    expect(empty.words).toBe('Empty the results');
    expect(empty.change(item)).toEqual({
      ...item,
      claims: [
        { ...item.claims[0], result: '', quote: '', done: '' },
        item.claims[1],
      ],
    });
  });

  test('R15 the results can stay', () => {
    const item = answerOf(SURE);
    expect(keep.words).toBe('Keep the results');
    expect(keep.change(item)).toEqual(item);
  });
});
