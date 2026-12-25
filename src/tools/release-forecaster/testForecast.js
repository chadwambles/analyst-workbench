import { createItem, newRow } from '../../lib/sheet/work.js';
import { sheet } from './logic.js';

export const WEEKS = [6, 9, 4, 7, 8, 5, 7, 10, 6, 8];

// The same number under "Finished" in each of so many periods.
export const same = (number, times) => Array(times).fill(number);

// A forecast for the tests of this folder: 40 left from 3 May 2027, unless parts
// say otherwise. periods: what was finished in each, or [when, finished]. The ids
// are p1, p2.
export const make = (periods, parts = {}) => ({
  ...createItem(sheet, 'f1', '2027-05-20T09:00:00.000Z'),
  title: 'Online store',
  left: '40',
  start: '2027-05-03',
  ...parts,
  periods: periods.map((one, index) => {
    const [when, done] = Array.isArray(one) ? one : ['', one];
    return newRow(sheet, 'periods', `p${index + 1}`, { when, done: `${done}` });
  }),
});
