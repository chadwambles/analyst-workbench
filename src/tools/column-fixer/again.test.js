// What reading every answer of the finished fixer showed.
import { expect, test } from 'vitest';
import { fromText } from '../../lib/sheet/in.js';
import { createItem } from '../../lib/sheet/work.js';
import {
  coveredIn,
  formulaOf,
  sheet,
  withAnswer,
  withKind,
  withPaste,
} from './logic.js';
import { howRead, questionFor } from './words.js';

const NOW = '2027-01-01T00:00:00.000Z';
const EMPTY = createItem(sheet, 'x', NOW);

test.each([
  [['12500', '30000'], 'number', 2],
  [['500', '12500', '7'], 'number', 3],
  [['12345678', '5'], 'number', 2],
  [['0.1234567890123', '0.123456789012345'], 'number', 1],
  [['2027-03-04 14:30', '2027-03-05T14:30'], 'date', 2],
  [['2027-03-05T14:30', '2027-03-04 14:30'], 'date', 2],
  [['2027-03-04t14:30', '2027-03-05'], 'date', 1],
])('the formula does as many of %j as it says', (values, kind, count) => {
  const pasted = withPaste(EMPTY, values);
  const item = pasted.kind === kind ? pasted : withKind(pasted, kind, values);
  expect(formulaOf(item)).not.toBe('');
  expect(coveredIn(item)).toBe(count);
});

test('after a refresh the question about the sign names none of the column', () => {
  const values = ['1.234', '5.678'];
  const item = withPaste(EMPTY, values);
  const { words, answers } = questionFor('mark', undefined);
  expect(words).toBe('Which sign is for decimals in this column?');
  expect(answers.map(([answer]) => answer)).toEqual(['period', 'comma']);
  expect(withAnswer(item, 'mark', 'comma', null).mark).toBe('comma');
});

test('a file that does not say how it is known claims no proof', () => {
  const told = (from) =>
    howRead({ kind: 'date', order: 'mdy', orderFrom: from, forms: '' }, null)
      .words;
  expect(told('')).toBe('The month comes first.');
  expect(told('proof')).toContain('proved it');
  expect(told('answer')).toContain('You said so');
});

test('numbers from a file have a formula, also without a sign for decimals', () => {
  const { found: items } = fromText(
    sheet,
    '# Amounts\n\n- **Kind:** Numbers\n',
  );
  expect(formulaOf({ ...EMPTY, ...items[0].value })).toContain('=IFERROR(');
});
