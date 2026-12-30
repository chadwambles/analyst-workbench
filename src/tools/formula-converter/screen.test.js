// What the check of the finished screen found.
import { expect, test } from 'vitest';
import { createItem } from '../../lib/sheet/work.js';
import { tablesIn } from './cells.js';
import { convert } from './convert.js';
import { changed, nextStep, sheet, withTable } from './logic.js';

const LOOKUP = '=XLOOKUP(A2,Products!A:A,Products!B:B,"none")';
const start = (formula, to, own = {}) => {
  const item = changed(createItem(sheet, 'c1', '2027-05-20T09:00:00.000Z'), {
    formula,
    to,
  });
  return {
    ...item,
    table: 'sales',
    refs: item.refs.map((row, index) => ({
      ...row,
      table: 'sales',
      column: `amount_${index + 1}`,
      kind: 'whole',
      empties: 'no',
      ...own[row.ref],
    })),
  };
};
const PRODUCTS = { table: 'products', kind: 'text' };
const lookup = start(LOOKUP, 'postgresql', {
  A2: { kind: 'text' },
  'Products!A:A': PRODUCTS,
  'Products!B:B': PRODUCTS,
});
const tablesOf = ({ refs }) => refs.map(({ table }) => table);

test('while a formula cannot be read, another table keeps its name', () => {
  const broken = changed(lookup, { formula: `${LOOKUP}+(` });
  expect(convert(broken).problem).toBeTruthy();
  const { main, others } = tablesIn(broken);
  expect(main.map(({ ref }) => ref)).toEqual(['A2']);
  expect(others.map(({ rows }) => rows.length)).toEqual([2]);
  const renamed = withTable(broken, 'orders');
  expect(tablesOf(renamed)).toEqual(['orders', 'products', 'products']);
  const again = changed(renamed, { formula: LOOKUP });
  expect(tablesOf(again)).toEqual(['orders', 'products', 'products']);
  expect(convert(again).result).toContain('JOIN products');
  expect(tablesOf(withTable(broken, 'items', others[0].rows))).toEqual([
    'sales',
    'items',
    'items',
  ]);
});
test('a second table that has no name yet gets none from the first', () => {
  const open = {
    ...lookup,
    formula: `${LOOKUP}+(`,
    refs: lookup.refs.map((row) =>
      row.ref === 'A2' ? row : { ...row, table: '' },
    ),
  };
  expect(tablesOf(withTable(open, 'orders'))).toEqual(['orders', '', '']);
});

test.each([
  ['=IF(B2>1,"many",0)', 'IF(B2>1,"many",0)', /^One of these is a number/],
  ['=C3+(B3-B2)', 'B3-B2', /^This looks at the row above/],
])(
  '%s: the part that is the cause, and the reason alone',
  (formula, part, why) => {
    const item = start(formula, 'postgresql');
    expect(convert(item).refused.part).toBe(part);
    expect(nextStep(item).message).toMatch(why);
  },
);

test('the bar says only what differs in DAX', () => {
  const formula = '=IF(A2="North",1,0)';
  const text = { A2: { kind: 'text' } };
  expect(nextStep(start(formula, 'postgresql', text)).message).toContain(
    'Capital letters',
  );
  const inDax = nextStep(start(formula, 'dax', text)).message;
  expect(inDax).not.toContain('Capital letters');
  expect(inDax).toContain('Read what differs before you use it.');
});

test('a column of a range is asked for in a whole sentence', () => {
  const item = changed(
    { ...createItem(sheet, 'c1', '2027-05-20T09:00:00.000Z'), table: 'sales' },
    { formula: '=VLOOKUP(A2,Products!A:C,3,FALSE)', to: 'mysql' },
  );
  const ready = {
    ...item,
    refs: item.refs.map((row) => ({
      ...row,
      table: row.ref === 'A2' ? 'sales' : 'products',
      ...(row.ref.startsWith('The third')
        ? {}
        : { column: 'id', kind: 'text' }),
    })),
  };
  expect(nextStep(ready)).toMatchObject({
    message: 'Which column is the third column of Products!A:C?',
    action: 'Go to it',
  });
});
