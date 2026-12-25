import { createItem, newRow } from '../../lib/sheet/work.js';
import { sheet } from './logic.js';

// A mapping for the tests of this folder. olds: [[name, { limit, codes, why }]].
// news: [[name, { required, limit, codes, from, rule }]], where from is the number
// of an old field, or an id that isn't there. The ids are o1, o2 and n1, n2.
export const mappingOf = (olds = [], news = [], title = 'Customers') => ({
  ...createItem(sheet, title, '2027-05-20T09:00:00.000Z'),
  title,
  olds: olds.map(([name, parts], index) =>
    newRow(sheet, 'olds', `o${index + 1}`, { name, ...parts }),
  ),
  news: news.map(([name, { from = '', ...parts } = {}], index) =>
    newRow(sheet, 'news', `n${index + 1}`, {
      name,
      ...parts,
      from: typeof from === 'number' ? `o${from}` : from,
    }),
  ),
});

// The mapping under "Exports" in the spec.
export const CUSTOMERS = mappingOf(
  [
    ['Name', { limit: '60' }],
    ['State', { limit: '1', codes: 'A = Active, X = Closed' }],
    ['Fax', { limit: '20', why: 'Nobody uses it' }],
  ],
  [
    ['Full name', { required: 'yes', limit: '80', from: 1 }],
    [
      'Status',
      {
        required: 'yes',
        limit: '10',
        codes: 'Active, Closed',
        from: 2,
        rule: 'A becomes Active, X becomes Closed',
      },
    ],
    ['Country', { required: 'yes', limit: '2', rule: 'Always NL' }],
  ],
);
