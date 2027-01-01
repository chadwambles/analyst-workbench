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

test('another program with other differences has to be looked at again', () => {
  const item = {
    ...start('=SUMIFS(C2:C9,A2:A9,"North")', 'postgresql', {
      'A2:A9': { kind: 'text' },
    }),
    keep: 'Agreed with the team',
  };
  expect(changed(item, { to: 'dax' }).keep).toBe('');
  // The same differences, or fewer of them.
  const inDax = { ...changed(item, { to: 'dax' }), keep: 'Seen' };
  expect(changed(inDax, { to: 'postgresql' }).keep).toBe('Seen');
});

test('a file has only what the page shows', () => {
  const base = start('=B2+1', 'postgresql', { B2: { column: 'zebra' } });
  const seen = (item) => JSON.stringify(sheet.forFiles(item));
  expect(seen({ ...base, table: 'payroll', keep: 'heron' })).toContain('zebra');
  const between = seen({
    ...base,
    table: 'payroll',
    keep: 'heron',
    to: 'sheets',
  });
  for (const word of ['payroll', 'zebra', 'heron'])
    expect(between).not.toContain(word);
  const value = (kind) => ({
    ...base,
    refs: [{ ...base.refs[0], kind, value: '48173' }],
  });
  expect(seen(value('whole'))).not.toContain('48173');
  expect(seen(value('value'))).toContain('48173');
  expect(seen(value('value'))).not.toContain('zebra');
  expect(sheet.text.forFiles({ ...base, to: 'sheets' }).refs).toEqual([]);
  // While the formula can't be read, the note isn't lost.
  expect(seen({ ...base, formula: '=B2+', keep: 'heron' })).toContain('heron');
});
test('a sign that nobody can see is named, in a formula and in a name', () => {
  const names = (item) => convert(item).differs.map(({ name }) => name);
  const hidden = 'A hidden sign';
  const text = { A2: { kind: 'text' } };
  const turned = '=IF(A2="\u202e001\u202c",1,0)';
  expect(names(start(turned, 'mysql', text))[0]).toBe(hidden);
  expect(names(start(turned, 'sheets'))).toContain(hidden);
  const column = { A2: { kind: 'text', column: 'region\u200b' } };
  expect(names(start('=IF(A2="N",1,0)', 'mysql', column))).toContain(hidden);
  expect(names(start('=IF(A2="N",1,0)', 'mysql', text))).not.toContain(hidden);
});
test('a name in another file is refused between the two programs', () => {
  const item = start("='Bonus 2027.xlsx'!Total", 'sheets');
  expect(convert(item).refused.why).toContain("can't see another file");
});

test.each([
  ['=1e400*B2', 'too large'],
  ['=VLOOKUP(A2,A2:D500,9,FALSE)', 'fewer columns'],
  ['hello world', "can't see what it stands for"],
])('%s is refused with the real reason', (formula, why) => {
  const { refused, result } = convert(start(formula, 'postgresql'));
  expect(result).toBe('');
  expect(refused.why).toContain(why);
});
test('only "=" is no formula yet', () => {
  const item = start('=', 'mysql');
  expect(sheet.status(item)).toBe('Paste a formula');
  expect(nextStep(item).goTo).toEqual({ part: 'formula' });
});
test.each(['=ROUND(B2,2)', '=B2/C2', '=WEEKDAY(B2)'])(
  'the bar about %s does not deny what the result does',
  (formula) => {
    const item = start(formula, 'postgresql', {
      B2: { kind: formula.includes('WEEK') ? 'date' : 'number' },
    });
    expect(nextStep(item).message).not.toMatch(/can round|drops|other numbers/);
  },
);
