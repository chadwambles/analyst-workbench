import { describe, expect, test } from 'vitest';
import { createItem } from '../../lib/sheet/work.js';
import { findIn } from './find.js';
import { sheet as shape } from './logic.js';
import { bookFrom } from './testBook.js';
import {
  looksLikeAnother,
  sayUnread,
  withFile,
  withNewer,
} from './versions.js';

const FIRST = '2027-03-04T12:00:00.000Z';
const LATER = '2027-03-11T12:00:00.000Z';

const opened = (sheets, more, now = FIRST) => {
  const book = bookFrom(sheets, more ?? {});
  return { book, found: findIn(book), file: 'Budget.xlsx', size: 9000, now };
};
const firstOf = (sheets, more) =>
  withFile(createItem(shape, 'w1', FIRST), opened(sheets, more));
const newer = (item, sheets, more) =>
  withNewer(item, opened(sheets, more, LATER));

// The same work with an answer for the finding in that cell, or for each of a kind.
const answered = (item, where, answer, why = '') => ({
  ...item,
  findings: item.findings.map((one) =>
    one.place === where || one.kind === where ? { ...one, answer, why } : one,
  ),
});
const at = (item, place) => item.findings.find((one) => one.place === place);
const ofKind = (item, kind) => item.findings.filter((one) => one.kind === kind);
const about = ({ place, answer, why, gone }) => [place, answer, why, gone];

// A price that is raised by 7 percent in every row, from one row to another.
const raised = (from, to = from) =>
  Object.fromEntries(
    Array.from({ length: to - from + 1 }, (_, index) => from + index).map(
      (row) => [`B${row}`, `=A${row}*1.07`],
    ),
  );
const WHY = 'The rise that we agreed on';

test('a sheet that stops at its long formulas says how many cells were read', () =>
  expect(
    sayUnread({
      partly: { cells: 4000, sheet: 'Costs', isCut: true },
      sheets: [{}, {}],
      left: 0,
    }),
  ).toBe("The first 4,000 cells were read. The rest of Costs wasn't."));

describe('withFile: the first file of a workbook', () => {
  const item = firstOf(
    { Prices: raised(2, 4), Costs: { A1: { error: '#N/A' } } },
    { sheets: { Costs: { state: 'hidden' } } },
  );

  test('the file and its counts', () => {
    expect(item).toMatchObject({
      id: 'w1',
      file: 'Budget.xlsx',
      checked: '2027-03-04',
      sheetCount: '2',
      formulaCount: '3',
      macros: 'no',
      partly: '',
      values: '',
    });
    expect(typeof item.size).toBe('string');
    expect(item.size.length).toBeLessThanOrEqual(10);
  });

  test('the findings, without an answer or a mark', () => {
    expect(item.findings.map(({ kind, sheet }) => [kind, sheet])).toEqual([
      ['error', 'Costs'],
      ['fixed', 'Prices'],
      ['sheet', 'Costs'],
    ]);
    for (const one of item.findings)
      expect(one).toMatchObject({ answer: '', why: '', gone: '' });
    expect(new Set(item.findings.map(({ id }) => id)).size).toBe(3);
  });

  test('macros, and a file that is only partly read', () => {
    const { macros, partly } = firstOf(
      { Prices: { A1: 5 } },
      {
        hasMacros: true,
        partly: { cells: 500_000, sheet: 'Prices', isCut: false },
      },
    );
    expect([macros, partly]).toEqual(['yes', 'yes']);
  });

  test('a file without findings', () => {
    expect(firstOf({ Prices: { A1: 5 } }).findings).toEqual([]);
  });

  test('the item that it gets stays as it was', () => {
    const empty = createItem(shape, 'w1', FIRST);
    const before = structuredClone(empty);
    withFile(empty, opened({ Prices: raised(2) }));
    expect(empty).toEqual(before);
  });
});

describe('AC-25: a finding that is there in both', () => {
  const before = answered(
    firstOf({ Prices: raised(2, 4) }),
    'fixed',
    'fine',
    WHY,
  );
  const [{ id }] = before.findings;

  test.each([
    ['nothing changed', { Prices: raised(2, 4) }, 'B2 to B4'],
    ['a row was added above', { Prices: raised(3, 5) }, 'B3 to B5'],
    [
      'a row was added below',
      { Prices: { ...raised(2, 4), A9: 5 } },
      'B2 to B4',
    ],
    ['a row was added in between', { Prices: raised(2, 5) }, 'B2 to B5'],
    ['the range grew a lot', { Prices: raised(2, 40) }, 'B2 to B40'],
    ['a sheet was added', { New: { A1: 5 }, Prices: raised(2, 4) }, 'B2 to B4'],
  ])('keeps its id, answer and reason when %s', (_, sheets, place) => {
    const after = newer(before, sheets);
    expect(after.findings).toHaveLength(1);
    expect(after.findings[0]).toMatchObject({
      id,
      place,
      answer: 'fine',
      why: WHY,
      gone: '',
    });
  });

  test('its cells and its formula are those of the newer version', () => {
    const [one] = newer(before, { Prices: raised(3, 6) }).findings;
    expect(one).toMatchObject({ count: '4', detail: '1.07 in =A3*1.07' });
  });

  test('a total that moved with its range', () => {
    const total = (row) => ({
      Prices: {
        [`D${row}`]: 5,
        [`D${row + 1}`]: 6,
        [`D${row + 2}`]: 7,
        [`D${row + 3}`]: `=SUM(D${row}:D${row + 1})`,
      },
    });
    const old = answered(firstOf(total(2)), 'total', 'fix');
    const after = newer(old, total(3));
    expect(after.findings).toHaveLength(1);
    expect(after.findings[0]).toMatchObject({
      place: 'D6',
      detail: '=SUM(D3:D4), without row 5',
      answer: 'fix',
      gone: '',
    });
  });

  test('ones without a formula', () => {
    const sheets = {
      Prices: { A1: 'Size', A2: 5, A3: { text: '6' }, A4: 7 },
      Old: { A1: 5 },
    };
    const more = {
      sheets: { Old: { state: 'hidden' } },
      links: ['Prices.xlsx'],
      hasMacros: true,
      isManual: true,
    };
    const first = firstOf(sheets, more);
    const kinds = ['text', 'link', 'sheet', 'macros', 'manual'];
    expect(first.findings.map(({ kind }) => kind)).toEqual(kinds);
    const old = kinds.reduce(
      (item, kind) => answered(item, kind, 'fine', `Why ${kind}`),
      first,
    );
    const after = newer(old, sheets, more);
    expect(after.findings.map((one) => [one.kind, one.why, one.gone])).toEqual(
      kinds.map((kind) => [kind, `Why ${kind}`, '']),
    );
  });

  test('the file, the day and the counts are those of the newer version', () => {
    const after = withNewer(before, {
      ...opened({ Prices: raised(2, 5), New: {} }, {}, LATER),
      file: 'Budget v2.xlsx',
    });
    expect(after).toMatchObject({
      id: 'w1',
      file: 'Budget v2.xlsx',
      checked: '2027-03-11',
      sheetCount: '2',
      formulaCount: '4',
    });
  });

  test('the item that it gets stays as it was', () => {
    const copy = structuredClone(before);
    newer(before, { Prices: raised(3, 5) });
    expect(before).toEqual(copy);
  });
});

describe('AC-25: findings that are gone, and new ones', () => {
  const ERROR = { error: '#N/A' };

  test('one that is not there any more is gone, and keeps its answer', () => {
    const old = answered(firstOf({ Prices: raised(2) }), 'fixed', 'fix');
    const after = newer(old, { Prices: { B2: '=A2*C2' } });
    expect(after.findings.map(about)).toEqual([['B2', 'fix', '', 'gone']]);
  });

  test('new ones are at the top, without an answer', () => {
    const old = answered(firstOf({ Prices: raised(2) }), 'fixed', 'fine', WHY);
    const after = newer(old, {
      Prices: { ...raised(2), D9: '=TODAY()', E20: '=NOW()' },
    });
    expect(after.findings.map(about)).toEqual([
      ['D9', '', '', 'new'],
      ['E20', '', '', 'new'],
      ['B2', 'fine', WHY, ''],
    ]);
    expect(new Set(after.findings.map(({ id }) => id)).size).toBe(3);
  });

  test('one that was fixed while the same came on another sheet', () => {
    const old = answered(
      firstOf({ Prices: raised(2), Costs: { B2: 5 } }),
      'fixed',
      'fine',
      WHY,
    );
    const after = newer(old, { Prices: { B2: '=A2*C2' }, Costs: raised(2) });
    expect(
      after.findings.map(({ sheet, answer, why, gone }) => [
        sheet,
        answer,
        why,
        gone,
      ]),
    ).toEqual([
      ['Costs', '', '', 'new'],
      ['Prices', 'fine', WHY, 'gone'],
    ]);
  });

  // The rule says that they are the same, and "when it isn't clear" that the old one is
  // "Not found again". In both, the old one isn't called fixed.
  test('one that was fixed while the same came lower on the sheet is not gone', () => {
    const old = answered(firstOf({ Prices: raised(2) }), 'fixed', 'fix');
    const after = newer(old, { Prices: { B2: '=A2*C2', ...raised(30) } });
    const kept = after.findings.find(({ id }) => id === old.findings[0].id);
    expect(kept.answer).toBe('fix');
    expect(['', 'lost']).toContain(kept.gone);
  });

  test('another kind in the same cell is a new finding', () => {
    const old = answered(firstOf({ Prices: raised(2) }), 'fixed', 'fine', WHY);
    const after = newer(old, { Prices: { B2: ERROR } });
    expect(ofKind(after, 'error').map(about)).toEqual([['B2', '', '', 'new']]);
    expect(ofKind(after, 'fixed')[0]).toMatchObject({
      answer: 'fine',
      why: WHY,
    });
    expect(ofKind(after, 'fixed')[0].gone).not.toBe('');
  });

  test('a sheet with another name: its findings are new, and no answer is taken along', () => {
    const old = answered(
      firstOf({ Prices: raised(2), Costs: { A1: 5 } }),
      'fixed',
      'fine',
      WHY,
    );
    const after = newer(old, { 'Prices 2027': raised(2), Costs: { A1: 5 } });
    const on = (name) => after.findings.filter(({ sheet }) => sheet === name);
    expect(on('Prices 2027').map(about)).toEqual([['B2', '', '', 'new']]);
    expect(on('Prices')).toHaveLength(1);
    expect(on('Prices')[0]).toMatchObject({ answer: 'fine', why: WHY });
    expect(['lost', 'gone']).toContain(on('Prices')[0].gone);
  });

  test('when every problem is fixed, all are gone', () => {
    const old = firstOf({
      Prices: { ...raised(2), D9: '=TODAY()', E20: ERROR },
    });
    const after = newer(old, { Prices: { A1: 5 } });
    expect(after.findings.map(({ gone }) => gone)).toEqual(
      Array(3).fill('gone'),
    );
  });
});

describe('R12: two findings with the same formula', () => {
  const old = answered(
    answered(
      firstOf({ Prices: { ...raised(2), ...raised(9) } }),
      'B2',
      'fine',
      WHY,
    ),
    'B9',
    'fix',
  );

  test('in the same cells, each keeps its own answer', () => {
    const after = newer(old, { Prices: { ...raised(2), ...raised(9) } });
    expect(after.findings.map(about)).toEqual([
      ['B2', 'fine', WHY, ''],
      ['B9', 'fix', '', ''],
    ]);
    expect(after.findings.map(({ id }) => id)).toEqual(
      old.findings.map(({ id }) => id),
    );
  });

  test('with one of them fixed, the other keeps its own answer', () => {
    const after = newer(old, { Prices: { B2: '=A2*C2', ...raised(9) } });
    const kept = old.findings.map(({ id }) =>
      after.findings.find((one) => one.id === id),
    );
    expect(about(kept[1])).toEqual(['B9', 'fix', '', '']);
    expect(kept[0].answer).toBe('fine');
    expect(kept[0].gone).not.toBe('');
  });

  test('after a row was added above both, neither gets the answer of the other', () => {
    const after = newer(old, { Prices: { ...raised(3), ...raised(10) } });
    const now = after.findings.filter(({ gone }) => ['', 'new'].includes(gone));
    expect(now.map(({ place }) => place).sort()).toEqual(['B10', 'B3']);
    expect(['', 'fine']).toContain(at({ findings: now }, 'B3').answer);
    expect(['', 'fix']).toContain(at({ findings: now }, 'B10').answer);
  });
});

describe('R12: a second newer version', () => {
  test('a new finding that stays is not new any more, and keeps its answer', () => {
    const first = answered(firstOf({ Prices: raised(2) }), 'B2', 'fine', WHY);
    const sheets = { Prices: { ...raised(3), D9: '=TODAY()' } };
    const second = answered(newer(first, sheets), 'D9', 'fix');
    expect(at(second, 'D9').gone).toBe('new');
    const third = newer(second, {
      Prices: { ...raised(4), D10: '=TODAY()' },
    });
    expect(third.findings.map(about).sort()).toEqual([
      ['B4', 'fine', WHY, ''],
      ['D10', 'fix', '', ''],
    ]);
  });

  test('one that is fixed in the second is gone then', () => {
    const first = answered(firstOf({ Prices: raised(2) }), 'B2', 'fix');
    const second = newer(first, { Prices: raised(3) });
    const third = newer(second, { Prices: { A1: 5 } });
    expect(third.findings).toHaveLength(1);
    expect(third.findings[0]).toMatchObject({ answer: 'fix', gone: 'gone' });
  });
});

describe('R12: whether it looks like another workbook', () => {
  const item = firstOf({ Prices: raised(2), Costs: { A1: 5 } });
  test.each([
    ['the same sheets', { Prices: {}, Costs: {} }, false],
    ['one sheet with the same name', { Costs: {}, Stock: {} }, false],
    ['no sheet with the same name', { Stock: {}, Staff: {} }, true],
  ])('%s', (_, sheets, expected) => {
    expect(looksLikeAnother(item, bookFrom(sheets))).toBe(expected);
  });

  test('the names in the findings count, for a workbook that was imported', () => {
    const imported = {
      ...createItem(shape, 'w2', FIRST),
      findings: item.findings,
    };
    expect(looksLikeAnother(imported, bookFrom({ Prices: {} }))).toBe(false);
    expect(looksLikeAnother(imported, bookFrom({ Stock: {} }))).toBe(true);
  });
});

describe('R12: a cell in a column that was copied down', () => {
  const column = (typed, last = 20) =>
    Object.fromEntries(
      Array.from({ length: last }, (_, index) => index + 1).flatMap((row) => [
        [`A${row}`, row],
        [`B${row}`, row * 2],
        [`C${row}`, row === typed ? 999 : `=A${row}*B${row}`],
      ]),
    );
  const fine = answered(firstOf({ P: column(5) }), 'C5', 'fine', 'agreed');

  test('AC-25: another cell that is typed over is a new one', () => {
    const next = newer(fine, { P: column(12) });
    expect(about(at(next, 'C12'))).toEqual(['C12', '', '', 'new']);
    expect(about(at(next, 'C5'))).toEqual(['C5', 'fine', 'agreed', 'lost']);
  });
  test('AC-25: also when a few rows were added at the end', () => {
    const next = newer(fine, { P: column(12, 23) });
    expect(at(next, 'C12').gone).toBe('new');
  });
  test('AC-25: the same one keeps its answer after rows were added above', () => {
    const next = newer(fine, { P: moveDown(column(5), 2) });
    expect(about(at(next, 'C7'))).toEqual(['C7', 'fine', 'agreed', '']);
    expect(next.findings).toHaveLength(1);
  });
});
// The same cells, a few rows lower.
function moveDown(cells, rows) {
  const lower = (text) =>
    text.replace(/([A-Z])(\d+)/g, (all, column, row) => column + (+row + rows));
  return Object.fromEntries(
    Object.entries(cells).map(([place, what]) => [
      lower(place),
      typeof what === 'string' ? lower(what) : what,
    ]),
  );
}
