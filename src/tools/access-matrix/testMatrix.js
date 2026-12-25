import { createItem, newRow } from '../../lib/sheet/work.js';
import { sheet } from './logic.js';

export const ACTIONS = ['see', 'create', 'change', 'approve', 'delete'];
const ANSWERS = { Y: 'yes', N: 'no', '-': 'none', '?': '' };

// The parts of a row. answers: a letter for each action in the order see, create,
// change, approve, delete. Y is yes, N is no, - is N/A and ? is no answer.
export const rowOf = (role, thing, answers = '?????', why = '') => ({
  role,
  thing,
  ...Object.fromEntries(
    ACTIONS.map((action, index) => [action, ANSWERS[answers[index]]]),
  ),
  why,
});

// A matrix for the tests of this folder. rows: [[role, thing, answers, why]]. The
// ids are r1, r2.
export const matrixOf = (rows, title = 'Invoices') => ({
  ...createItem(sheet, title, '2027-05-20T09:00:00.000Z'),
  title,
  rows: rows.map((row, index) =>
    newRow(sheet, 'rows', `r${index + 1}`, rowOf(...row)),
  ),
});

// The matrix under "Exports" in the spec.
export const INVOICES = matrixOf([
  ['Clerk', 'Invoice', 'YYYNN'],
  ['Manager', 'Invoice', 'YNNYY', 'Only one that was never sent'],
]);
