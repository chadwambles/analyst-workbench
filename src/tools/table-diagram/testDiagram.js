import { createItem, newRow } from '../../lib/sheet/work.js';
import { sheet } from './logic.js';

// A diagram for the tests of this folder. columns: [[table, name, other parts]].
// Their ids are c1, c2.
export const diagramOf = (columns, title = 'Online store') => ({
  ...createItem(sheet, title, '2027-05-20T09:00:00.000Z'),
  title,
  columns: columns.map(([table, name, parts = {}], index) =>
    newRow(sheet, 'columns', `c${index + 1}`, { table, name, ...parts }),
  ),
});

export const KEY = { key: 'key' };

// The diagram under "Exports" in the spec.
export const SHOP = diagramOf([
  ['customers', 'customer_id', KEY],
  ['customers', 'email'],
  ['orders', 'order_id', KEY],
  ['orders', 'customer_id', { to: 'customers' }],
  ['order_lines', 'order_id', { ...KEY, to: 'orders' }],
  ['order_lines', 'line', KEY],
  ['order_lines', 'product_id', { to: 'products.product_id' }],
  ['products', 'product_id', KEY],
]);
