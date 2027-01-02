// The edges of the rules R1 to R13: exact words, and what stays and goes.
import { describe, expect, test } from 'vitest';
import { createItem, newRow } from '../../lib/sheet/work.js';
import {
  addClaims,
  AGAIN,
  changeClaim,
  checkedCopy,
  copyChecked,
  copyNote,
  counts,
  findingsOf,
  isChecked,
  joinWithNext,
  nextStep,
  saidBefore,
  sheet,
  TOO_LONG,
  WHERE_TOO_LONG,
  withWords,
} from './logic.js';

const SURE = {
  claim: 'The hall has 12 doors.',
  matters: 'work',
  how: 'other',
  where: 'The plan',
  result: 'right',
};
const SUM = '40 adults and 35 children make 80 visitors in total.';
const QUOTE = 'The mayor said "we will build a new bridge" at the meeting.';
const answerOf = (rows, parts = {}) => ({
  ...createItem(sheet, 'a1', '2027-01-01T00:00:00.000Z'),
  ...parts,
  claims: rows.map((row, at) => newRow(sheet, 'claims', `c${at + 1}`, row)),
});
const numbersFor = (more) =>
  findingsOf(answerOf([{ ...SURE, ...more }])).map(({ nr }) => nr);

describe('the callout of a finding', () => {
  test.each([
    [
      'a source that was not opened',
      { claim: 'According to the city, it has 3 doors.', how: 'count' },
      'Claim 2 names a source. Did you open it?',
      'how',
    ],
    [
      'a check by an AI',
      { how: 'ai' },
      'Claim 2 was checked by asking an AI again. That can repeat the same mistake.',
      'how',
    ],
    [
      'a link that works',
      { how: 'link' },
      'The link in claim 2 works. Did you read on the page what the claim says?',
      'how',
    ],
    [
      'a quote',
      { claim: QUOTE },
      'Claim 2 has a quote. Did you compare it word for word?',
      'quote',
    ],
    [
      'a sum',
      { claim: SUM },
      'Look at the numbers in claim 2. Do they add up?',
      'keep',
    ],
    [
      'no how',
      { how: '' },
      'Claim 2 has a result. How did you check it?',
      'how',
    ],
    [
      'no where',
      { where: '' },
      'Where did you find claim 2? Then somebody else can look there too.',
      'where',
    ],
  ])('R3 %s', (name, more, message, part) => {
    expect(nextStep(answerOf([SURE, { ...SURE, ...more }]))).toEqual({
      message,
      action: 'Go to claim 2',
      goTo: { row: 'c2', part },
    });
  });

  test.each([
    ['', 'done'],
    ['left', 'keep'],
  ])('R3 a wrong claim with "%s" goes to "%s"', (done, part) => {
    const item = answerOf([{ ...SURE, result: 'wrong', done }]);
    expect(nextStep(item).goTo).toEqual({ row: 'c1', part });
  });
});

describe('a place that is only an AI', () => {
  test.each([
    ['A.I.', false],
    ['AI!!', false],
    ['AI,', false],
    ['my chat bot', false],
    ['Chat GPT', false],
    ['the GPT model', true],
    ['the model', true],
    ['the chat', true],
    ['a tool', true],
  ])('R11 "%s" can be a place: %s', (where, is) => {
    expect(isChecked({ ...SURE, where })).toBe(is);
    expect(numbersFor({ where })).toEqual(is ? [] : [2]);
  });
});

describe('what is found', () => {
  test('R11 a quote counts in any sentence of a claim', () => {
    expect(numbersFor({ claim: `It rained. ${QUOTE} It was late.` })).toEqual([
      4,
    ]);
  });

  test.each([
    ['right', 'out'],
    ['unknown', 'out'],
    ['unknown', 'corrected'],
  ])('R11 a sum is still named with "%s" and "%s"', (result, done) => {
    expect(numbersFor({ claim: SUM, result, done })).toEqual([5]);
  });

  test('R11 only the line Total of a list has the finding', () => {
    const text =
      'Costs:\n- Food: 200\n- Rent: 250\n- Total: 500\n\nIt has 500 seats.';
    const { item } = addClaims(answerOf([], { text }), () => 'new');
    expect(
      item.claims.map(({ claim }) =>
        findingsOf(answerOf([{ ...SURE, claim }], { text })).map(
          ({ nr }) => nr,
        ),
      ),
    ).toEqual([[], [], [5], []]);
  });
});

test("R4 a claim that can't be found isn't one to check", () => {
  const item = answerOf([{ ...SURE, result: 'unknown' }]);
  expect(counts(item).map(({ count }) => count)).toEqual([1, 0, 0]);
});

describe('finding the claims again', () => {
  const added = (text, ...claims) => {
    const item = answerOf(
      claims.map((claim) => ({ claim })),
      { text },
    );
    const before = item.claims.length;
    return addClaims(item, () => 'new')
      .item.claims.slice(before)
      .map(({ claim }) => claim);
  };
  const DOORS =
    '- It has 3 doors\n- It has 3 doors and 4 keys\n- It has 5 pens';
  const KEYS = '- It has 3 doors and 4 keys\n- It has 3 doors\n- It has 5 pens';

  test.each([
    [
      'items of a list that were joined',
      '- It has 3 doors\n- It has 5 pens',
      ['It has 3 doors It has 5 pens'],
      [],
    ],
    [
      'an item that starts like another one, which comes first',
      DOORS,
      ['It has 3 doors and 4 keys It has 5 pens'],
      ['It has 3 doors'],
    ],
    [
      'an item that starts like another one, which comes later',
      KEYS,
      ['It has 3 doors and 4 keys It has 5 pens'],
      ['It has 3 doors'],
    ],
    [
      'sentences with something typed after them',
      'It has 3 doors. It has 5 pens.',
      ['It has 3 doors. It has 5 pens. Look this up'],
      [],
    ],
    [
      'a joined claim with other words after it',
      '- It has 3 doors\n- It has 5 pens',
      ['It has 3 doors or more'],
      ['It has 3 doors', 'It has 5 pens'],
    ],
    [
      'other spaces',
      'The hall has 12 doors.',
      [' The  hall has 12 doors. '],
      [],
    ],
    [
      'a sentence that stands there twice',
      'It has 3 doors. It has 3 doors.',
      [],
      ['It has 3 doors.'],
    ],
  ])('R9 %s', (name, text, claims, words) => {
    expect(added(text, ...claims)).toEqual(words);
  });

  test('R8 it says what was added, and what there was no room for', () => {
    let nr = 0;
    const rooms = Array.from(
      { length: 5 },
      (_, at) => `Room ${at + 1} has a very large window.`,
    );
    const item = answerOf(
      Array.from({ length: 198 }, () => SURE),
      { text: rooms.join(' ') },
    );
    const found = addClaims(item, () => `n${(nr += 1)}`);
    expect(found.item.claims.slice(198)).toEqual([
      newRow(sheet, 'claims', 'n1', { claim: rooms[0] }),
      newRow(sheet, 'claims', 'n2', { claim: rooms[1] }),
    ]);
    expect(found).toMatchObject({
      added: ['n1', 'n2'],
      more: 3,
      moreFrom: 'Room 3 has a very large',
    });
  });

  test('R8 with nothing new the answer stays as it is', () => {
    const item = answerOf([SURE], { text: SURE.claim });
    const found = addClaims(item, () => 'new');
    expect(found).toEqual({ item, added: [], more: 0, moreFrom: '' });
    expect(found.item).toBe(item);
  });
});

describe('joining two claims', () => {
  const join = (first, next) => {
    const item = answerOf([
      { ...SURE, ...first },
      { ...SURE, ...next },
    ]);
    return joinWithNext(item, 'c1');
  };
  const joined = (first, next) => join(first, next).item.claims[0];

  test('R9 two that are alike stay as they are, without the reason', () => {
    const wrong = { result: 'wrong', done: 'out', keep: 'We know this' };
    const { item, says } = join(wrong, { ...wrong, claim: 'It has 3 keys.' });
    expect(says).toBe('');
    expect(item.claims).toEqual([
      newRow(sheet, 'claims', 'c1', {
        ...SURE,
        claim: 'The hall has 12 doors. It has 3 keys.',
        result: 'wrong',
        done: 'out',
      }),
    ]);
  });

  test('R9 two that differ have to be checked again', () => {
    const { item, says } = join(
      { result: 'wrong', done: 'out', where: 'Page 1' },
      { how: 'source', done: 'out', where: 'Page 2', claim: 'It has 3 keys.' },
    );
    expect(says).toBe(AGAIN);
    expect(item.claims).toEqual([
      newRow(sheet, 'claims', 'c1', {
        claim: 'The hall has 12 doors. It has 3 keys.',
        matters: 'work',
        where: 'Page 1; Page 2',
      }),
    ]);
  });

  test('R9 what was done stays only when it was the same', () => {
    const wrong = { result: 'wrong', done: 'out' };
    expect(joined(wrong, { ...wrong, done: 'left' })).toMatchObject({
      result: 'wrong',
      done: '',
    });
  });

  test.each([
    ['Page 1', 'Page 2', 'Page 1; Page 2'],
    ['Page 1', 'Page 1', 'Page 1'],
    ['Page 1', ' Page 1 ', 'Page 1'],
    ['Page 1', '', 'Page 1'],
    ['  ', 'Page 2', 'Page 2'],
  ])('R9 the places "%s" and "%s" make "%s"', (first, next, where) => {
    expect(joined({ where: first }, { where: next }).where).toBe(where);
  });

  test.each([
    ['', SURE.claim],
    [SURE.claim, '  '],
  ])('R9 an empty claim adds no words: "%s" and "%s"', (claim, other) => {
    expect(joined({ claim }, { claim: other }).claim).toBe(SURE.claim);
  });

  test.each([
    ['both compared', [QUOTE, 'yes'], [QUOTE, 'yes'], 'yes'],
    ['only the first compared', [QUOTE, 'yes'], [QUOTE, ''], ''],
    ['only the second compared', [QUOTE, ''], [QUOTE, 'yes'], ''],
    ['one without a quote after it', [QUOTE, 'yes'], [SURE.claim, ''], 'yes'],
    ['one without a quote before it', [SURE.claim, ''], [QUOTE, 'yes'], 'yes'],
    ['a quote that was not compared', [QUOTE, ''], [SURE.claim, ''], ''],
    ['no quotes', [SURE.claim, ''], [SURE.claim, ''], ''],
  ])('R9 a comparison word for word: %s', (name, one, other, quote) => {
    expect(
      joined(
        { claim: one[0], quote: one[1] },
        { claim: other[0], quote: other[1] },
      ).quote,
    ).toBe(quote);
  });

  // With the space or "; " between them.
  test.each([
    ['claim', 499, undefined],
    ['claim', 500, TOO_LONG],
    ['where', 148, undefined],
    ['where', 149, WHERE_TOO_LONG],
  ])('R9 a %s of 500 or 150 and %i', (part, length, problem) => {
    const most = part === 'claim' ? 500 : 150;
    const found = join(
      { [part]: 'x'.repeat(most) },
      { [part]: 'y'.repeat(length) },
    );
    expect(found.problem).toBe(problem);
    expect(found.item.claims).toHaveLength(problem ? 2 : 1);
    expect(found.says).toBe('');
  });

  test.each(['c3', 'other'])('R9 "%s" has no next one to join', (id) => {
    const item = answerOf([SURE, SURE, SURE]);
    expect(joinWithNext(item, id)).toEqual({ item, says: '' });
  });

  test('R9 any claim can be joined with the one after it', () => {
    const item = answerOf([SURE, { claim: 'It has 3 keys.' }, SURE]);
    const { claims } = joinWithNext(item, 'c2').item;
    expect(claims.map(({ id, claim }) => [id, claim])).toEqual([
      ['c1', SURE.claim],
      ['c2', `It has 3 keys. ${SURE.claim}`],
    ]);
  });
});

test('R9 what was said is not kept for words that came from elsewhere', () => {
  const [claim] = answerOf([SURE]).claims;
  const { claim: typed, was } = withWords(claim, 'It has 9 doors.');
  expect(saidBefore(typed, was)).toBe(was);
  expect(saidBefore({ ...typed, claim: 'Other.' }, was)).toBeUndefined();
  const item = answerOf([SURE, SURE]);
  expect(changeClaim(item, 'c2', 'Other.').claims[0]).toEqual(item.claims[0]);
});

describe('what was checked, as text', () => {
  test('R13 every word of it', () => {
    const item = answerOf(
      [
        {
          claim: QUOTE,
          matters: 'harm',
          how: 'source',
          where: 'Report,\npage 2',
          quote: 'yes',
          result: 'right',
        },
        {
          ...SURE,
          how: 'link',
          result: 'wrong',
          done: 'left',
          keep: 'We know this',
        },
        { ...SURE, how: 'ai', result: 'unknown', done: 'out' },
        {},
      ],
      { title: 'About the town' },
    );
    expect(copyChecked(item)).toBe(
      [
        'What was checked in "About the town"',
        '',
        `• ${QUOTE}`,
        'You found this right',
        "If it's wrong: It can harm somebody, or cost money or trust",
        'How: I opened the source it names',
        'Where: Report, page 2',
        'Compared word for word',
        '',
        `• ${SURE.claim}`,
        'You found this wrong',
        "If it's wrong: Somebody has to do work again",
        'How: I only saw that the link works',
        'Where: The plan',
        'Found: The link works. Did you read on the page what the claim says?',
        'What you did with it: Left it in',
        "Why it's fine: We know this",
        '',
        `• ${SURE.claim}`,
        "Can't be found",
        "If it's wrong: Somebody has to do work again",
        'How: I asked an AI',
        'Where: The plan',
        'Found: Claim 3 was checked by asking an AI. It can repeat the same mistake. If the two answers differ, that is a reason to look it up. Did the AI give you a page, and did you read it? Then choose that.',
        'What you did with it: Took it out',
        '',
        '• Empty claim',
        'Not checked',
        '',
        'These are written rules, not AI.',
        '',
      ].join('\n'),
    );
  });

  test('R13 an answer without claims has nothing to copy', () => {
    expect(copyChecked(answerOf([]))).toBe('');
    expect(checkedCopy(answerOf([]))).toEqual({ text: '', line: '' });
  });

  test('R13 the line above the button says what is in the copy', () => {
    const item = answerOf([SURE]);
    expect(checkedCopy(item)).toEqual({
      text: copyChecked(item),
      line: 'The copy has every claim, with its result and where you found it.',
    });
  });
});

describe('the note under a report', () => {
  const START = 'An AI wrote parts of this. We listed';
  const END = "Other sentences weren't looked at.";
  const wrong = (done) => ({ ...SURE, result: 'wrong', done });
  const unknown = (done) => ({ ...SURE, result: 'unknown', done });
  const AI = { ...SURE, how: 'ai' };
  const LINK = { ...SURE, how: 'link' };

  test.each([
    [
      'one right',
      [SURE],
      '1 statement from it. We checked 1: we found 1 right.',
    ],
    [
      'one wrong',
      [wrong('out')],
      '1 statement from it. We checked 1: we found 1 wrong, which was taken out.',
    ],
    [
      'two wrong, taken out',
      [wrong('out'), wrong('out')],
      '2 statements from it. We checked 2: we found 2 wrong, which were taken out.',
    ],
    [
      'two wrong, left in',
      [wrong('left'), wrong('left')],
      '2 statements from it. We checked 2: we found 2 wrong, which are still in the text.',
    ],
    [
      'three wrong, each with something else',
      [wrong('out'), wrong('corrected'), wrong('left')],
      '3 statements from it. We checked 3: we found 3 wrong (1 was taken out, 1 was corrected and 1 is still in the text).',
    ],
    [
      'wrong ones with and without a decision',
      [wrong('corrected'), wrong('corrected'), wrong('out'), wrong(''), SURE],
      "5 statements from it. We checked 5: we found 1 right, and 4 wrong (1 was taken out, 2 were corrected and for 1 we haven't said what we did).",
    ],
    [
      'two that were not found',
      [unknown('corrected'), unknown('corrected')],
      "2 statements from it. We checked none. 2 couldn't be found, which were corrected.",
    ],
    [
      'one that nobody checked',
      [{ claim: 'It has 3 keys.' }],
      "1 statement from it. We checked none. 1 wasn't checked.",
    ],
    [
      'two that were only put to an AI',
      [AI, AI],
      '2 statements from it. We checked none. 2 were only put to an AI, which is no check.',
    ],
    [
      'two with a link that opens',
      [LINK, LINK],
      '2 statements from it. We checked none. 2 only had a link that opens, which is no check.',
    ],
  ])('R13 %s', (name, rows, words) => {
    expect(copyNote(answerOf(rows))).toBe(`${START} ${words} ${END}`);
  });

  test.each([
    [' agent: https://example.org/a', true],
    ['Agent: https://example.org/a', true],
    ['I asked our agent: page 3', false],
    ['Travel-agent: page 3', false],
  ])('R13 "%s" is a page that an AI opened: %s', (where, is) => {
    expect(
      copyNote(answerOf([{ ...SURE, where }])).includes(
        'an AI opened the page',
      ),
    ).toBe(is);
  });
});

describe('what the list and the file say', () => {
  test.each([
    ['nothing in it', [], '', true],
    ['only spaces', [], ' \n ', true],
    ['words', [], 'It rained.', false],
    ['a claim', [SURE], '', false],
  ])('an answer with %s is empty: %s', (name, rows, text, is) => {
    expect(sheet.nothing.when(answerOf(rows, { text }))).toBe(is);
  });

  test('the column found names the findings that are still open', () => {
    const { found } = sheet.csv.worked.rows.claims;
    const named = (more) => {
      const item = answerOf([{ ...SURE, ...more }]);
      return found(item, item.claims[0]);
    };
    expect(named({})).toBe('');
    expect(named({ how: 'link', where: '' })).toBe(
      "The link was only looked at; It doesn't say where",
    );
    expect(named({ how: '', claim: SUM })).toBe(
      "Look at this sum; It doesn't say how",
    );
    expect(named({ how: 'link', keep: 'We know this' })).toBe('');
  });
});
