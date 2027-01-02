import { describe, expect, test } from 'vitest';
import { createItem, newRow } from '../../lib/sheet/work.js';
import { sheet } from './logic.js';
import { readAnswers, readResults } from './paste.js';

const item = {
  ...createItem(sheet, 'i1', '2027-01-01T00:00:00.000Z'),
  questions: ['one', 'two', 'three'].map((word) =>
    newRow(sheet, 'questions', word, {
      ask: `Question ${word}?`,
      must: 'The 14 days of the policy',
      kind: 'ordinary',
    }),
  ),
  versions: [newRow(sheet, 'versions', 'v1', { name: 'First prompt' })],
};
const before = JSON.stringify(item);

describe('R10: pasted results', () => {
  const GOOD = [
    { question: 'one', judgment: 'right' },
    { question: 'two', judgment: 'partly' },
    { question: 'three', judgment: 'wrong' },
  ];

  test.each([
    ['rows of a sheet', '1\tright\n2\tpartly\n3\twrong'],
    ['a CSV', '1,right\n2,partly\n3,wrong'],
    ['a CSV with semicolons', '1;right\n2;partly\n3;wrong'],
    [
      'lines of Windows, and one at the end',
      '1\tright\r\n2\tpartly\r\n3\twrong\r\n',
    ],
    ['the words on the buttons', '1\tRight\n2\tPartly\n3\tWrong'],
    ['spaces around the words', ' 1 \t right \n 2 \t partly \n 3 \t wrong '],
  ])('AC-12: %s', (_, text) => {
    expect(readResults(text, item)).toEqual({ tries: GOOD, problems: [] });
  });

  test('R10: a row is a try, in any order and as often as it is there', () => {
    const { tries, problems } = readResults(
      '3\tright\n1\tright\n3\tright\n3\twrong',
      item,
    );
    expect(problems).toEqual([]);
    expect(tries).toEqual([
      { question: 'three', judgment: 'right' },
      { question: 'one', judgment: 'right' },
      { question: 'three', judgment: 'right' },
      { question: 'three', judgment: 'wrong' },
    ]);
  });

  test('AC-12: two rows that do not fit are named, and the others are read', () => {
    const { tries, problems } = readResults(
      '1\tright\n99\tright\n2\tpartly\n3\tsplendid',
      item,
    );
    expect(tries).toEqual(GOOD.slice(0, 2));
    expect(problems).toHaveLength(2);
    // By the number of the row, or by what is in it.
    expect(problems[0]).toMatch(/\b(2|99)\b/);
    expect(problems[1]).toMatch(/\b4\b|splendid/);
  });

  test.each([
    ['question 0', '0\tright'],
    ['one more than there are', '4\tright'],
    ['a number below 0', '-1\tright'],
    ['a part of a number', '1.5\tright'],
    ['no number', 'first\tright'],
    ['an empty number', '\tright'],
    ['another word', '1\tgood'],
    ['a formula', '1\t=1+1'],
    ['an emoji', '1\t\u{1F600}'],
    ['no result', '1\t'],
    ['only a number', '1'],
  ])('AC-12: does not fit: %s', (_, row) => {
    const { tries, problems } = readResults(`2\tright\n${row}`, item);
    expect(tries).toEqual([{ question: 'two', judgment: 'right' }]);
    expect(problems).toHaveLength(1);
  });

  test.each(['', '   ', '\n\n'])('nothing is no try: %j', (text) => {
    expect(readResults(text, item).tries).toEqual([]);
  });

  test('AC-12: reading adds nothing by itself', () => {
    readResults('1\tright\n99\tright', item);
    expect(JSON.stringify(item)).toBe(before);
  });
});

describe('R10: pasted answers', () => {
  test.each([
    ['rows of a sheet', "1\tYes, within 14 days\n3\tI can't see orders"],
    ['a CSV', '1,"Yes, within 14 days"\n3,I can\'t see orders'],
  ])('AC-13: %s', (_, text) => {
    expect(readAnswers(text, item)).toEqual({
      answers: [
        { question: 'one', answer: 'Yes, within 14 days' },
        { question: 'three', answer: "I can't see orders" },
      ],
      problems: [],
    });
  });

  test.each([
    ['line breaks', '1\t"First line\nSecond line"', 'First line\nSecond line'],
    ['quotes', '1\t"It says ""no"", always"', 'It says "no", always'],
    ['a formula', '1\t=1+1', '=1+1'],
    ['accents and an emoji', '1\tCafé \u{1F680}', 'Café \u{1F680}'],
    ['a long word', `1\t${'x'.repeat(5000)}`, 'x'.repeat(5000)],
  ])('AC-13: an answer with %s stays as it is', (_, text, answer) => {
    expect(readAnswers(text, item)).toEqual({
      answers: [{ question: 'one', answer }],
      problems: [],
    });
  });

  test('R10: a question can have an answer for each try', () => {
    expect(readAnswers('2\tYes\n2\tYes\n2\tNo', item).answers).toEqual([
      { question: 'two', answer: 'Yes' },
      { question: 'two', answer: 'Yes' },
      { question: 'two', answer: 'No' },
    ]);
  });

  test.each(['0', '4', '-1', '1.5', 'first'])(
    'R10: an answer to question "%s" does not fit',
    (number) => {
      const { answers, problems } = readAnswers(`2\tYes\n${number}\tNo`, item);
      expect(answers).toEqual([{ question: 'two', answer: 'Yes' }]);
      expect(problems).toHaveLength(1);
    },
  );

  test('AC-13: the tool judges none, also when the words are the same', () => {
    const text = '1\tThe 14 days of the policy\n2\tright';
    expect(readAnswers(text, item).answers).toEqual([
      { question: 'one', answer: 'The 14 days of the policy' },
      { question: 'two', answer: 'right' },
    ]);
  });

  test('AC-13: nothing of them goes into the set', () => {
    readAnswers('1\tA secret answer', item);
    expect(JSON.stringify(item)).toBe(before);
  });
});
