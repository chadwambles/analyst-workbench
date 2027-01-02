import { describe, expect, test } from 'vitest';
import { createItem, newRow } from '../../lib/sheet/work.js';
import { dayInWords } from './days.js';
import { sheet } from './logic.js';
import samples from './sample.json';
import {
  changeOf,
  closedLine,
  judgedAs,
  kindRows,
  openingLine,
  resultText,
  summaryOf,
  totalsOf,
} from './says.js';

// results: for each version, [right, partly, wrong] of each question, or null.
function setOf(results, { questions = {}, versions = [] } = {}) {
  const count = Math.max(0, ...results.map((row) => row.length));
  return {
    ...createItem(sheet, 's', ''),
    title: 'Mine',
    questions: Array.from({ length: count }, (_, index) =>
      newRow(sheet, 'questions', `q${index + 1}`, {
        ask: 'Hello?',
        kind: 'ordinary',
        ...questions[index + 1],
      }),
    ),
    versions: results.map((_, index) =>
      newRow(sheet, 'versions', `v${index + 1}`, versions[index] ?? {}),
    ),
    results: results.flatMap((row, version) =>
      row.flatMap((tries, index) =>
        tries
          ? [
              newRow(sheet, 'results', `r${version}-${index}`, {
                question: `q${index + 1}`,
                version: `v${version + 1}`,
                right: String(tries[0]),
                partly: String(tries[1]),
                wrong: String(tries[2]),
              }),
            ]
          : [],
      ),
    ),
  };
}
const R = [1, 0, 0];
const W = [0, 0, 1];
const many = (right, wrong) => [
  ...Array(right).fill(R),
  ...Array(wrong).fill(W),
];
const CLOSED = (opened) => ({ closed: 'yes', opened });

describe('R11: the total', () => {
  test('with its tries and its range', () => {
    const item = setOf([many(26, 6)]);
    expect(totalsOf(item, 'v1')).toEqual([
      '26 of 32 right, with 1 try each. That is 81 percent. With 32 questions, it could be 65 to 91 percent for questions like these.',
    ]);
    expect(summaryOf(item, 'v1')).toBe('26 of 32 right, 81 percent');
  });
  test('more tries, and different numbers of them', () => {
    expect(totalsOf(setOf([Array(5).fill([3, 0, 0])]), 'v1')[0]).toContain(
      '5 of 5 right in all 3 tries.',
    );
    expect(totalsOf(setOf([[...many(4, 0), [2, 0, 0]]]), 'v1')[0]).toContain(
      '5 of 5 right. Not every question had the same number of tries.',
    );
  });
  test('no percentage under 5 questions', () => {
    const item = setOf([many(3, 1)]);
    expect(totalsOf(item, 'v1')).toEqual([
      '3 of 4 right, with 1 try each. With fewer than 5 questions, a percentage says too little.',
    ]);
    expect(summaryOf(item, 'v1')).toBe('3 of 4 right');
    expect(kindRows(item, 'v1')).toEqual([
      {
        id: 'ordinary',
        cells: ['Ordinary', '3 of 4', 'too few to say', ''],
        quietAt: 2,
      },
    ]);
  });
  test('the opened closed ones come first', () => {
    const item = setOf([many(6, 0)], {
      questions: { 6: CLOSED('2027-03-14') },
    });
    expect(totalsOf(item, 'v1')).toEqual([
      'On the closed questions: 1 of 1 right, with 1 try each. With fewer than 5 questions, a percentage says too little.',
      expect.stringMatching(/^On the open questions: 5 of 5 right/),
    ]);
  });
  test('nothing without a result', () => {
    const item = setOf([[null, null]]);
    expect(totalsOf(item, 'v1')).toEqual([]);
    expect(summaryOf(item, 'v1')).toBe('no results yet');
    expect(resultText(item, dayInWords)).toBe(null);
  });
});

describe('R11: two versions', () => {
  test('AC-16: one answer of 20 can be chance', () => {
    const change = changeOf(setOf([many(15, 5), many(16, 4)]), 'v2');
    expect(change.parts[0]).toMatchObject({ worse: [], better: [16] });
    expect(change.name).toBe('Version 1');
    expect(change.parts[0].lines[0]).toBe(
      '1 got better, 0 got worse, 19 stayed the same.',
    );
    expect(change.parts[0].lines[1]).toMatch(
      /^The difference is 5 points more\. It could be from \d+ points less to \d+ points more\. That can be chance\.$/,
    );
  });
  test('much better is more than chance', () => {
    const [, line] = changeOf(setOf([many(5, 25), many(28, 2)]), 'v2').parts[0]
      .lines;
    expect(line).toMatch(
      /be between \d+ and \d+ points more\. That is more than chance would easily give/,
    );
    const [, less] = changeOf(setOf([many(28, 2), many(5, 25)]), 'v2').parts[0]
      .lines;
    expect(less).toMatch(
      /points less\. It could be between \d+ and \d+ points less/,
    );
  });
  test('AC-17: only questions with a result in both count', () => {
    const change = changeOf(
      setOf([
        [R, R, null, W],
        [W, null, R, R],
      ]),
      'v2',
    );
    expect(change.parts[0]).toMatchObject({
      worse: [1],
      better: [4],
      lines: [
        '1 got better, 1 got worse, 0 stayed the same.',
        'With fewer than 5 questions in both, nobody can say if that is chance.',
      ],
    });
  });
  test('AC-18: another number of tries is named, and not compared', () => {
    const change = changeOf(
      setOf([
        [R, R, R],
        [[2, 0, 1], [3, 0, 0], R],
      ]),
      'v2',
    );
    expect(change.parts[0].worse).toEqual([]);
    expect(change.parts[0].skipped).toEqual([
      "Questions 1 and 2 had 1 try before and 3 now, so they aren't compared.",
    ]);
    const one = changeOf(setOf([[[2, 0, 0]], [R]]), 'v2');
    expect(one.parts[0].lines).toEqual([]);
    expect(one.parts[0].skipped).toEqual([
      "Question 1 had 2 tries before and 1 now, so it isn't compared.",
    ]);
  });
  test('the first version has nothing before it', () => {
    expect(changeOf(setOf([[R], [R]]), 'v1')).toBe(null);
  });
  test('nothing in both, nothing to say', () => {
    expect(
      changeOf(
        setOf([
          [R, null],
          [null, R],
        ]),
        'v2',
      ),
    ).toBe(null);
  });
});

describe('AC-10: a version after the opening', () => {
  const opened = { questions: { 1: CLOSED('2027-03-14') } };
  const line = (versions, id = `v${versions.length}`) =>
    openingLine(
      setOf(
        versions.map(() => [R, R]),
        { ...opened, versions: versions.map((when) => ({ when })) },
      ),
      id,
      dayInWords,
    );
  test('with a later day, it says what that means', () => {
    expect(line(['2027-03-02', '2027-03-20'])).toBe(
      "The closed questions were opened on 14 March 2027, before this version. If you changed something because of them, they can't show any more how it does on something new. Add new closed ones.",
    );
  });
  test('without a day, or on the same day, it can only say "if"', () => {
    for (const when of ['', '2027-03-14', 'soon'])
      expect(line([when])).toContain(
        'on 14 March 2027. If this version was made after that, and you changed',
      );
  });
  test('an earlier one is fine, also before one with an earlier day', () => {
    expect(line(['2027-03-02'])).toBe(null);
    expect(line(['', '2027-03-02'], 'v1')).toBe(null);
  });
  test('nothing was opened', () => {
    expect(openingLine(setOf([[R]]), 'v1', dayInWords)).toBe(null);
  });
});

test.each([
  [undefined, 'no result yet'],
  [[0, 0, 0], 'no result yet'],
  [[1, 0, 0], 'right in 1 try'],
  [[3, 0, 0], 'right in all 3 tries'],
  [[2, 0, 1], 'sometimes right, 2 of 3'],
  [[0, 2, 0], 'only partly right'],
  [[0, 0, 2], 'not right'],
])('AC-14: the word at the end of a line for %s', (tries, words) => {
  const [right, partly, wrong] = (tries ?? []).map(String);
  expect(judgedAs(tries && { right, partly, wrong })).toBe(words);
});

test('the line about closed questions', () => {
  const line = (questions) =>
    closedLine(setOf([[R, R, R]], { questions }), dayInWords);
  expect(line({})).toBe('None is closed.');
  expect(line({ 1: CLOSED(''), 2: CLOSED('') })).toBe(
    '2 closed. None is opened yet.',
  );
  expect(line({ 1: CLOSED('2027-03-14'), 2: CLOSED('') })).toBe(
    '1 opened on 14 March 2027. 1 closed after that.',
  );
});

test('AC-19: no result is called good, bad or a pass', () => {
  for (const set of samples.sets)
    expect(resultText(set, dayInWords) ?? '').not.toMatch(
      /\b(?:good|bad|great|poor|pass(?:ed)?|fail(?:ed)?|enough|excellent)\b/i,
    );
});
