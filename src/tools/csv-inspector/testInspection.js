import { createItem, newRow } from '../../lib/sheet/work.js';
import { sheet } from './logic.js';

// An inspection for the tests of this folder. questions: [[about, found, ask,
// answer]]. columns: [[name, kind, empty, different, lowest, highest]]. The ids are
// q1, q2 and c1, c2. parts: other fields, such as one.
export const inspectionOf = (questions = [], columns = [], parts = {}) => ({
  ...createItem(sheet, 'inspection', '2027-05-20T09:00:00.000Z'),
  title: 'Orders of May',
  questions: questions.map(
    ([about = '', found = '', ask = '', answer = ''], index) =>
      newRow(sheet, 'questions', `q${index + 1}`, {
        about,
        found,
        ask,
        answer,
      }),
  ),
  columns: columns.map(
    (
      [name, kind, empty = '0', different = '0', lowest = '', highest = ''],
      index,
    ) =>
      newRow(sheet, 'columns', `c${index + 1}`, {
        name,
        kind,
        empty,
        different,
        lowest,
        highest,
      }),
  ),
  ...parts,
});

const COLUMNS = [
  ['Order', 'number', '0', '340', '1001', '1340'],
  ['Price', 'number', '0', '88', '2.50', '180'],
];

// One with a file in it, and these questions.
export const openedWith = (questions, parts = {}) =>
  inspectionOf(questions, COLUMNS, {
    file: 'orders.csv',
    size: '340',
    one: 'one order',
    ...parts,
  });

export const PRICE = [
  'Price',
  '3 of 340 values are no number, such as "abc" in row 12.',
  'What should they be?',
];

// The inspection under "Exports" in the spec.
export const ORDERS = openedWith([[...PRICE, 'They are gifts, so 0']]);
