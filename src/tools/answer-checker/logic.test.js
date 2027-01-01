import { describe, expect, test } from 'vitest';
import { createItem, newRow } from '../../lib/sheet/work.js';
import {
  changeClaim,
  copyChecked,
  copyNote,
  counts,
  findClaims,
  findingsOf,
  isChecked,
  joinWithNext,
  nextStep,
  sheet,
} from './logic.js';

const PLAIN = 'The museum opened in 1987.';
const SOURCE = 'According to the city, the bridge is safe.';
const LINK = 'The bridge is safe, see https://example.com/bridge.';
const QUOTE = 'The mayor said "we will build a new bridge" at the meeting.';
const SUM = '40 adults and 35 children make 80 visitors in total.';
const SUM_WORDS =
  '40 and 35 make 75, and it says 80. Is something missing, or is a number wrong?';
const WHERE = 'Annual report, page 12';
const REASON = 'The team knows this';
const AGAIN = "Check this again. Part of it wasn't checked.";

// A claim that was checked, with nothing to find.
const GOOD = {
  claim: PLAIN,
  matters: 'work',
  how: 'other',
  where: WHERE,
  result: 'right',
};

const answerOf = (rows, parts = {}) => ({
  ...createItem(sheet, 'i1', '2027-01-01T00:00:00.000Z'),
  text: 'The museum opened in 1987.',
  ...parts,
  claims: rows.map((row, nr) => newRow(sheet, 'claims', `c${nr + 1}`, row)),
});
const statusOf = (...rows) => sheet.status(answerOf(rows));
const findingsFor = (row) => findingsOf(answerOf([{ ...GOOD, ...row }]));
const numbersFor = (row) => findingsFor(row).map(({ nr }) => nr);
const newIds = () => {
  let nr = 0;
  return () => `n${(nr += 1)}`;
};

describe('the sheet', () => {
  test('it has the names and limits of the spec', () => {
    expect(sheet).toMatchObject({
      key: 'answers',
      item: 'answer',
      items: 'answers',
      untitled: 'Untitled answer',
      column: 'answer',
      ready: 'Looked through',
      fields: { text: { limit: 20000 } },
      tables: {
        claims: {
          item: 'claim',
          items: 'claims',
          limit: 200,
          parts: {
            claim: { limit: 1000 },
            matters: {
              choices: {
                little: 'Little happens',
                work: 'Somebody has to do work again',
                harm: 'It can harm somebody, or cost money or trust',
              },
            },
            how: {
              choices: {
                source: 'I opened the source it names',
                other: 'I looked it up somewhere else',
                count: 'I counted it again',
                person: 'I asked somebody who knows',
                tried: 'I tried it myself',
                link: 'I only saw that the link works',
                ai: 'I asked an AI',
              },
            },
            where: { limit: 300 },
            result: {
              choices: {
                right: 'Right',
                wrong: 'Wrong',
                unknown: "Can't be found",
              },
            },
            done: {
              choices: {
                out: 'Took it out',
                corrected: 'Corrected it',
                left: 'Left it in',
              },
            },
            keep: { limit: 200 },
          },
        },
      },
    });
  });

  test('a new claim has nothing filled in', () => {
    expect(newRow(sheet, 'claims', 'c1')).toEqual({
      id: 'c1',
      claim: '',
      matters: '',
      how: '',
      where: '',
      quote: '',
      result: '',
      done: '',
      keep: '',
    });
  });
});

describe('AC-21: the status and the callout', () => {
  const expectStep = (item, status, message, action) => {
    expect(sheet.status(item)).toBe(status);
    expect(nextStep(item)).toMatchObject({ message, action });
  };

  test.each([
    ['nothing', ''],
    ['spaces', '  \n '],
  ])('AC-21 an answer with %s asks for the answer', (name, text) => {
    expectStep(
      answerOf([], { text }),
      'Paste an answer',
      'Paste what the AI wrote.',
      'Go to "The answer"',
    );
  });

  test('AC-21 an answer without claims asks for them', () => {
    expectStep(
      answerOf([]),
      'Find the claims',
      'Which sentences say something that can be wrong?',
      'Find the claims',
    );
  });

  test('AC-21 claims without the answer are enough', () => {
    expect(sheet.status(answerOf([GOOD], { text: '' }))).toBe('Looked through');
  });

  test.each([
    ['nothing', ''],
    ['spaces', '   '],
  ])('AC-21 a claim with %s is named', (name, claim) => {
    expectStep(
      answerOf([GOOD, { ...GOOD, claim }]),
      'Write every claim',
      'Claim 2 is empty. What does the answer say?',
      'Go to claim 2',
    );
  });

  test('AC-21 a claim without what happens if it is wrong is named', () => {
    expectStep(
      answerOf([GOOD, GOOD, { ...GOOD, matters: '' }]),
      "Say what happens if it's wrong",
      'What happens if claim 3 is wrong?',
      'Go to claim 3',
    );
  });

  test.each([['work'], ['harm']])(
    'AC-21 a claim that causes %s needs a result',
    (matters) => {
      expectStep(
        answerOf([GOOD, GOOD, { claim: PLAIN, matters }]),
        'Check what matters',
        'Claim 3 matters, and has no result. Where can you look it up?',
        'Go to claim 3',
      );
    },
  );

  test('AC-21 a finding without a reason is named', () => {
    expectStep(
      answerOf([GOOD, GOOD, GOOD, { ...GOOD, how: 'ai' }]),
      'Look at what was found',
      'Claim 4 was checked by asking an AI again. That can repeat the same mistake.',
      'Go to claim 4',
    );
  });

  test.each([
    ['a reason', REASON, 'Looked through'],
    ['only spaces', '   ', 'Look at what was found'],
  ])('AC-21 a finding with %s', (name, keep, status) => {
    expect(statusOf({ ...GOOD, how: 'ai', keep })).toBe(status);
  });

  const FIFTH = [GOOD, GOOD, GOOD, GOOD];

  test('AC-21 a claim that is wrong asks what was done with it', () => {
    expectStep(
      answerOf([...FIFTH, { ...GOOD, result: 'wrong' }]),
      "Take out what is wrong or can't be found",
      'You found claim 5 wrong. Take it out of your text, or correct it, and say so here.',
      'Go to claim 5',
    );
  });

  test.each([['work'], ['harm']])(
    "AC-15 a claim that causes %s and can't be found asks what was done with it",
    (matters) => {
      expectStep(
        answerOf([...FIFTH, { ...GOOD, matters, result: 'unknown' }]),
        "Take out what is wrong or can't be found",
        "You couldn't find claim 5 anywhere. Take it out, or say in your text that it isn't confirmed.",
        'Go to claim 5',
      );
    },
  );

  const TAKE_OUT = "Take out what is wrong or can't be found";
  const DONE = 'Looked through';
  test.each([
    ['AC-15', 'harm', 'unknown', 'out', '', DONE],
    ['AC-15', 'harm', 'unknown', 'corrected', '', DONE],
    ['AC-15', 'harm', 'unknown', 'left', '', TAKE_OUT],
    ['AC-15', 'harm', 'unknown', 'left', '  ', TAKE_OUT],
    ['AC-15', 'harm', 'unknown', 'left', REASON, DONE],
    ['AC-21', 'work', 'wrong', 'out', '', DONE],
    ['AC-21', 'work', 'wrong', 'corrected', '', DONE],
    ['AC-21', 'work', 'wrong', 'left', '', TAKE_OUT],
    ['AC-21', 'work', 'wrong', 'left', REASON, DONE],
    ['AC-21', 'little', 'wrong', '', '', TAKE_OUT],
    ['AC-21', 'little', 'unknown', '', '', DONE],
  ])(
    '%s matters "%s", result "%s", done "%s" and reason "%s" is "%s"',
    (criterion, matters, result, done, keep, status) => {
      expect(statusOf({ ...GOOD, matters, result, done, keep })).toBe(status);
    },
  );

  test('AC-21 the first rule that matches wins', () => {
    const rows = [
      { ...GOOD, result: 'wrong' },
      { ...GOOD, how: 'ai' },
      { claim: PLAIN, matters: 'work' },
      { ...GOOD, matters: '' },
      { ...GOOD, claim: '' },
    ];
    const statuses = [5, 4, 3, 2, 1].map((count) =>
      statusOf(...rows.slice(0, count)),
    );
    expect(statuses).toEqual([
      'Write every claim',
      "Say what happens if it's wrong",
      'Check what matters',
      'Look at what was found',
      TAKE_OUT,
    ]);
  });
});

describe('AC-22: everything that is needed', () => {
  test.each([
    ['a claim that was checked', GOOD],
    ['a claim that matters little', { claim: PLAIN, matters: 'little' }],
  ])('AC-22 %s is looked through, without a callout', (name, row) => {
    expect(statusOf(row)).toBe('Looked through');
    expect(nextStep(answerOf([row]))).toBeNull();
  });
});

describe('the counts of R4', () => {
  const wordsOf = (...rows) =>
    counts(answerOf(rows)).map(
      ({ count, words }) => `${count.toLocaleString('en-US')} ${words}`,
    );

  test('R4 zero is still shown', () => {
    expect(wordsOf()).toEqual([
      '0 claims',
      '0 checked',
      '0 that matter to check',
    ]);
  });

  test('R4 one is "1 claim"', () => {
    expect(wordsOf(GOOD).slice(0, 2)).toEqual(['1 claim', '1 checked']);
  });

  test('R4 a claim that matters little is not one to check', () => {
    const open = { claim: PLAIN, matters: 'work' };
    expect(
      wordsOf(
        GOOD,
        GOOD,
        open,
        { ...open, matters: 'harm' },
        { ...open, matters: 'little' },
      ),
    ).toEqual(['5 claims', '2 checked', '2 that matter to check']);
  });
});

describe('AC-18: what counts as checked', () => {
  const checked = (row) =>
    isChecked(newRow(sheet, 'claims', 'c1', { ...GOOD, ...row }));

  test.each([
    ['source', true],
    ['other', true],
    ['count', true],
    ['person', true],
    ['tried', true],
    ['link', false],
    ['ai', false],
    ['', false],
  ])('AC-18 the check "%s" is %s', (how, answer) => {
    expect(checked({ how, result: 'right' })).toBe(answer);
    expect(checked({ how, result: 'wrong' })).toBe(answer);
    expect(checked({ how, result: '' })).toBe(false);
    expect(checked({ how, result: 'unknown' })).toBe(false);
  });

  test.each([['ai'], ['link'], ['']])(
    'AC-18 a claim called right with "%s" is not in the bar or the note',
    (how) => {
      const item = answerOf([GOOD, { ...GOOD, how }]);
      expect(counts(item)[1].count).toBe(1);
      expect(copyNote(item)).toMatch(/We checked 1\b/);
    },
  );
});

describe('AC-10: the six findings', () => {
  const NAMED =
    "Claim 1 names a source, and you haven't said that you opened it. A source can exist and say something else, or not exist.";
  const AI =
    'Claim 1 was checked by asking an AI. It can repeat the same mistake. If the two answers differ, that is a reason to look it up.';
  const LOOKED =
    'The link works. Did you read on the page what the claim says?';
  const COMPARE =
    "Compare the quote word for word. Small changes are easy to miss. A translated quote can't be compared like that: say so in the reason.";
  const NO_WHERE =
    'Where did you find it? Then somebody else can look there too.';
  const little = { matters: 'little' };

  test.each([
    [1, 'a source that was counted', { claim: SOURCE, how: 'count' }, NAMED],
    [1, 'a link without a check', { ...little, claim: LINK, how: '' }, NAMED],
    [
      1,
      'research without a check',
      { ...little, claim: 'Research shows that sleep helps.', how: '' },
      NAMED,
    ],
    [2, 'the check is an AI', { how: 'ai' }, AI],
    [2, 'the place is an AI assistant', { where: 'AI assistant' }, AI],
    [2, 'the place is a chatbot', { where: ' Chatbot ' }, AI],
    [3, 'a link that works', { claim: LINK, how: 'link' }, LOOKED],
    [3, 'a link that works, without a link', { how: 'link' }, LOOKED],
    [
      3,
      'a link that works, and is wrong',
      { how: 'link', result: 'wrong' },
      LOOKED,
    ],
    [4, 'a quote with said', { claim: QUOTE }, COMPARE],
    [
      4,
      'a quote with according to',
      {
        claim: 'According to the guide, it is "a very quiet place".',
        how: 'source',
      },
      COMPARE,
    ],
    [
      4,
      'a quote with states, in curly marks',
      {
        claim: 'The report states that \u201cthe bridge is very safe\u201d.',
        how: 'source',
      },
      COMPARE,
    ],
    [5, 'a total', { claim: SUM }, SUM_WORDS],
    [5, 'a total without a result', { claim: SUM, result: '' }, SUM_WORDS],
    [5, 'a total that was counted', { claim: SUM, how: 'count' }, SUM_WORDS],
    [6, 'without how', { how: '' }, 'How did you check it?'],
    [6, 'without where', { where: '' }, NO_WHERE],
    [
      6,
      'only spaces for where',
      { where: '  ', how: 'person', result: 'wrong', matters: 'harm' },
      NO_WHERE,
    ],
  ])('AC-10 finding %i: %s', (nr, name, row, words) => {
    const found = findingsFor(row);
    expect(found).toHaveLength(1);
    expect(found[0]).toMatchObject({ nr, row: 'c1', isKept: false });
    expect(found[0].words).toContain(words);
  });

  test.each([
    [1, 'the source was opened', { claim: SOURCE, how: 'source' }],
    [1, 'it was looked up elsewhere', { claim: LINK, how: 'other' }],
    [1, 'no source is named', { how: 'count' }],
    [1, 'it has no result', { ...little, claim: SOURCE, how: '', result: '' }],
    [2, 'a report about AI', { where: 'Report of the city on AI, page 4' }],
    [2, 'a person in the AI team', { where: 'Ann of the AI team' }],
    [2, 'a word with ai in it', { where: 'Email of the mayor' }],
    [3, 'the source was opened', { claim: LINK, how: 'source' }],
    [3, 'it was tried', { claim: LINK, how: 'tried' }],
    [3, 'somebody was asked', { claim: LINK, how: 'person' }],
    [4, 'it was compared', { claim: QUOTE, quote: 'yes' }],
    [4, 'three words', { claim: 'The mayor said "a new bridge" twice.' }],
    [4, 'it is called wrong', { claim: QUOTE, result: 'wrong' }],
    [
      4,
      'nobody said it',
      { claim: 'The button "Save and go to the next page" is blue.' },
    ],
    [
      5,
      'the total is right',
      { claim: '40 adults and 35 children make 75 visitors in total.' },
    ],
    [
      5,
      'the parts are not all of it',
      { claim: 'Of the 80 visitors, 40 came from Ohio and 35 from Texas.' },
    ],
    [
      5,
      'the total is rounded',
      { claim: 'In total about 80 people came: 40 by bus and 35 by car.' },
    ],
    [6, 'it was counted, without where', { how: 'count', where: '' }],
    [6, 'it was tried, without where', { how: 'tried', where: '' }],
    [6, 'it matters little', { ...little, where: '' }],
    [6, "it can't be found", { how: '', where: '', result: 'unknown' }],
  ])('AC-10 finding %i is not there: %s', (nr, name, row) => {
    expect(numbersFor(row)).toEqual([]);
  });

  test.each([
    [2, { claim: SOURCE, how: 'count', where: 'AI chat' }],
    [3, { claim: LINK, how: 'link' }],
  ])('AC-10 finding %i takes the place of finding 1', (nr, row) => {
    expect(numbersFor(row)).toEqual([nr]);
  });

  test('AC-10 a finding names its own claim', () => {
    const item = answerOf([GOOD, { ...GOOD, how: 'ai' }, GOOD]);
    expect(findingsOf(item)).toMatchObject([{ nr: 2, row: 'c2' }]);
    expect(findingsOf(item)[0].words).toContain('Claim 2 was checked');
  });

  test('AC-10 a reason closes all findings of its claim, and of no other', () => {
    const two = { ...GOOD, claim: SUM, where: '' };
    const found = findingsOf(answerOf([{ ...two, keep: REASON }, two]));
    expect(
      found.map(({ nr, row, isKept }) => `${row} ${nr} ${isKept}`).sort(),
    ).toEqual(['c1 5 true', 'c1 6 true', 'c2 5 false', 'c2 6 false']);
  });
});

describe('AC-11: an AI on a claim that can harm somebody', () => {
  test.each([
    ['the check', { how: 'ai' }],
    ['the place', { where: 'AI chat' }],
  ])('AC-11 no reason closes it when it is %s', (name, parts) => {
    const row = { ...GOOD, ...parts, keep: REASON };
    const harm = { ...row, matters: 'harm' };
    expect(findingsFor(harm)).toMatchObject([{ nr: 2, isKept: false }]);
    expect(statusOf(harm)).toBe('Look at what was found');
    expect(findingsFor(row)).toMatchObject([{ nr: 2, isKept: true }]);
    expect(statusOf(row)).toBe('Looked through');
  });

  test('AC-11 a reason does close another finding of such a claim', () => {
    expect(
      findingsFor({ matters: 'harm', claim: SUM, keep: REASON }),
    ).toMatchObject([{ nr: 5, isKept: true }]);
  });
});

describe('AC-14: the tool never says that something is true', () => {
  test('AC-14 not in the status, the counts, the findings or the copies', () => {
    const items = [
      answerOf([GOOD, { ...GOOD, how: 'source' }]),
      answerOf([
        { ...GOOD, claim: SOURCE, how: 'count' },
        { ...GOOD, how: 'ai' },
        { ...GOOD, how: 'link' },
        { ...GOOD, claim: QUOTE },
        { ...GOOD, claim: SUM, where: '' },
      ]),
    ];
    for (const item of items) {
      const said = [
        sheet.status(item),
        nextStep(item)?.message ?? '',
        ...counts(item).map(({ words }) => words),
        ...findingsOf(item).map(({ words }) => words),
        copyChecked(item),
        copyNote(item),
      ].join('\n');
      expect(said).not.toMatch(/\b(true|verified|accurate)\b/i);
    }
  });
});

describe('AC-16: joining two claims', () => {
  const join = (first, second) =>
    joinWithNext(answerOf([first, second, GOOD]), 'c1');

  test('AC-16 both texts are in one claim, and the others stay', () => {
    const before = answerOf([GOOD, { ...GOOD, claim: SOURCE }, GOOD]);
    const copy = structuredClone(before);
    const { item } = joinWithNext(before, 'c1');
    expect(item.claims).toHaveLength(2);
    expect(item.claims[0].claim).toContain(PLAIN);
    expect(item.claims[0].claim).toContain(SOURCE);
    expect(item.claims[1]).toEqual(before.claims[2]);
    expect(before).toEqual(copy);
  });

  test.each([
    ['the second was not checked', GOOD, { claim: SOURCE, matters: 'work' }],
    ['the first was not checked', { claim: SOURCE, matters: 'work' }, GOOD],
    ['the results differ', GOOD, { ...GOOD, result: 'wrong' }],
    ['the checks differ', GOOD, { ...GOOD, how: 'source' }],
    ['one was put to an AI', GOOD, { ...GOOD, how: 'ai' }],
  ])('AC-16 the result is empty when %s', (name, first, second) => {
    const { item, says } = join(first, second);
    expect(item.claims[0].result).toBe('');
    expect(isChecked(item.claims[0])).toBe(false);
    expect(says).toBe(AGAIN);
  });

  test.each([['right'], ['wrong']])(
    'AC-16 the result "%s" stays when both have it with the same check',
    (result) => {
      const { item, says } = join({ ...GOOD, result }, { ...GOOD, result });
      expect(item.claims[0]).toMatchObject({ result, how: 'other' });
      expect(says).toBe('');
    },
  );

  test.each([
    ['little', 'work', 'work'],
    ['work', 'little', 'work'],
    ['work', 'harm', 'harm'],
    ['harm', 'little', 'harm'],
    ['little', 'little', 'little'],
  ])('AC-16 "%s" and "%s" is "%s"', (first, second, matters) => {
    const { item } = join(
      { ...GOOD, matters: first },
      { ...GOOD, matters: second },
    );
    expect(item.claims[0].matters).toBe(matters);
  });
});

describe('R9: changing a claim', () => {
  const before = answerOf([{ ...GOOD, keep: REASON }, GOOD]);

  test('R9 what was said about the old words is emptied, and nothing else', () => {
    const after = changeClaim(before, 'c1', 'It opened in 1988.');
    expect(after.claims).toEqual([
      {
        ...before.claims[0],
        claim: 'It opened in 1988.',
        result: '',
        quote: '',
        done: '',
        keep: '',
      },
      before.claims[1],
    ]);
    expect(before.claims[0].keep).toBe(REASON);
  });

  test('R9 the reason stays when the words are the same', () => {
    expect(changeClaim(before, 'c1', PLAIN).claims).toEqual(before.claims);
  });
});

describe('AC-9: finding the claims again', () => {
  const ANSWER =
    'The museum opened in 1987. The garden is quiet. It has 3 doors. It had 40 visitors.';
  const found = () => findClaims(answerOf([], { text: ANSWER }), newIds());
  const wordsIn = (item) => item.claims.map(({ claim }) => claim);

  test('AC-9 the first time, each claim comes with nothing filled in', () => {
    const { claims } = found();
    expect(claims.map(({ claim }) => claim)).toEqual([
      'The museum opened in 1987.',
      'It has 3 doors.',
      'It had 40 visitors.',
    ]);
    for (const claim of claims) {
      expect(claim).toEqual(
        newRow(sheet, 'claims', claim.id, { claim: claim.claim }),
      );
    }
    expect(new Set(claims.map(({ id }) => id)).size).toBe(3);
  });

  test('AC-9 a second time adds nothing', () => {
    const item = found();
    expect(findClaims(item, () => 'again').claims).toEqual(item.claims);
  });

  test('AC-9 what was filled in stays, and only the new sentence is added', () => {
    const item = found();
    const mine = item.claims.map((claim) => ({
      ...claim,
      ...GOOD,
      claim: claim.claim,
    }));
    const after = findClaims(
      { ...item, claims: mine, text: `${ANSWER} It closed in 1999.` },
      () => 'again',
    );
    expect(after.claims.filter(({ id }) => id !== 'again')).toEqual(mine);
    expect(after.claims.filter(({ id }) => id === 'again')).toMatchObject([
      { claim: 'It closed in 1999.', result: '' },
    ]);
  });

  test('AC-9 a joined claim stays, and its sentences do not come back', () => {
    const item = found();
    const joined = joinWithNext(item, item.claims[0].id).item;
    expect(joined.claims).toHaveLength(2);
    expect(findClaims(joined, () => 'again').claims).toEqual(joined.claims);
  });

  test('AC-9 a changed claim stays as it is', () => {
    const item = found();
    const [first] = item.claims;
    const changed = changeClaim(item, first.id, 'It opened in May 1988.');
    const after = findClaims(changed, () => 'again');
    expect(after.claims.filter(({ id }) => id !== 'again')).toEqual(
      changed.claims,
    );
  });

  test('AC-9 a claim that was removed comes back', () => {
    const item = found();
    const fewer = { ...item, claims: item.claims.slice(1) };
    expect(wordsIn(findClaims(fewer, () => 'again')).sort()).toEqual(
      wordsIn(item).sort(),
    );
  });

  test('AC-9 an answer without words gives no claims', () => {
    expect(findClaims(answerOf([], { text: ' ' }), newIds()).claims).toEqual(
      [],
    );
  });

  test('AC-8 an answer never gets more than 200 claims', () => {
    const text = Array.from({ length: 250 }, (_, nr) => `Room ${nr} is open.`);
    const item = findClaims(
      answerOf([GOOD], { text: text.join(' ') }),
      newIds(),
    );
    expect(item.claims).toHaveLength(200);
    expect(item.claims.some(({ id }) => id === 'c1')).toBe(true);
  });
});

describe('AC-17: the note', () => {
  const times = (count, row) => Array.from({ length: count }, () => row);
  const OPEN = { claim: PLAIN, matters: 'little' };
  const KINDS = {
    checked: GOOD,
    wrong: { ...GOOD, result: 'wrong', done: 'out' },
    unknown: { ...GOOD, result: 'unknown' },
    ai: { ...GOOD, how: 'ai' },
    link: { ...GOOD, how: 'link' },
    open: OPEN,
  };

  // The numbers in the note. What isn't named is 0.
  const numbersIn = (note) => {
    const read = (pattern) => Number(note.match(pattern)?.[1] ?? 0);
    return {
      all: read(/listed (\d+) statements?\b/),
      checked: read(/We checked (\d+)/),
      unknown: read(/(\d+) couldn't be found/),
      noCheck: read(/(\d+) (?:(?:was|were) only put to an AI|only had a link)/),
      open: read(/(\d+) (?:wasn't|weren't) checked/),
    };
  };

  test('AC-17 without claims there is no note', () => {
    expect(copyNote(answerOf([]))).toBe('');
  });

  test('AC-17 the example of the spec', () => {
    // 6 + 1 checked, 1 not found, 2 that are no check and 2 open make 12.
    const item = answerOf([
      ...times(6, GOOD),
      { ...GOOD, result: 'wrong', done: 'corrected' },
      KINDS.unknown,
      KINDS.ai,
      KINDS.link,
      ...times(2, OPEN),
    ]);
    expect(copyNote(item).trim()).toBe(
      "An AI wrote parts of this. We listed 12 statements from it. We checked 7: we found 6 right, and 1 wrong, which was corrected. 1 couldn't be found. 2 were only put to an AI or had a link that opens, which is no check. 2 weren't checked. Other sentences weren't looked at.",
    );
  });

  // The same answers on every run.
  const randomFrom = (start) => {
    let seed = start;
    return (count) => {
      seed = (seed * 48271) % 2147483647;
      return Math.floor((seed / 2147483647) * count);
    };
  };

  test('AC-17 each number is right, for random answers', () => {
    const random = randomFrom(17);
    for (let run = 0; run < 300; run += 1) {
      const names = Object.keys(KINDS);
      const made = Array.from(
        { length: 1 + random(30) },
        () => names[random(names.length)],
      );
      const count = (...some) =>
        made.filter((name) => some.includes(name)).length;
      const note = copyNote(answerOf(made.map((name) => KINDS[name])));
      expect(numbersIn(note), note).toEqual({
        all: made.length,
        checked: count('checked', 'wrong'),
        unknown: count('unknown'),
        noCheck: count('ai', 'link'),
        open: count('open'),
      });
    }
  });

  test('AC-17 the numbers add up to all claims, for any mix of choices', () => {
    const random = randomFrom(83);
    const oneOf = (list) => list[random(list.length)];
    const HOWS = ['source', 'other', 'count', 'person', 'tried', 'link', 'ai'];
    for (let run = 0; run < 500; run += 1) {
      const rows = Array.from({ length: 1 + random(30) }, () => ({
        claim: oneOf([PLAIN, SOURCE, LINK, QUOTE, SUM, '']),
        matters: oneOf(['', 'little', 'work', 'harm']),
        how: oneOf(['', ...HOWS]),
        where: oneOf(['', WHERE, 'AI chat']),
        quote: oneOf(['', 'yes']),
        result: oneOf(['', 'right', 'wrong', 'unknown']),
        done: oneOf(['', 'out', 'corrected', 'left']),
        keep: oneOf(['', REASON]),
      }));
      const note = copyNote(answerOf(rows));
      const { all, checked, unknown, noCheck, open } = numbersIn(note);
      expect(all, note).toBe(rows.length);
      expect(checked + unknown + noCheck + open, note).toBe(rows.length);
    }
  });

  test('AC-17 the claims that were not checked are always named', () => {
    const note = copyNote(answerOf([GOOD, GOOD, OPEN, OPEN, OPEN]));
    expect(note).toContain("3 weren't checked.");
    expect(note).toContain("Other sentences weren't looked at.");
  });

  const DONE = ['taken out', 'corrected', 'still in the text'];
  test.each([
    ['out', ['taken out']],
    ['corrected', ['corrected']],
    ['left', ['still in the text']],
    ['', []],
  ])(
    'R13 what was done is said only when it was chosen: "%s"',
    (done, said) => {
      const row = { ...GOOD, result: 'wrong', done, keep: REASON };
      const note = copyNote(answerOf([row, GOOD]));
      expect(DONE.filter((words) => note.includes(words))).toEqual(said);
    },
  );
});

describe('AC-19: what was checked', () => {
  test('AC-19 each claim has its result, how, where and what was found', () => {
    const text = copyChecked(
      answerOf([
        GOOD,
        {
          ...GOOD,
          claim: SUM,
          how: 'person',
          where: 'The guard',
          result: 'wrong',
        },
        {
          ...GOOD,
          claim: LINK,
          how: 'source',
          where: 'Page 3',
          result: 'unknown',
        },
      ]),
    );
    const places = [PLAIN, SUM, LINK].map((claim) => text.indexOf(claim));
    expect(places).not.toContain(-1);
    expect(places).toEqual([...places].sort((a, b) => a - b));
    const [first, second, third] = [
      text.slice(places[0], places[1]),
      text.slice(places[1], places[2]),
      text.slice(places[2]),
    ];
    expect(first).toMatch(/\bright\b/i);
    expect(first).toContain('I looked it up somewhere else');
    expect(first).toContain(WHERE);
    expect(second).toMatch(/\bwrong\b/i);
    expect(second).toContain('I asked somebody who knows');
    expect(second).toContain('The guard');
    expect(second).toContain(SUM_WORDS);
    expect(third).toMatch(/can't be found/i);
    expect(third).toContain('I opened the source it names');
    expect(third).toContain('Page 3');
    expect(text).not.toContain('Not checked');
  });

  test('AC-19 a claim without a result says "Not checked"', () => {
    const text = copyChecked(answerOf([{ claim: PLAIN, matters: 'work' }]));
    expect(text).toContain(PLAIN);
    expect(text).toContain('Not checked');
  });

  test('R13 no line starts with a mark that means something elsewhere', () => {
    const odd = [
      '=1+1 is 2',
      '+5 points',
      '-5 degrees',
      '@anna wrote 3 books',
      '# 3 doors',
      '| 3 |',
    ];
    const text = copyChecked(
      answerOf(odd.map((claim) => ({ ...GOOD, claim, where: claim }))),
    );
    const lines = text.split('\n').filter((line) => line.trim());
    for (const claim of odd) expect(text).toContain(claim);
    for (const line of lines) expect(line).toMatch(/^\s*[•A-Z]/);
  });
});
