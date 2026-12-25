import { createItem, newRow } from '../../lib/sheet/work.js';
import { sheet } from './logic.js';

// The plan that the spec shows under "Exports".
export const EXAMPLE = {
  title: 'Shorter order form',
  idea: 'An order form without the phone number',
  count: 'Visitors who finish their order',
  now: '10',
  way: 'up',
  change: '2',
  power: '80',
  people: '600',
  days: '28',
  better: 'Everyone gets the short form',
  same: 'We keep the long form, and look at the delivery costs',
  worse: 'We keep the long form, and ask five people why',
};
export const EXAMPLE_WATCH = [
  'Failed deliveries',
  'More than 3 out of 100 orders',
];

// A plan for the tests of this folder: the one of the spec without numbers to
// watch, unless parts say otherwise. watches: [name, stop]. The ids are w1, w2.
export const make = (parts = {}, watches = []) => ({
  ...createItem(sheet, 'x1', '2027-05-20T09:00:00.000Z'),
  ...EXAMPLE,
  ...parts,
  watches: watches.map(([name, stop], index) =>
    newRow(sheet, 'watches', `w${index + 1}`, { name, stop }),
  ),
});

// A plan as it is when it was just made.
export const makeEmpty = () =>
  createItem(sheet, 'x2', '2027-05-20T09:00:00.000Z');
