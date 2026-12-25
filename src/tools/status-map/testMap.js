import { createItem, newRow } from '../../lib/sheet/work.js';
import { sheet } from './logic.js';

// A map for the tests of this folder. statuses: [[name, kind]]. moves: [[from, to,
// who, when]], where from and to are the numbers of statuses, and 0 is none. The
// ids are s1, s2 and m1, m2.
export const mapOf = (statuses, moves = [], title = 'Order') => ({
  ...createItem(sheet, title, '2027-05-20T09:00:00.000Z'),
  title,
  statuses: statuses.map(([name, kind = 'middle'], index) =>
    newRow(sheet, 'statuses', `s${index + 1}`, { name, kind }),
  ),
  moves: moves.map(([from, to, who = 'Customer', when = ''], index) =>
    newRow(sheet, 'moves', `m${index + 1}`, {
      from: from ? `s${from}` : '',
      to: to ? `s${to}` : '',
      who,
      when,
    }),
  ),
});

// The map under "Exports" in the spec.
export const ORDER = mapOf(
  [['Draft', 'start'], ['Sent'], ['Paid', 'end'], ['Canceled', 'end']],
  [
    [1, 2, 'Customer', 'The basket has something in it'],
    [1, 4, 'Customer'],
    [2, 3, 'Payment service', 'The full amount came in'],
    [2, 4, 'Shop owner'],
  ],
);
