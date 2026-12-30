// What reading every answer of the finished checker showed.
import { expect, test } from 'vitest';
import { findIn } from './find.js';
import { sayFinding } from './say.js';
import { bookFrom } from './testBook.js';

const found = (cells, kind) =>
  findIn(bookFrom({ Prices: cells }))
    .findings.filter((one) => one.kind === kind)
    .map(({ place }) => place);

test('rows that a subtotal already counts are not left out', () => {
  const bill = { D2: 10, D3: 20, D4: '=SUM(D2:D3)', D5: '=D4*21%' };
  expect(found({ ...bill, D6: '=SUM(D4:D5)' }, 'total')).toEqual([]);
  // Without the subtotal they are.
  expect(found({ ...bill, D4: 30, D6: '=SUM(D4:D5)' }, 'total')).toEqual([
    'D6',
  ]);
  // A row that the subtotal leaves out is named there.
  expect(found({ D1: 5, ...bill, D6: '=SUM(D4:D5)' }, 'total')).toEqual(['D4']);
});

test.each([
  [2026, '=B1+1'],
  [1, '=B1+1'],
  [1, '=$B1+1'],
])('%s and %s above two columns are headings', (first, next) => {
  const cells = {
    ...{
      B1: first,
      C1: { formula: next, value: first + 1 },
      B2: 5,
      C2: 6,
      B3: 7,
      C3: 8,
    },
    ...{ B4: '=SUM(B2:B3)', C4: '=SUM(C2:C3)' },
  };
  expect(found(cells, 'total')).toEqual([]);
});

test('a number stored as text after an empty cell is found', () => {
  const cells = { B1: 'x', B2: 5, B4: '7', B5: 8 };
  expect(found(cells, 'text')).toEqual(['B4']);
  expect(found({ B1: 'x', B2: 5, B4: '7' }, 'text')).toEqual(['B4']);
  // A year there is the heading of the next table.
  expect(found({ ...cells, B4: '2027' }, 'text')).toEqual([]);
  // And without a number above it, it can be one.
  expect(found({ B1: '7', B2: 5, B3: 8 }, 'text')).toEqual([]);
});

test.each(['+5', '.5', '5.', '-5', '$-5', '-$5', '(500)', '1,250.75'])(
  '"%s" is a number stored as text',
  (text) => expect(found({ B1: 'x', B2: 5, B3: text }, 'text')).toEqual(['B3']),
);
test.each(['--5', '(-500)', '.', '5..', '1,25', '-'])(
  '"%s" is a text',
  (text) => expect(found({ B1: 'x', B2: 5, B3: text }, 'text')).toEqual([]),
);

test('a link whose file is only a number is to another file', () => {
  const say = (detail) => sayFinding({ kind: 'link', place: 'B2', detail });
  expect(say('1')).toContain('there is a link to another file');
  expect(say('Prices 2026.xlsx')).toContain(
    'there is a link to Prices 2026.xlsx',
  );
});
