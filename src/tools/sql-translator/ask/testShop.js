import { readingOf } from '../asking.js';

// A shop for the tests of the reading. Texas is a listed value, and an order has two
// dates and two numbers.
const COLUMNS = {
  customers: [
    ['customer_id', 'number', { key: 'key' }],
    ['name', 'text'],
    ['city', 'text'],
    ['state', 'text', { values: "Texas, Ohio, Coeur d'Alene" }],
    ['newsletter', 'yesno'],
  ],
  orders: [
    ['order_id', 'number', { key: 'key' }],
    ['customer_id', 'number', { to: 'customers' }],
    ['ordered_on', 'date', { also: 'ordered, placed' }],
    ['ship_date', 'date', { also: 'shipped' }],
    ['status', 'text', { values: 'paid, open, cancelled' }],
    ['total', 'number', { also: 'sales, revenue' }],
    ['fee', 'number', { also: 'shipping fee' }],
  ],
  order_lines: [
    ['order_id', 'number', { key: 'key', to: 'orders' }],
    ['line_no', 'number', { key: 'key' }],
    ['product_id', 'number', { to: 'products' }],
    ['quantity', 'number', { also: 'units, pieces' }],
  ],
  products: [
    ['product_id', 'number', { key: 'key' }],
    ['name', 'text'],
    ['category', 'text', { values: 'Kitchen, Garden' }],
  ],
};

export function listedAs(all) {
  const tables = Object.keys(all).map((name, index) => ({
    id: `t${index + 1}`,
    ...{ name, row: '', also: '' },
  }));
  const columns = tables.flatMap(({ id, name }) =>
    all[name].map(([own, type, more]) => ({
      id: `${name}.${own}`,
      ...{ table: id, name: own, type, key: 'no', to: '', also: '' },
      values: '',
      ...more,
    })),
  );
  return { tables, columns };
}

export const SHOP = listedAs(COLUMNS);
export const TODAY = '2027-11-24';

// Reads a question about the shop. answers: { [words]: means }.
export const read = (question, { answers = {}, ...more } = {}) =>
  readingOf(
    {
      ...{ question, database: 'postgresql', ...SHOP, ...more },
      answers: Object.entries(answers).map(([words, means]) => ({
        id: words,
        ...{ words, means },
      })),
    },
    TODAY,
  );
