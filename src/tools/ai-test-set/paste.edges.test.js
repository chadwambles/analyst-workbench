// The edges of pasting in R10 in specs/ai-test-set.md.
import { describe, expect, test } from 'vitest';
import { createItem, newRow } from '../../lib/sheet/work.js';
import { sheet } from './logic.js';
import { readAnswers, readResults } from './paste.js';

const item = {
  ...createItem(sheet, 's', ''),
  questions: Array.from({ length: 12 }, (_, index) =>
    newRow(sheet, 'questions', `q${index + 1}`, { ask: `Is it ${index}?` }),
  ),
};
const tries = (...all) =>
  all.map(([question, judgment]) => ({ question, judgment }));

describe('the number of a question', () => {
  test.each([
    '12\tright',
    '12.\tright',
    'Question 12\tright',
    '#12\tright',
    'nr. 12\tright',
    'nr.12\tright',
    '12;right',
    '12 right',
  ])('"%s" is a try of question 12', (text) =>
    expect(readResults(text, item)).toEqual({
      tries: tries(['q12', 'right']),
      problems: [],
    }),
  );
  test.each(['My question 3', 'Question 3 or 4', '3 or 4'])(
    '"%s" is not the number of one question',
    (words) =>
      expect(readResults(`1\tright\n${words}\tright`, item)).toEqual({
        tries: tries(['q1', 'right']),
        problems: [`Row 2: there is no question ${words}.`],
      }),
  );
});

describe('lines', () => {
  test.each([
    ['of Windows', '\r\n'],
    ['of an old Mac', '\r'],
  ])('the lines %s are rows', (_, end) => {
    expect(readResults(['1,right', '2,wrong'].join(end), item)).toEqual({
      tries: tries(['q1', 'right'], ['q2', 'wrong']),
      problems: [],
    });
    expect(readAnswers(['1\tYes', '2\tNo'].join(end), item)).toEqual({
      answers: [
        { question: 'q1', answer: 'Yes' },
        { question: 'q2', answer: 'No' },
      ],
      problems: [],
    });
  });
  test('an empty row is not a row that does not fit', () =>
    expect(readResults('1\tright\n\n \t \n2\twrong', item)).toEqual({
      tries: tries(['q1', 'right'], ['q2', 'wrong']),
      problems: [],
    }));
  test('only the first row can be a heading', () => {
    expect(readResults('1\tright\nQuestion\tResult', item).problems).toEqual([
      'Row 2: there is no question Question.',
    ]);
    expect(readResults('Our question\tResult', item).problems).toEqual([
      'Row 1: there is no question Our question.',
    ]);
  });
});

describe('AC-12: what does not fit is named', () => {
  test.each([
    ['\tright', 'Row 2 has no number of a question.'],
    ['13\tright', 'Row 2: there is no question 13.'],
    ['3\t', 'Row 2 has no result.'],
    ['3\t  ', 'Row 2 has no result.'],
    [
      '3\t splendid ',
      'Row 2: "splendid" is no result. Write right, partly or wrong.',
    ],
    [
      '3\t"right',
      'Row 2 has a quotation mark that never closes. Take it out, or close it.',
    ],
  ])('a result: %j', (row, problem) =>
    expect(readResults(`1\tright\n${row}`, item)).toEqual({
      tries: tries(['q1', 'right']),
      problems: [problem],
    }),
  );
  test.each([
    ['\tYes', 'Row 2 has no number of a question.'],
    ['3\t', 'Row 2 has no answer.'],
    ['3\t  ', 'Row 2 has no answer.'],
  ])('an answer: %j', (row, problem) =>
    expect(readAnswers(`1\tYes\n${row}`, item)).toEqual({
      answers: [{ question: 'q1', answer: 'Yes' }],
      problems: [problem],
    }),
  );
});

test.each([['Question 3a'], ['Question 30 or 40'], ['#x1']])(
  'a first row that names no question is said, and not taken for a heading: %s',
  (words) => {
    expect(
      readResults(`${words}\tright`, { questions: [{ id: 'a' }] }),
    ).toEqual({
      tries: [],
      problems: [`Row 1: there is no question ${words}.`],
    });
  },
);
test.each([['No.'], ['No'], ['Nr'], ['Question'], ['#']])(
  'a heading is left out: %s',
  (words) => {
    expect(
      readResults(`${words}\tResult\n1\tright`, { questions: [{ id: 'a' }] }),
    ).toEqual({ tries: [{ question: 'a', judgment: 'right' }], problems: [] });
  },
);
