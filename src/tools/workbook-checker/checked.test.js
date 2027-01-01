import { describe, expect, test } from 'vitest';
import { createItem, newRow, renameItem } from '../../lib/sheet/work.js';
import { findIn, KINDS } from './find.js';
import { answerAll, counts, keepValues, nextStep, sheet } from './logic.js';
import { listForOwner, sayFinding, whatToDo } from './say.js';
import { bookFrom } from './testBook.js';
import { withFile, withNewer } from './versions.js';

const NOW = '2027-03-04T12:00:00.000Z';
const REASON = 'Last year, kept on purpose';

// One finding of each kind, as findIn gives it.
const EACH = {
  typed: { sheet: 'Prices', place: 'D14', count: '1', detail: '=B14*C14' },
  differs: {
    sheet: 'Prices',
    place: 'D20',
    count: '1',
    detail: '=B20+C20, in place of =B20*C20',
  },
  total: {
    sheet: 'Prices',
    place: 'D31',
    count: '1',
    detail: '=SUM(D2:D29), without row 30',
  },
  error: {
    sheet: 'Prices',
    place: 'E5',
    count: '1',
    detail: '#N/A in =VLOOKUP(A2,F:G,2,0)',
  },
  text: { sheet: 'Prices', place: 'A2 to A4', count: '3' },
  fixed: {
    sheet: 'Prices',
    place: 'F2 to F8',
    count: '7',
    detail: '1.07 in =A2*1.07',
  },
  link: { sheet: 'Prices', place: 'G2', count: '1', detail: 'Rates.xlsx' },
  sheet: { sheet: 'Old', detail: 'Hidden' },
  rows: { sheet: 'Prices', place: 'Rows 5 to 9', count: '5' },
  volatile: {
    sheet: 'Prices',
    place: 'H2',
    count: '1',
    detail: 'TODAY in =TODAY()-A2',
  },
  macros: { detail: 'Macros' },
  manual: {},
};
const KIND_NAMES = Object.keys(EACH);
const EMPTY = { sheet: '', place: '', count: '', detail: '', value: '' };
const findingOf = (kind, parts = {}, id = `f-${kind}`) =>
  newRow(sheet, 'findings', id, { kind, ...EMPTY, ...EACH[kind], ...parts });

const itemOf = (findings, parts = {}) => ({
  ...createItem(sheet, 'w1', NOW),
  title: 'Budget 2027',
  file: 'Budget 2027.xlsx',
  ...parts,
  findings,
});
const FINE = { answer: 'fine', why: REASON };
const FIX = { answer: 'fix' };
const inBar = (item) =>
  counts(item).map(({ count, words }) => `${count} ${words}`);

test('the sheet has the names and limits of the spec', () => {
  expect(sheet).toMatchObject({
    key: 'workbooks',
    item: 'workbook',
    items: 'workbooks',
    untitled: 'Untitled workbook',
    ready: 'Checked',
    fields: { file: { limit: 100 } },
    tables: {
      findings: {
        limit: 300,
        parts: {
          sheet: { limit: 31 },
          place: { limit: 60 },
          detail: { limit: 200 },
          value: { limit: 80 },
          why: { limit: 200 },
        },
      },
    },
  });
  expect(Object.keys(sheet.tables)).toEqual(['findings']);
});

test('R2: a title is never empty, and has at most 80 characters', () => {
  const titleOf = (text) => renameItem(sheet, itemOf([]), text).title;
  expect(titleOf('   ')).toBe('Untitled workbook');
  expect(titleOf('x'.repeat(80))).toBe('x'.repeat(80));
  expect(titleOf('x'.repeat(81))).toBe('x'.repeat(80));
});

describe('AC-28: the status', () => {
  test.each([
    ['nothing at all', createItem(sheet, 'w1', NOW), 'Open a workbook'],
    ['only spaces for a file', itemOf([], { file: '  ' }), 'Open a workbook'],
    [
      'a finding without an answer',
      itemOf([findingOf('typed')]),
      'Look at what was found',
    ],
    [
      'a finding without an answer and without a file, as after an import',
      itemOf([findingOf('typed')], { file: '' }),
      'Look at what was found',
    ],
    [
      'one of two without an answer',
      itemOf([findingOf('typed', FINE), findingOf('total')]),
      'Look at what was found',
    ],
    [
      'fine without a reason',
      itemOf([findingOf('typed', { answer: 'fine' })]),
      "Say why it's fine",
    ],
    [
      'fine with only spaces for a reason',
      itemOf([findingOf('typed', { answer: 'fine', why: ' \n ' })]),
      "Say why it's fine",
    ],
    ['one to fix', itemOf([findingOf('typed', FIX)]), 'Ask for a fix'],
    [
      'a new one to fix',
      itemOf([findingOf('typed', { ...FIX, gone: 'new' })]),
      'Ask for a fix',
    ],
    [
      'one to fix that was not found again, which does not count as fixed',
      itemOf([findingOf('typed', { ...FIX, gone: 'lost' })]),
      'Ask for a fix',
    ],
    [
      'one to fix that is gone',
      itemOf([findingOf('typed', { ...FIX, gone: 'gone' })]),
      'Checked',
    ],
    ['fine with a reason', itemOf([findingOf('typed', FINE)]), 'Checked'],
    ['AC-19: a file without findings', itemOf([]), 'Checked'],
    [
      'fine with a reason and without a file',
      itemOf([findingOf('typed', FINE)], { file: '' }),
      'Checked',
    ],
  ])('%s', (_, item, status) => {
    expect(sheet.status(item)).toBe(status);
  });

  test('the first that fits wins', () => {
    const open = findingOf('typed');
    const noReason = findingOf('total', { answer: 'fine' });
    const toFix = findingOf('error', FIX);
    const statusOf = (...findings) => sheet.status(itemOf(findings));
    expect(statusOf(toFix, noReason, open)).toBe('Look at what was found');
    expect(statusOf(toFix, noReason)).toBe("Say why it's fine");
    expect(statusOf(toFix)).toBe('Ask for a fix');
  });
});

describe('AC-28: the callout', () => {
  test('nothing was opened', () => {
    expect(nextStep(createItem(sheet, 'w1', NOW))).toMatchObject({
      message:
        'Open an .xlsx or .xlsm file. It is read on this device, and nothing in it is run.',
      action: 'Open an Excel file',
    });
  });

  test('the first finding without an answer', () => {
    const findings = [
      findingOf('error', FINE),
      findingOf('typed'),
      findingOf('total'),
    ];
    expect(nextStep(itemOf(findings))).toMatchObject({
      message: 'Prices, D14: a number was typed over a formula.',
      action: 'Go to that finding',
    });
  });

  test('the first one that is fine without a reason', () => {
    const findings = [
      findingOf('typed', FINE),
      findingOf('sheet', { answer: 'fine' }),
    ];
    expect(nextStep(itemOf(findings))).toMatchObject({
      message: 'Why is the hidden sheet "Old" fine?',
      action: 'Go to that finding',
    });
  });

  test('3 that have to be fixed, and one that is gone', () => {
    const findings = ['typed', 'total', 'error'].map((kind) =>
      findingOf(kind, FIX),
    );
    const gone = findingOf('fixed', { ...FIX, gone: 'gone' });
    expect(nextStep(itemOf([...findings, gone]))).toMatchObject({
      message:
        '3 things have to be fixed. Copy the list for the owner, and open the new version when it is there.',
      action: 'Copy the list',
    });
  });

  test('one that has to be fixed is not "1 things"', () => {
    const { message } = nextStep(itemOf([findingOf('typed', FIX)]));
    expect(message).toContain('1 thing ');
  });

  test('AC-29: there is none when everything is there', () => {
    expect(nextStep(itemOf([]))).toBeNull();
    expect(nextStep(itemOf([findingOf('typed', FINE)]))).toBeNull();
  });

  test.each(KIND_NAMES)(
    'it can be read for a finding of the kind %s',
    (kind) => {
      for (const answer of ['', 'fine']) {
        const { message, action } = nextStep(
          itemOf([findingOf(kind, { answer })]),
        );
        expect(action).toBe('Go to that finding');
        expect(message).not.toMatch(/undefined|null|\u2014|^[,:]|, :/);
        expect(message).toMatch(answer ? /\?$/ : /\.$/);
      }
    },
  );
});

describe('R4: the counts', () => {
  test.each([
    ['nothing', [], ['0 found', '0 to look at', '0 to fix']],
    [
      'one of each',
      [findingOf('typed'), findingOf('total', FINE), findingOf('error', FIX)],
      ['3 found', '1 to look at', '1 to fix'],
    ],
    [
      'all without an answer',
      KIND_NAMES.map((kind) => findingOf(kind)),
      ['12 found', '12 to look at', '0 to fix'],
    ],
    [
      'one that was not found again still has to be fixed',
      [findingOf('typed', { ...FIX, gone: 'lost' })],
      ['1 found', '0 to look at', '1 to fix'],
    ],
  ])('%s', (_, findings, words) => {
    expect(inBar(itemOf(findings))).toEqual(words);
  });

  test('one that is gone counts as fixed', () => {
    const item = itemOf([
      findingOf('typed', { ...FIX, gone: 'gone' }),
      findingOf('total', FIX),
    ]);
    expect(inBar(item)).toContain('1 to fix');
  });
});

describe('AC-23: the same answer for all like it', () => {
  const item = itemOf([
    findingOf('typed', FINE, 'a'),
    findingOf('typed', { place: 'D20' }, 'b'),
    findingOf('typed', { place: 'D25' }, 'c'),
    findingOf('typed', { place: 'D26', ...FIX }, 'has an answer'),
    findingOf('typed', { sheet: 'Costs' }, 'another sheet'),
    findingOf('total', {}, 'another kind'),
  ]);

  test('only those of the same kind and sheet without an answer get it', () => {
    const before = structuredClone(item);
    const after = answerAll(item, item.findings[0]);
    expect(
      after.findings.map(({ id, answer, why }) => [id, answer, why]),
    ).toEqual([
      ['a', 'fine', REASON],
      ['b', 'fine', REASON],
      ['c', 'fine', REASON],
      ['has an answer', 'fix', ''],
      ['another sheet', '', ''],
      ['another kind', '', ''],
    ]);
    expect(item).toEqual(before);
  });

  test('one without others like it changes nothing', () => {
    const alone = itemOf([findingOf('typed', FINE), findingOf('total')]);
    expect(answerAll(alone, alone.findings[0]).findings).toEqual(
      alone.findings,
    );
  });
});

describe('AC-26: the values of cells', () => {
  // Each value is in one place only, so that it can't be anything else.
  const bookWithValues = () =>
    bookFrom(
      {
        Prices: {
          A1: 'Size 867530901',
          A2: 867530902,
          A3: { text: '867530903' },
          A4: 867530904,
          D2: { formula: '=B2*C2', value: 867530905 },
          D3: { formula: '=B3*C3', value: 867530906 },
          D4: 867530907,
          D5: { formula: '=B5*C5', value: 867530908 },
          F2: { formula: '=E2*1.07', value: 867530909 },
          H2: { formula: '=TODAY()-E2', value: 867530910 },
          J2: 867530911,
          J3: 867530912,
          J4: 867530913,
          J5: { formula: '=SUM(J2:J3)', value: 867530914 },
          L2: { formula: '=E2/E3', error: '#DIV/0!' },
          N9: 'Salary of 867530915',
          P2: { formula: '=E2*G2', value: 867530916 },
          P3: { formula: '=E3*G3', value: 867530917 },
          P4: { formula: '=E4-G4', value: 867530918 },
          P5: { formula: '=E5*G5', value: 867530919 },
          P6: { formula: '=E6*G6', value: 867530920 },
        },
        Old: { A1: 'Bonus 867530921' },
      },
      {
        sheets: {
          Prices: { hiddenRows: [[9, 9]] },
          Old: { state: 'hidden' },
        },
      },
    );
  const VALUE = /8675309/;
  const openedNow = () => {
    const book = bookWithValues();
    return {
      book,
      found: findIn(book),
      file: 'Budget.xlsx',
      size: 9000,
      now: NOW,
    };
  };
  const start = createItem(sheet, 'w1', NOW);
  const values = (item) =>
    Object.fromEntries(item.findings.map(({ kind, value }) => [kind, value]));

  test('none is anywhere in what is saved', () => {
    const item = withFile(start, openedNow());
    expect(item.findings.map(({ kind }) => kind)).toEqual([
      'typed',
      'differs',
      'total',
      'error',
      'text',
      'fixed',
      'sheet',
      'rows',
      'volatile',
    ]);
    expect(item.values).toBe('');
    expect(JSON.stringify(item)).not.toMatch(VALUE);
  });

  test('none is there after a newer version', () => {
    const item = withNewer(withFile(start, openedNow()), openedNow());
    expect(JSON.stringify(item)).not.toMatch(VALUE);
  });

  test('they are kept when that is on, and only those of the findings', () => {
    const what = openedNow();
    const item = keepValues(withFile(start, what), true, what.found);
    expect(item.values).toBe('yes');
    expect(values(item)).toEqual({
      typed: '867530907',
      differs: '867530918',
      total: '867530914',
      error: '',
      text: '867530903',
      fixed: '867530909',
      sheet: '',
      rows: '',
      volatile: '867530910',
    });
    expect(JSON.stringify(item)).not.toMatch(/Salary|Bonus|Size/);
  });

  test('they are gone again when it is turned off', () => {
    const what = openedNow();
    const on = keepValues(withFile(start, what), true, what.found);
    const off = keepValues(on, false, what.found);
    expect(off.values).toBe('');
    expect(JSON.stringify(off)).not.toMatch(VALUE);
    // The rest stays.
    expect(off.findings.map(({ id, detail }) => [id, detail])).toEqual(
      on.findings.map(({ id, detail }) => [id, detail]),
    );
  });

  test('without the file, nothing is filled in, and off still works', () => {
    const what = openedNow();
    const item = withFile(start, what);
    const on = keepValues(item, true, undefined);
    expect(on.values).toBe('yes');
    expect(JSON.stringify(on)).not.toMatch(VALUE);
    const filled = keepValues(item, true, what.found);
    expect(JSON.stringify(keepValues(filled, false, undefined))).not.toMatch(
      VALUE,
    );
  });

  test('a long value is cut to the 80 characters of the spec', () => {
    const book = bookFrom({
      Prices: { F2: { formula: '=E2&"kg"&G2*1.07', value: 'x'.repeat(500) } },
    });
    const found = findIn(book);
    const what = { book, found, file: 'Budget.xlsx', size: 9000, now: NOW };
    const item = keepValues(withFile(start, what), true, found);
    expect(item.findings[0].value).toMatch(/^x+/);
    expect(item.findings[0].value.length).toBeLessThanOrEqual(80);
  });
});

describe('sayFinding: a finding in one sentence', () => {
  test.each([
    ['typed', {}, 'a number was typed over a formula'],
    ['total', {}, 'the total leaves out row 30'],
    [
      'total',
      { detail: '=SUM(D2:D29), without rows 30 to 31' },
      'the total leaves out rows 30 to 31',
    ],
    [
      'total',
      { detail: '=SUM(B2:D2), without column E' },
      'the total leaves out column E',
    ],
    [
      'total',
      { detail: '=SUM(B2:D2), without columns E to F' },
      'the total leaves out columns E to F',
    ],
  ])('%s %j', (kind, parts, words) => {
    expect(sayFinding(findingOf(kind, parts))).toBe(words);
  });

  test('every kind has its own words, on one line, without a dot at the end', () => {
    const all = KIND_NAMES.map((kind) => sayFinding(findingOf(kind)));
    expect(new Set(all).size).toBe(12);
    for (const words of all) {
      expect(words.trim()).toBe(words);
      expect(words).not.toBe('');
      expect(words).not.toMatch(/undefined|null|\u2014|\n|\.$/);
    }
  });

  test('the name of the sheet is not in it', () => {
    for (const kind of KIND_NAMES.filter((one) => one !== 'sheet')) {
      const words = sayFinding(findingOf(kind, { sheet: 'Zebra' }));
      expect(words).not.toContain('Zebra');
    }
  });

  test('one without a detail can be said too, as after an import', () => {
    for (const kind of KIND_NAMES) {
      const words = sayFinding(findingOf(kind, { detail: '' }));
      expect(words).not.toBe('');
      expect(words).not.toMatch(/undefined|null/);
    }
  });
});

describe('whatToDo', () => {
  const GO = 'In Excel, press Ctrl+G and type ';

  test('every kind has a line', () => {
    expect(Object.keys(KINDS)).toEqual(KIND_NAMES);
    for (const kind of KIND_NAMES) {
      const words = whatToDo(findingOf(kind), {});
      expect(words.trim()).not.toBe('');
      expect(words).not.toMatch(/undefined|null|\u2014/);
    }
  });

  test.each(['typed', 'differs', 'total', 'error', 'link', 'volatile'])(
    'the way to a cell, for %s',
    (kind) => {
      const { place } = EACH[kind];
      expect(whatToDo(findingOf(kind), {})).toContain(`${GO}Prices!${place}.`);
    },
  );

  test.each([
    ['Price list', "'Price list'!D14"],
    ['Q1', "'Q1'!D14"],
    ['2027', "'2027'!D14"],
    ['Costs-old', "'Costs-old'!D14"],
    ["Dana's", "'Dana''s'!D14"],
    ['Prices', 'Prices!D14'],
  ])('R10: the sheet %s', (name, place) => {
    expect(whatToDo(findingOf('typed', { sheet: name }), {})).toContain(
      `${GO}${place}.`,
    );
  });

  test('on a hidden sheet it first says how to show it', () => {
    const words = whatToDo(findingOf('typed'), { isHiddenSheet: true });
    expect(words).toContain('Prices!D14');
    expect(words.startsWith('In Excel, press Ctrl+G')).toBe(false);
  });

  test('AC-14: a very hidden sheet is shown in the editor for macros', () => {
    const hidden = whatToDo(findingOf('sheet'), {});
    const veryHidden = whatToDo(
      findingOf('sheet', { detail: 'Very hidden' }),
      {},
    );
    expect(veryHidden).not.toBe(hidden);
    expect(veryHidden).toMatch(/editor|Alt\+F11/i);
    expect(hidden).not.toMatch(/editor|Alt\+F11/i);
  });
});

describe('AC-24: the list for the owner', () => {
  test('the list in the spec', () => {
    const item = itemOf([findingOf('typed', FIX), findingOf('total', FIX)]);
    expect(listForOwner(item).trim()).toBe(
      `Hello, I looked at Budget 2027.xlsx and found 2 things to fix:

Prices
- D14: a number was typed over a formula. Going by the cells around it, it should be =B14*C14.
- D31: the total leaves out row 30.`,
    );
  });

  test('each sheet is there once, with its own findings under it', () => {
    const item = itemOf([
      findingOf('typed', FIX, 'a'),
      findingOf('typed', { sheet: 'Costs', place: 'D9', ...FIX }, 'b'),
      findingOf('total', FIX, 'c'),
    ]);
    const list = listForOwner(item);
    const lines = list.split('\n');
    expect(list).toContain('found 3 things to fix:');
    expect(lines.filter((line) => line === 'Prices')).toHaveLength(1);
    expect(lines.filter((line) => line === 'Costs')).toHaveLength(1);
    const under = (name) => lines[lines.indexOf(name) + 1];
    expect(under('Prices')).toMatch(/^- D14: /);
    expect(under('Costs')).toMatch(/^- D9: /);
    const total = lines.findIndex((line) => line.startsWith('- D31: '));
    expect(total).toBe(lines.indexOf('Prices') + 2);
  });

  test('only what has to be fixed and is not gone is in it', () => {
    const list = listForOwner(
      itemOf([
        findingOf('typed', FIX),
        findingOf('total', FINE),
        findingOf('error'),
        findingOf('fixed', { ...FIX, gone: 'gone' }),
        findingOf('volatile', { ...FIX, gone: 'lost' }),
      ]),
    );
    expect(list).toContain('found 2 things to fix:');
    expect(list).toContain('- D14: ');
    expect(list).toContain('- H2: ');
    expect(list).not.toMatch(/D31|E5|F2/);
    expect(list).not.toContain(REASON);
  });

  test('one thing is not "1 things"', () => {
    const list = listForOwner(itemOf([findingOf('typed', FIX)]));
    expect(list).toContain('1 thing ');
  });

  test.each([
    ['nothing was found', []],
    ['nothing has an answer', [findingOf('typed')]],
    ['all of it is fine', [findingOf('typed', FINE)]],
    ['all of it is gone', [findingOf('typed', { ...FIX, gone: 'gone' })]],
  ])('is empty when %s', (_, findings) => {
    expect(listForOwner(itemOf(findings))).toBe('');
  });

  test('every kind can be in it, also without a sheet or a cell', () => {
    const list = listForOwner(
      itemOf(KIND_NAMES.map((kind) => findingOf(kind, FIX))),
    );
    expect(list).toContain('found 12 things to fix:');
    expect(
      list.split('\n').filter((line) => line.startsWith('- ')),
    ).toHaveLength(12);
    expect(list).not.toMatch(/undefined|null|\u2014|- :/);
  });
});
