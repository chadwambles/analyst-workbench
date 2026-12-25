import { createItem, newRow } from '../../lib/sheet/work.js';
import { sheet } from './logic.js';

// Trees for the tests. A parent is the number of a part. The ids are p1, p2.

export const SALES = [
  { name: 'Sales', value: '1,000', how: 'add' },
  {
    name: 'Visits',
    parent: 1,
    value: '400',
    source: 'Web analytics',
    can: 'yes',
  },
  { name: 'Calls', parent: 1, value: '600', source: 'Phone list', can: 'yes' },
];

// The example under "Exports" in the spec.
export const ORDERS = [
  {
    name: 'Orders per week',
    value: '1,000',
    how: 'multiply',
    source: 'Order system',
    can: 'yes',
  },
  {
    name: 'Visits per week',
    parent: 1,
    value: '40,000',
    how: 'add',
    source: 'Web analytics',
    can: 'yes',
  },
  {
    name: 'Share of visits with an order',
    parent: 1,
    value: '2.5%',
    source: 'Web analytics',
    can: 'yes',
  },
  {
    name: 'Visits from search',
    parent: 2,
    value: '25,000',
    source: 'Web analytics',
    can: 'yes',
  },
  {
    name: 'Visits from the newsletter',
    parent: 2,
    value: '15,000',
    source: 'Newsletter tool',
    can: 'yes',
  },
];

// Parts 1 to levels are under each other. Beside each of them is one more part,
// apart from the first and the last. Only the last is on the lowest level, so the
// number above it says why it has one part. For 5 levels that is part 5, and the
// values are 4 = 3 + 1, 3 = 2 + 1, 2 = 1 + 1, 1 and 1.
export function deep(levels) {
  const end = { source: 'A list', can: 'yes' };
  const chain = Array.from({ length: levels }, (_, i) => ({
    name: `Level ${i + 1}`,
    parent: i,
    value: `${Math.max(levels - i - 1, 1)}`,
    how: 'add',
    ...(i === levels - 2 && { keep: 'The rest is too small to count' }),
    ...(i === levels - 1 && end),
  }));
  const beside = Array.from({ length: levels - 2 }, (_, i) => ({
    name: `Beside ${i + 2}`,
    parent: i + 1,
    value: '1',
    ...end,
  }));
  return [...chain, ...beside];
}

// changes: { [number of a part]: parts }.
export const tree = (rows, changes = {}) => ({
  ...createItem(sheet, 'a', '2027-05-20T09:00:00.000Z'),
  title: 'Mine',
  parts: rows.map((row, index) => {
    const { parent, ...parts } = { ...row, ...changes[index + 1] };
    return newRow(sheet, 'parts', `p${index + 1}`, {
      ...parts,
      parent: parent ? `p${parent}` : '',
    });
  }),
});
