// What reading the finished converter showed. The SQL Server ones ran on a real one.
import { expect, test } from 'vitest';
import { createItem } from '../../lib/sheet/work.js';
import { plainRef, withCells } from './cells.js';
import { convert } from './convert.js';
import { changed, sheet } from './logic.js';

const made = (formula, to, cells = {}) => {
  const item = withCells({
    ...createItem(sheet, 'x', '2027-01-01T00:00:00.000Z'),
    ...{ from: 'excel', to, formula, table: 'sales' },
  });
  return {
    ...item,
    refs: item.refs.map((row) => ({ ...row, ...cells[row.ref] })),
  };
};
const told = (...given) => convert(made(...given));
const code = { column: 'code', kind: 'text', empties: 'no' };
const REGION = { A2: { column: 'region', kind: 'text', empties: 'no' } };
const QUANTITY = { B2: { column: 'quantity', kind: 'whole', empties: 'yes' } };
const PRODUCTS = {
  L2: code,
  'Products!A:A': { ...code, table: 'products' },
  'Products!C:C': {
    ...{ column: 'weight', kind: 'whole', empties: 'yes' },
    table: 'products',
  },
};

test.each([
  '=SUM(FILTER(C2:C9,A2:A9="North")*1.21)',
  '=LEN(UNIQUE(A2:A9))',
  '=SEQUENCE(5)*2',
  '=SUM(INDEX(A2:C9,0,2)*2)',
  '=SUM(INDEX(A2:C9,,2)*2)',
  '=SUM(OFFSET(A2,0,0,5)*2)',
  '=LET(f,FILTER(C2:C9,A2:A9=1),SUM(f*2))',
  '=LET(f,C2:C9*2,g,f,SUM(g+1))',
  '=SUM(LET(f,C2:C9,f)*2)',
  '=SUM(COUNTIFS(A2:A9,E1:E3))',
  '=SUM(COUNTIFS(B2:B9,">5",A2:A9,{"North","South"}))',
  '=SUM(LARGE(B2:B9,{1,2,3}))',
  '=SUM(SMALL(B2:B9,{1,2,3}))',
  '=VLOOKUP(A2,B:F,{2,3},FALSE)',
])('to Google Sheets, %s calculates with a list', (formula) =>
  expect(told(formula, 'sheets').text).toBe(
    `=ARRAYFORMULA(${formula.slice(1)})`,
  ),
);
test.each([
  '=SUM(FILTER(C2:C9,A2:A9="North"))',
  '=SUMPRODUCT((A2:A9="x")*C2:C9)',
  '=INDEX(A2:C9,3,2)*2',
  '=OFFSET(A2,1,0)*2',
  '=COUNTIFS(A2:A9,"North",B2:B9,E1)',
  '=SUMIFS(C2:C9,A2:A9,">"&MAX(E1:E3))',
  '=LARGE(B2:B9,2)',
  '=VLOOKUP(A2,B:F,2,FALSE)',
])('to Google Sheets, %s stays as it is', (formula) =>
  expect(told(formula, 'sheets').text).toBe(formula),
);
test.each([
  ['SUMIFS', '=SUM(SUMIFS(C2:C9,A2:A9,{"North","South"}))'],
  ['SUMIFS', '=SUMPRODUCT(SUMIFS(C2:C9,A2:A9,"<"&E1:E3))'],
  ['AVERAGEIFS', '=AVERAGEIFS(C2:C9,A2:A9,E1:E3)'],
  ['MINIFS', '=MINIFS(C2:C9,A2:A9,E1:E3)'],
  ['MAXIFS', '=MAXIFS(C2:C9,A2:A9,"x",B2:B9,UNIQUE(E1:E3))'],
])('to Google Sheets, %s takes no list of conditions: %s', (name, formula) =>
  expect(told(formula, 'sheets')).toMatchObject({
    result: '',
    refused: {
      why: `Google Sheets only uses the first value of a list here. Write one ${name} for each value.`,
    },
  }),
);

test('a $ or a space in the name of a column or a sheet belongs to the name', () => {
  const formula = '=SUM(Sales[Price $])-SUM(Sales[Price])';
  const kind = { kind: 'number', empties: 'no' };
  const item = made(formula, 'postgresql', {
    'Sales[Price $]': kind,
    'Sales[Price]': kind,
  });
  expect(convert(item).text).toBe(
    'COALESCE(SUM("Price $"), 0) - COALESCE(SUM("Price"), 0)',
  );
  const next = changed(item, { formula: `${formula}*2` });
  expect(next.refs).toEqual(item.refs);
  expect(new Set(next.refs.map(({ id }) => id)).size).toBe(2);
  expect(plainRef("'My $heet'!$B$2")).toBe("'my $heet'!b2");
  expect(plainRef(' $A$2 : $A$9 ')).toBe('a2:a9');
});

test('an empty number that a lookup or an IF gives is no 0 in a text', () => {
  const looked = '="Weight "&XLOOKUP(L2,Products!A:A,Products!C:C)';
  const plain =
    "CONCAT('Weight ', CASE WHEN p.code IS NULL THEN NULL ELSE p.weight END)";
  expect(told(looked, 'postgresql', PRODUCTS).text).toBe(plain);
  expect(told(looked, 'sqlserver', PRODUCTS).text).toBe(plain);
  expect(told(looked, 'mysql', PRODUCTS).text).toBe(
    "CONCAT('Weight ', COALESCE(CASE WHEN p.code IS NULL THEN NULL ELSE p.weight END, ''))",
  );
  const chosen = '=IF(A2="x",B2,1)&" pcs"';
  const cells = { ...REGION, ...QUANTITY };
  expect(told(chosen, 'postgresql', cells).text).toContain(
    'THEN quantity ELSE 1 END',
  );
  expect(told(chosen, 'dax', cells).text).toContain(', sales[quantity], 1)');
  // In a calculation it still counts as 0.
  expect(told('=IF(A2="x",B2,1)+1', 'postgresql', cells).text).toContain(
    'THEN COALESCE(quantity, 0) ELSE 1 END',
  );
  expect(told('=(B2+1)&"x"', 'postgresql', cells).text).toBe(
    "CONCAT(COALESCE(quantity, 0) + 1, 'x')",
  );
  // Inside another lookup or IF too.
  expect(
    told(
      '=IF(A2="x",IFNA(VLOOKUP(L2,Products!A:C,3,FALSE),B2),1)&""',
      'mysql',
      {
        ...cells,
        L2: code,
        'The first column of Products!A:C': PRODUCTS['Products!A:A'],
        'The third column of Products!A:C': PRODUCTS['Products!C:C'],
        'the first column of Products!A:C': PRODUCTS['Products!A:A'],
        'the third column of Products!A:C': PRODUCTS['Products!C:C'],
      },
    ).text,
  ).not.toMatch(/, 0\)/);
});

test('SQL Server compares a text with SUBSTITUTE in it like the others', () => {
  const formula = '=IF(SUBSTITUTE(A2,"-","")&"x"="ABX",1,0)';
  expect(told(formula, 'sqlserver', REGION).text).toContain(
    "'x') COLLATE DATABASE_DEFAULT = 'ABX'",
  );
});

test('two minus signs never start a comment in SQL Server', () => {
  const cells = {
    ...QUANTITY,
    E2: { column: 'ordered', kind: 'date', empties: 'no' },
  };
  expect(told('=E2-(-2*B2)', 'sqlserver', cells).text).toBe(
    'DATEADD(day, -(-2 * COALESCE(quantity, 0)), ordered)',
  );
  expect(told('=E2-B2', 'sqlserver', cells).text).toBe(
    'DATEADD(day, -COALESCE(quantity, 0), ordered)',
  );
  for (const formula of ['=E2-(-2*B2)', '=E2--B2', '=-(-2*B2)--B2', '=1--B2'])
    // In MySQL a comment needs a space behind the signs.
    for (const to of ['sqlserver', 'postgresql'])
      expect(told(formula, to, cells).text).not.toContain('--');
});

test('in DAX a lookup can find an empty cell, and the page says what that gives', () => {
  const formula = '=2*XLOOKUP(L2,Products!A:A,Products!C:C)';
  const lines = (...given) => told(...given).differs.map(({ id }) => id);
  expect(lines(formula, 'dax', PRODUCTS)).toContain('foundempty');
  expect(lines(formula, 'dax', PRODUCTS)).not.toContain('empty');
  expect(lines(formula, 'postgresql', PRODUCTS)).toContain('empty');
  expect(lines(formula, 'postgresql', PRODUCTS)).not.toContain('foundempty');
  const never = { ...PRODUCTS['Products!C:C'], empties: 'no' };
  expect(
    lines(formula, 'dax', { ...PRODUCTS, 'Products!C:C': never }),
  ).not.toContain('foundempty');
});

test('a lookup of a name of LET is about the row when its cells are', () => {
  const looked = ',XLOOKUP(k,Products!A:A,Products!C:C))';
  for (const to of ['postgresql', 'dax']) {
    expect(told(`=LET(k,L2&"-1"${looked}`, to, PRODUCTS).result).not.toBe('');
    expect(
      told(`=LET(j,L2&"-1",k,j&"x"${looked}`, to, PRODUCTS).result,
    ).not.toBe('');
    expect(told(`=LET(k,"P-1"${looked}`, to, PRODUCTS).refused.why).toMatch(
      /^It looks up one typed value/,
    );
  }
});

test('what was looked at has to be looked at again while a cell has no column', () => {
  const item = { ...made('=ROUND(A1,2)', 'sheets'), keep: 'Fine' };
  expect(changed(item, { to: 'postgresql' }).keep).toBe('');
  expect(changed(item, { table: 'orders' }).keep).toBe('Fine');
});

test('a number written with an E is a number in a condition too', () => {
  const cells = { 'A:A': code };
  expect(told('=COUNTIF(A:A,"1E5")', 'postgresql', cells).refused.why).toMatch(
    /see 100 and "100" as the same/,
  );
});
