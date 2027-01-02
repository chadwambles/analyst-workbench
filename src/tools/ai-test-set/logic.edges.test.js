// The edges of R1, R4, R8, R9 and R10 in specs/ai-test-set.md, and of what leaves the tool.
import { afterEach, describe, expect, test, vi } from 'vitest';
import { csvRows, toMarkdown } from '../../lib/sheet/out.js';
import { createItem, newRow } from '../../lib/sheet/work.js';
import { today } from './days.js';
import { questionsJsonl } from './files.js';
import { counts, nextStep, sheet, withoutTries } from './logic.js';

const question = (id, parts) =>
  newRow(sheet, 'questions', id, {
    ask: `What is the rule of ${id}?`,
    must: 'The 14 days of the policy',
    kind: 'ordinary',
    ...parts,
  });
const result = (of, version, parts) =>
  newRow(sheet, 'results', `${version}-${of}`, {
    question: of,
    version,
    ...parts,
  });
const setOf = (questions, parts) => ({
  ...createItem(sheet, 's', ''),
  title: 'Mine',
  questions: questions.map((one, index) => question(`q${index + 1}`, one)),
  versions: ['v1', 'v2'].map((id) =>
    newRow(sheet, 'versions', id, { name: id }),
  ),
  ...parts,
});

describe('R9: the day of today', () => {
  afterEach(() => vi.useRealTimers());
  test.each([
    [new Date(2027, 2, 4, 12), '2027-03-04'],
    [new Date(2027, 11, 31, 23, 59), '2027-12-31'],
    [new Date(2028, 0, 1, 0, 1), '2028-01-01'],
  ])('%s', (now, day) => {
    vi.useFakeTimers({ now });
    expect(today()).toBe(day);
  });
});

test('R10: taking back the tries of one question in one version', () => {
  const results = [
    result('q1', 'v1', { right: '2' }),
    result('q1', 'v2', { wrong: '1' }),
    result('q2', 'v1', { right: '1' }),
  ];
  const item = setOf([{}, {}], { results });
  expect(withoutTries(item, 'q1', 'v1')).toEqual({
    ...item,
    results: [results[1], results[2]],
  });
  expect(withoutTries(item, 'q2', 'v2').results).toEqual(results);
});

describe('R3: "Go to Results" goes to the first open question to judge', () => {
  test('a closed one is passed over', () =>
    expect(nextStep(setOf([{ closed: 'yes' }, {}])).goTo).toEqual({
      place: 'v2-q2',
    }));
  test('one whose tries are all 0 has no result', () =>
    expect(
      nextStep(
        setOf([{}, {}, {}], {
          results: [
            result('q1', 'v2', { right: '1' }),
            result('q2', 'v2', { right: '0', partly: '0', wrong: '0' }),
          ],
        }),
      ).goTo,
    ).toEqual({ place: 'v2-q2' }));
});

test('R4: the three counts can be told apart', () =>
  expect(
    counts(setOf([{}, {}, { closed: 'yes' }])).map(({ id, count }) => [
      id,
      count,
    ]),
  ).toEqual([
    ['questions', 3],
    ['closed', 1],
    ['versions', 2],
  ]));

describe('R9: text that is no day is named', () => {
  const about = (...questions) => sheet.about(setOf(questions));
  test('each with its question', () =>
    expect(
      about(
        {},
        { closed: 'yes', opened: ' soon ' },
        { closed: 'yes', opened: '2027-02-30' },
      ),
    ).toBe(
      '"soon" is no day, so question 2 stays closed. "2027-02-30" is no day, so question 3 stays closed.',
    ));
  test('nothing else is', () =>
    expect(
      about(
        { opened: 'soon' },
        { closed: 'yes' },
        { closed: 'yes', opened: '  ' },
        { closed: 'yes', opened: '2027-03-14' },
      ),
    ).toBe(''));
});

describe('R14: results in a file', () => {
  const settle = (...results) => sheet.settle(setOf([{}, {}], { results }));
  test('two rows of one question and version are added up', () => {
    const { results } = settle(
      result('q1', 'v1', { right: '1', partly: '2', wrong: '3' }),
      result('q1', 'v2', { right: '5' }),
      result('q1', 'v1', { right: '4', partly: '5', wrong: '1' }),
    );
    expect(
      results.map(({ version, right, partly, wrong }) =>
        [version, right, partly, wrong].join(' '),
      ),
    ).toEqual(['v1 5 7 4', 'v2 5 0 0']);
  });
  test('20 tries fit, and with 21 the question is named', () => {
    expect(settle(result('q2', 'v1', { right: '20' })).problem).toBeUndefined();
    expect(
      settle(result('q2', 'v1', { right: '20', wrong: '1' })).problem,
    ).toBe('Question 2 has 21 tries in one version. The most is 20.');
  });
  test.each([
    ['question', '', 'v1'],
    ['version', 'q1', ''],
  ])('one without a %s is refused', (_, of, version) =>
    expect(settle(result(of, version, { right: '1' })).problem).toBe(
      'A result needs the number of a question and a version.',
    ),
  );
});

test('the CSV has what was found and has no reason yet', () => {
  const item = setOf([
    { must: 'good' },
    { must: 'clear', keep: 'We all know' },
    { kind: 'refuse', must: 'No' },
  ]);
  const found = csvRows(sheet, { sets: [item] }).map((row) => row.found);
  expect(found[0]).toBe(
    'If the answer must be exactly this, put it in quotation marks. If not: what do you look for? Such as a number, a name or a sentence. What does a good answer say here? Such as "I can\'t see orders", and where to go instead.',
  );
});

test('the Markdown has a column for reasons only when there is one', () => {
  const heading = (keep) =>
    toMarkdown(sheet, setOf([{ keep }]))
      .split('\n')
      .find((line) => line.startsWith('| What goes in'));
  expect(heading('  ')).toBe(
    '| What goes in | A good answer must have | It may never have | Kind | Closed | Opened on | Why it is here |',
  );
  expect(heading('We all know')).toContain("| Why it's fine |");
});

test('R12: the kind and "closed" of each line in the JSON Lines', () => {
  const lines = questionsJsonl(
    setOf([
      {},
      { kind: 'unknown', closed: 'yes' },
      { kind: '', closed: 'yes', opened: '2027-03-14' },
    ]),
    { withClosed: true },
  );
  expect(
    lines
      .trim()
      .split('\n')
      .map((line) => JSON.parse(line))
      .map(({ kind, closed }) => [kind, closed]),
  ).toEqual([
    ['Ordinary', 'no'],
    ["Can't know the answer", 'yes'],
    ['', 'yes'],
  ]);
});
