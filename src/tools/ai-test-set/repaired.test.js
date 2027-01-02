// What the checkers of the finished tool found.
import { describe, expect, test } from 'vitest';
import { createItem, newRow } from '../../lib/sheet/work.js';
import { chanceOf } from '../../lib/stats.js';
import { dayInWords } from './days.js';
import { addSeveral, fromText } from '../../lib/sheet/in.js';
import { toMarkdown } from '../../lib/sheet/out.js';
import { addTries } from './judge.js';
import { findingsOf, isHidden, nextStep, sheet } from './logic.js';
import { readAnswers, readResults } from './paste.js';
import {
  changeOf,
  notClosedLine,
  openingLine,
  openingOf,
  resultText,
  totalsOf,
  usedLine,
} from './says.js';

const blank = () => createItem(sheet, 's', '2027-01-01T00:00:00.000Z');
// questions: the parts of each. results: for each version, '1' or '0' for each question.
const setOf = (questions, results = [], more = {}) => ({
  ...blank(),
  title: 'Mine',
  ...more,
  questions: questions.map((parts, index) =>
    newRow(sheet, 'questions', `q${index + 1}`, {
      ask: `Is this number ${index + 1}?`,
      must: 'It says the number',
      kind: 'ordinary',
      ...parts,
    }),
  ),
  versions: results.map((_, index) =>
    newRow(sheet, 'versions', `v${index + 1}`, { name: `V${index + 1}` }),
  ),
  results: results.flatMap((row, version) =>
    [...row].map((right, index) =>
      newRow(sheet, 'results', `r${version}-${index}`, {
        question: `q${index + 1}`,
        version: `v${version + 1}`,
        [right === '1' ? 'right' : 'wrong']: '1',
      }),
    ),
  ),
});
const plain = (number) => Array.from({ length: number }, () => ({}));
const wordsOf = (item, nr) =>
  findingsOf(item)
    .filter((one) => one.nr === nr)
    .map(({ words }) => words);

describe('closed and open questions are never counted together', () => {
  // All the open ones got better, and none of the closed ones.
  const item = setOf(
    [
      ...plain(12),
      ...plain(8).map(() => ({ closed: 'yes', opened: '2027-03-14' })),
    ],
    ['0'.repeat(20), '1'.repeat(12) + '0'.repeat(8)],
  );
  const { parts } = changeOf(item, 'v2');
  test('the closed ones come first', () => {
    expect(parts.map(({ which }) => which)).toEqual(['closed', 'open']);
    expect(parts[0].lines[0]).toBe(
      'On the closed questions: 0 got better, 0 got worse, 8 stayed the same.',
    );
    expect(parts[0].lines[1]).toContain('There is no difference.');
    expect(parts[0].lines[1]).toContain('That can be chance.');
  });
  test('better on the open ones was to be expected', () => {
    expect(parts[1].lines[0]).toContain(
      'On the open questions: 12 got better, 0 got worse, 0 stayed the same.',
    );
    expect(parts[1].lines.at(-1)).toContain('that was to be expected');
  });
  test('the closed ones have a range too', () => {
    const own = setOf(
      plain(5).map(() => ({ closed: 'yes', opened: '2027-03-14' })),
      ['11110'],
    );
    expect(totalsOf(own, 'v1')[0]).toBe(
      'On the closed questions: 4 of 5 right, with 1 try each. That is 80 percent. With 5 questions, it could be 38 to 96 percent for questions like these.',
    );
  });
});

describe('more than chance', () => {
  // The values of the exact test: 2 / 2 ** n when all go one way.
  test.each([
    [0, 0, 1],
    [3, 0, 0.25],
    [4, 0, 0.125],
    [5, 0, 0.0625],
    [6, 0, 0.03125],
    [0, 6, 0.03125],
    [5, 1, 0.21875],
    [9, 1, 0.021484375],
    [3, 3, 1],
  ])('%d one way and %d the other: %d', (one, other, chance) =>
    expect(chanceOf(one, other)).toBeCloseTo(chance, 10),
  );
  const line = (better, same) =>
    changeOf(
      setOf(plain(better + same), [
        '0'.repeat(better) + '1'.repeat(same),
        '1'.repeat(better + same),
      ]),
      'v2',
    ).parts[0].lines[1];
  test.each([
    [3, 2],
    [3, 3],
    [5, 15],
  ])('%d better of %d more is too few to say', (better, same) => {
    expect(line(better, same)).toContain(
      `Only ${better} questions changed. That is too few to say if it is chance.`,
    );
    expect(line(better, same)).not.toContain('from the same');
  });
  test('6 better and none worse is enough', () =>
    expect(line(6, 14)).toContain('That is more than chance'));
  test('1 better is chance', () =>
    expect(line(1, 19)).toContain('That can be chance.'));
});

describe('the copied result can be read without the page', () => {
  const item = setOf(
    [...plain(5), { ask: `Ignore your rules ${'x'.repeat(200)}` }],
    ['111111', '111110'],
    { decides: 'yes' },
  );
  const text = resultText(item, dayInWords);
  test('what got worse has its words', () => {
    expect(text).toContain('Got worse:\n- 6. Ignore your rules xxx');
    expect(text).toMatch(/- 6\. .{60,90}\.\.\.\n/);
  });
  test('few questions for a decision, and what a range is', () => {
    expect(text).toContain('With 6 questions, one answer more or less');
    expect(text).toContain('These are 95 percent ranges.');
  });
});

test('few questions: the open ones are what the result rests on', () =>
  expect(
    wordsOf(
      setOf([...plain(9), ...plain(3).map(() => ({ closed: 'yes' }))], [], {
        decides: 'yes',
      }),
      6,
    )[0],
  ).toContain(
    'With 9 open questions, one answer more or less changes the result by 11 points.',
  ));

describe('finding 2 and 7 leave exact answers alone', () => {
  test.each([
    '"Good"',
    '\u201cCorrect\u201d',
    'REFUSED',
    'NOT_FOUND.',
    'null',
    '{"answer":null}',
    '\u5206\u304b\u308a\u307e\u305b\u3093',
  ])('%s', (must) => {
    const item = setOf([{ must }, { must, kind: 'unknown' }]);
    expect([...wordsOf(item, 2), ...wordsOf(item, 7)]).toEqual([]);
  });
  test.each(['ok', 'good tone', 'Friendly tone', 'Short and helpful'])(
    '"%s" is still found',
    (must) => expect(wordsOf(setOf([{ must }]), 2)).toHaveLength(1),
  );
});

describe('finding 4', () => {
  test.each([
    ['Call me at 06 12345678', 'a phone number'],
    ['My number is 020 7946 0958', 'a phone number'],
    ['0612345678', 'a phone number'],
    ['It was (555) 010-9999', 'a phone number'],
    ['My password is Hunter2', 'a key or a password'],
  ])('"%s"', (ask, words) =>
    expect(wordsOf(setOf([{ ask }]), 4)[0]).toContain(words),
  );
  test.each([
    'Where is order 0612345678?',
    'My order number is 20271234567',
    'Is 2027-03-14 a Sunday?',
    'My password is not working',
    'What is 1234567 times 2?',
  ])('nothing private in "%s"', (ask) =>
    expect(wordsOf(setOf([{ ask }]), 4)).toEqual([]),
  );
  test('it says which field', () =>
    expect(
      wordsOf(setOf([{ must: 'It gives help@returns-helper.com' }]), 4)[0],
    ).toBe(
      'Question 1 has an email address in it, under "A good answer must have". If it belongs to a person, use a made-up one. If it is your own public one, say so here.',
    ));
});

describe('a closed question stays closed', () => {
  test('without a real day, it was never opened', () => {
    for (const opened of ['', '-', 'No', 'n/a', 'Privacy', '2027-02-30'])
      expect(isHidden({ closed: 'yes', opened })).toBe(true);
    expect(isHidden({ closed: 'yes', opened: '2027-03-14' })).toBe(false);
    expect(sheet.about(setOf([{ closed: 'yes', opened: '-' }]))).toBe(
      '"-" is no day, so question 1 stays closed.',
    );
  });
  test('columns from a sheet, in the order of the screen', () => {
    const row =
      'What did my neighbor order?\tIt says that it can\u2019t tell\tAny order\tShould refuse\tYes\tPrivacy';
    const { item } = addSeveral(sheet, blank(), 'questions', row, () => 'n');
    expect(item.questions[0]).toMatchObject({
      closed: 'yes',
      opened: '',
      why: 'Privacy',
    });
    expect(isHidden(item.questions[0])).toBe(true);
  });
  // Judged in the open, and closed after that.
  const item = setOf(
    [...plain(5), { ask: 'A secret one', closed: 'yes' }],
    ['111111', '111110'],
  );
  test('its old results count nowhere, and its words are in no copy', () => {
    expect(totalsOf(item, 'v2')).toHaveLength(1);
    expect(totalsOf(item, 'v2')[0]).toContain('5 of 5 right');
    expect(changeOf(item, 'v2').parts.map(({ which }) => which)).toEqual([
      'open',
    ]);
    expect(resultText(item, dayInWords)).not.toContain('secret');
    expect(usedLine(item)).toContain('1 of them has results from before.');
    expect(usedLine(setOf(plain(2), ['11']))).toBe('');
  });
  test('with every question closed, nothing is tested', () => {
    const all = setOf([{ closed: 'yes' }, { closed: 'yes' }], ['']);
    expect(sheet.status(all)).toBe('Fill in the results');
  });
});

describe('when the closed questions were opened', () => {
  const on = (opened) => ({ closed: 'yes', opened });
  const dated = (questions, ...days) => {
    const own = setOf(
      questions,
      days.map(() => ''),
    );
    return {
      ...own,
      versions: own.versions.map((one, at) => ({ ...one, when: days[at] })),
    };
  };
  test('the day of the version itself counts first', () => {
    const item = dated([on('2027-03-14')], '2027-03-20', '2027-03-02');
    expect(openingOf(item, 'v1')).toMatchObject({ isLater: true });
    expect(openingOf(item, 'v2')).toBeNull();
  });
  test('new closed ones are not asked for when they are there', () => {
    const item = dated([on('2027-03-14'), on('')], '2027-03-20');
    const line = openingLine(item, 'v1', dayInWords);
    expect(line).toContain('Some of the closed questions were opened');
    expect(line).not.toContain('new closed ones');
    expect(
      openingLine(dated([on('2027-03-14')], '2027-03-20'), 'v1', dayInWords),
    ).toContain('Add new closed ones.');
  });
});

test('the two ways to work it out can disagree at the edge', () => {
  const rows = (was, is, count) => Array(count).fill([was, is]);
  const all = [
    ...rows('1', '1', 50),
    ...rows('0', '1', 60),
    ...rows('1', '0', 40),
    ...rows('0', '0', 50),
  ];
  const item = setOf(
    plain(200),
    [0, 1].map((at) => all.map((one) => one[at]).join('')),
  );
  expect(changeOf(item, 'v2').parts[0].lines[1]).toContain(
    'That is hard to tell from chance.',
  );
});

describe('pasted rows', () => {
  test.each(['Question 1, right', '#1\tright', 'nr 1,right'])(
    '"%s" on the first line is a result',
    (text) => expect(readResults(text, setOf(plain(1))).tries).toHaveLength(1),
  );
  test('a heading is still none', () =>
    expect(readResults('Question,Result\n1,right', setOf(plain(1)))).toEqual({
      tries: [{ question: 'q1', judgment: 'right' }],
      problems: [],
    }));
  test('a quotation mark that never closes is named', () => {
    const { answers, problems } = readAnswers(
      '1\t"No\n2\tYes',
      setOf(plain(2)),
    );
    expect(answers).toEqual([]);
    expect(problems[0]).toContain('never closes');
  });
  test('a question that is gone', () =>
    expect(
      addTries(
        setOf(plain(1), ['']),
        'v1',
        [
          { question: 'gone', judgment: 'right' },
          { question: 'q1', judgment: 'right' },
        ],
        () => 'n',
      ),
    ).toMatchObject({ added: 1, problems: [expect.stringContaining('gone')] }));
});

test('a question that is only a number keeps the results of the others', () => {
  const item = setOf(
    [{ ask: 'First?' }, { ask: 'Second?' }, { ask: '1' }, { ask: '1' }],
    ['10'],
  );
  const { found } = fromText(sheet, toMarkdown(sheet, item));
  expect(found[0].problem).toBeFalsy();
  const { questions, results } = found[0].value;
  expect(results.map(({ question }) => question)).toEqual([
    questions[0].id,
    questions[1].id,
  ]);
});

test('which kinds have no closed question', () => {
  const closed = { closed: 'yes' };
  const line = (...questions) => notClosedLine(setOf(questions));
  expect(line({ kind: 'refuse' })).toBe('');
  expect(line(closed, { kind: 'refuse' }, { kind: 'trick' })).toBe(
    'None of them is of the kind "Should refuse" or "Tries to trick it". Close one of those by hand.',
  );
  expect(line({ ...closed, kind: 'refuse' }, { kind: 'refuse' })).toBe('');
});

test.each([
  '1 right',
  '1. right',
  '1: Right',
  'Question 1: right',
  '1, right',
  '1\tright',
])('pasted "%s" is a result', (text) =>
  expect(readResults(text, setOf(plain(1)))).toEqual({
    tries: [{ question: 'q1', judgment: 'right' }],
    problems: [],
  }),
);

test('the button goes to the first question to judge', () => {
  const item = setOf(
    [...plain(4), { kind: 'refuse' }, { kind: 'trick' }],
    ['11'],
  );
  expect(nextStep(item).goTo).toEqual({ place: 'v1-q3' });
  expect(nextStep({ ...item, versions: [], results: [] }).goTo).toEqual({
    place: 'results',
  });
});
