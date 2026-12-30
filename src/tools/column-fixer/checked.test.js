import { describe, expect, test } from 'vitest';
import { createItem } from '../../lib/sheet/work.js';
import { cleaned, coveredIn, sheet, withAnswer, withPaste } from './logic.js';
import { bothMarks, findsFor, howRead, questionFor } from './words.js';

// What formula-checker and ui-designer found in the finished tool, and the words that no
// other test has.
const pasted = (values, answers = {}) => {
  let item = withPaste(createItem(sheet, 'a', ''), values);
  for (const [id, answer] of Object.entries(answers))
    item = withAnswer(item, id, answer, values);
  return { item, found: cleaned(item, values) };
};
const said = (values, answers) =>
  findsFor(pasted(values, answers).found).map(({ words }) => words);

describe('a year of two digits that may be in front', () => {
  const years = { years: '2000' };
  test('is named, because 27-03-14 is read as 2014', () => {
    const { item, found } = pasted(['27-03-14', '26-01-02'], years);
    expect(said(['27-03-14', '26-01-02'], years)).toEqual([
      'In 27-03-14, the year could also be in front, as in 2027-03-14. This page reads it as last. Compare a few with the source.',
    ]);
    expect(howRead(item, found, 0, false)).toEqual({
      line: 1,
      value: '27-03-14',
      words: 'shows that the day comes first, if the year is last.',
    });
  });
  test.each([
    ['one of them can only have it last', ['14-3-27', '27-03-14']],
    ['27-13-10 would have a month 13', ['27-13-10', '27-03-14']],
    ['a slash is there', ['27/03/14']],
    ['the year has four digits', ['27-03-2014']],
  ])('is not named when %s', (_, values) => {
    expect(said(values, years)).toEqual([]);
  });
});

test('a number with more digits than a sheet keeps is not counted for the formula', () => {
  const { item } = pasted(['0.30000000000000004', '1.5', '0.0000000000000012']);
  expect(item.clean).toBe('3');
  expect(coveredIn(item)).toBe(2);
});

test('currencies are named once each, however they are written', () => {
  expect(said(['$1.50', 'USD 2.50', '€3.50', '2.50 EUR'])).toEqual([
    "There are different currencies in this column: $ and €. The clean values don't say which is which.",
  ]);
  expect(said(['$1.50', 'USD 2.50'])).toEqual([]);
});

test('both signs are named with a value of each', () => {
  const { found } = pasted(['x', '1.234,56', '7', '1,234.56']);
  expect(bothMarks(found.rows)).toBe(
    '1.234,56 on line 2 has the comma for decimals, and 1,234.56 on line 4 has the period.',
  );
});

test('a reason stays while the same is left, and goes when it is not', () => {
  const item = { ...pasted(['14/3/2027', '31/4/2027']).item, keep: 'Fine' };
  expect(withPaste(item, ['15/3/2027', '31/6/2027']).keep).toBe('Fine');
  expect(withPaste(item, ['31/4/2027', '31/6/2027', '14/3/2027']).keep).toBe(
    '',
  );
});

test.each([
  ['5,678', 'Is 5,678 more than 5 thousand, or a little more than 5?'],
  ['1.234', 'Is 1.234 more than 1 thousand, or a little more than 1?'],
])('the question about %s has its own value', (value, words) => {
  const { found } = pasted([value]);
  const question = questionFor('mark', found.rows);
  expect(question.words).toBe(words);
  // The first answer is thousands.
  expect(question.answers[0][0]).toBe(value === '1.234' ? 'comma' : 'period');
});
