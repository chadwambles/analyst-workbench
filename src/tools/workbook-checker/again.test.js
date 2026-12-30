// What the last reader of milestone 76 found, mostly in comparing two versions.
import { expect, test } from 'vitest';
import { createItem } from '../../lib/sheet/work.js';
import { findIn } from './find.js';
import { withoutFolders } from './folders.js';
import { sheet as shape } from './logic.js';
import { bookFrom } from './testBook.js';
import { withFile, withNewer } from './versions.js';

const FIRST = '2027-03-04T12:00:00.000Z';
const opened = (sheets, more = {}) => {
  const book = bookFrom(sheets, more);
  return { book, found: findIn(book), file: 'B.xlsx', size: 9000, now: FIRST };
};
// An old version with every finding fine, and a newer one: [place, answer, mark] of each.
function both(before, after, more = [{}, {}]) {
  const old = withFile(
    createItem(shape, 'w1', FIRST),
    opened({ Prices: before }, more[0]),
  );
  const own = {
    ...old,
    findings: old.findings.map((one) => ({ ...one, answer: 'fine', why: 'x' })),
  };
  return withNewer(own, opened({ Prices: after }, more[1]));
}
const said = (...all) =>
  both(...all).findings.map(({ place, answer, gone }) => [place, answer, gone]);
const down = (from, to, column = 'C', over = {}) =>
  Object.fromEntries(
    Array.from({ length: to - from + 1 }, (_, index) => {
      const row = from + index;
      return [`${column}${row}`, over[row] ?? `=A${row}*B${row}`];
    }),
  );
const END = { F20: 'end' };

test('another hidden row or column is another finding', () => {
  const cells = { ...down(2, 20), D90: 5, F1: 'x' };
  const hide = (parts) => ({ sheets: { Prices: parts } });
  expect(
    said(cells, cells, [
      hide({ hiddenRows: [[5, 5]] }),
      hide({ hiddenRows: [[90, 90]] }),
    ]),
  ).toEqual([
    ['Row 90', '', 'new'],
    ['Row 5', 'fine', 'lost'],
  ]);
  expect(
    said(cells, cells, [
      hide({ hiddenColumns: [[3, 3]] }),
      hide({ hiddenColumns: [[6, 6]] }),
    ]),
  ).toEqual([
    ['Column F', '', 'new'],
    ['Column C', 'fine', 'lost'],
  ]);
});
test('a hidden row that moved with the whole sheet is the same one', () => {
  const hide = (row) => ({ sheets: { Prices: { hiddenRows: [[row, row]] } } });
  expect(
    said({ A5: 5, A30: 6 }, { A8: 5, A33: 6 }, [hide(5), hide(8)]),
  ).toEqual([['Row 8', 'fine', '']]);
});

test('a row that was added at the end, and typed over, is new', () => {
  const [one] = said(down(2, 20, 'C', { 20: 7 }), {
    ...down(2, 22, 'C', { 21: 7 }),
  });
  expect(one).toEqual(['C21', '', 'new']);
});
test('a cell that moved with the rows above it keeps its answer', () => {
  expect(
    said(
      { ...down(2, 20, 'C', { 12: 7 }), ...END },
      { ...down(5, 23, 'C', { 15: 7 }), F23: 'end' },
    ),
  ).toEqual([['C15', 'fine', '']]);
});
test('more cells that were typed over are looked at again', () => {
  expect(
    said(
      down(2, 40, 'C', { 14: 7 }),
      down(2, 40, 'C', { 14: 7, 15: 7, 16: 7 }),
    )[0],
  ).toEqual(['C14 to C16', '', 'new']);
});

const long = (end) =>
  `=${Array.from({ length: 60 }, (_, nr) => `A${nr + 1}`).join('+')}+B1*1.07${end}`;
test('a change behind the part of a formula that is kept', () => {
  const same = both({ D1: long('+C1') }, { D1: long('+C1') });
  expect(same.findings.map(({ answer }) => answer)).toEqual(['fine']);
  expect(same.findings[0].detail).toContain('…');
  const other = said({ D1: long('+C1') }, { D1: long('+C2') });
  expect(other[0]).toEqual(['D1', '', 'new']);
});

test('one that is gone takes no answer of another one', () => {
  const start = withFile(
    createItem(shape, 'w1', FIRST),
    opened({ Prices: { B2: '=A2*1.07', B5: '=A5*1.07', A9: 1 } }),
  );
  const fine = {
    ...start,
    findings: start.findings.map((one) => ({ ...one, answer: 'fine' })),
  };
  const once = withNewer(fine, opened({ Prices: { B5: '=A5*1.07', A9: 1 } }));
  expect(once.findings.map(({ place, gone }) => [place, gone])).toEqual([
    ['B2', 'gone'],
    ['B5', ''],
  ]);
  // The other one moved with the rows. Together with the one that is gone there were two.
  const twice = withNewer(once, opened({ Prices: { B7: '=A7*1.07', A11: 1 } }));
  expect(twice.findings.map(({ place, gone: is }) => [place, is])).toEqual([
    ['B2', 'gone'],
    ['B7', ''],
  ]);
  // It is back where it was.
  const back = withNewer(
    once,
    opened({ Prices: { B2: '=A2*1.07', B5: '=A5*1.07', A9: 1 } }),
  );
  expect(back.findings.map(({ place, gone: is }) => [place, is])).toEqual([
    ['B2', ''],
    ['B5', ''],
  ]);
});

test('AC-35: after a newer version there are never more than fit in a file', () => {
  const many = (from) =>
    Object.fromEntries(
      Array.from({ length: 12 }, (_, sheet) => [
        `S${from + sheet}`,
        Object.fromEntries(
          Array.from({ length: 45 }, (_, nr) => [
            `B${nr * 2 + 1}`,
            `=A${nr * 2 + 1}*1.${from}${nr + 10}`,
          ]),
        ),
      ]),
    );
  const { limit } = shape.tables.findings;
  let item = withFile(createItem(shape, 'w1', FIRST), opened(many(10)));
  for (let nr = 11; nr < 19; nr++) {
    item = withNewer(item, opened(many(nr * 10)));
    expect(item.findings.length).toBeLessThanOrEqual(limit);
  }
  // Old ones without an answer make room.
  expect(item.findings).toHaveLength(limit);
  expect(item.findings.filter(({ gone }) => gone === 'new').length).toBe(60);
  const answered = {
    ...item,
    findings: item.findings.map((one) => ({ ...one, answer: 'fix' })),
  };
  // An answer stays, and the page says how many are left out.
  const last = withNewer(answered, opened(many(90)));
  expect(last.findings).toHaveLength(limit);
  expect(last.findings.every(({ answer }) => answer === 'fix')).toBe(true);
  expect(last.more).toMatch(/^fixed \d+$/);
});

test('a name of a sheet with a sign that changes the direction', () => {
  const name = 'Prices\u202e';
  const old = withFile(
    createItem(shape, 'w1', FIRST),
    opened({ [name]: { B2: '=A2*1.07', D9: 1 } }),
  );
  const { findings } = withNewer(old, opened({ [name]: { B2: 5, D9: 1 } }));
  expect(findings.map(({ gone }) => gone)).toEqual(['gone']);
});

test.each([
  ['="https://a.com/x?from="&A2&"&apikey=Qz"', '="…"&A2&"…"'],
  ['="C:\\Users\\"&"Qz\\"&"[Rates.xlsx]S"&A1', null],
  ['=INDIRECT("Qz\\Rates.xlsx")', '=INDIRECT("…Rates.xlsx")'],
  ['="Up "&A2&" of "&B2', '="Up "&A2&" of "&B2'],
  ['=TEXT(A1,"d/m")&"a/b"', '=TEXT(A1,"d/m")&"a/b"'],
])('a folder or a key in pieces: %s', (formula, kept) => {
  const own = withoutFolders(formula);
  expect(own).not.toContain('Qz');
  if (kept) expect(own).toBe(kept);
});
