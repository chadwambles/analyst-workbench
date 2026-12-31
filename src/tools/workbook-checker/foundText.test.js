// "Copy what was found", from the rules of milestone 78.
import * as fc from 'fast-check';
import { describe, expect, test } from 'vitest';
import { createItem, newRow } from '../../lib/sheet/work.js';
import { foundCopy, foundText } from './foundText.js';
import { sheet } from './logic.js';
import sample from './sample.json';

const NOW = '2027-03-04T12:00:00.000Z';
const REASON = 'Last year, kept on purpose';
const FINE = { answer: 'fine', why: REASON };
const FIX = { answer: 'fix' };

// One finding of each kind, as the tool saves it, and what has to be in the text for it.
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
const EMPTY = { sheet: '', place: '', count: '', detail: '', value: '' };
let nr = 0;
const findingOf = (kind, parts = {}) =>
  newRow(sheet, 'findings', `f${(nr += 1)}`, {
    kind,
    ...EMPTY,
    ...EACH[kind],
    ...parts,
  });
const itemOf = (findings, parts = {}) => ({
  ...createItem(sheet, 'w1', NOW),
  title: 'Budget 2027',
  file: 'Budget 2027.xlsx',
  ...parts,
  findings,
});
const copied = (findings, parts) => foundText(itemOf(findings, parts));
const linesOf = (text) => text.split(/\r\n|\r|\n/);
// The line with this in it, and those under it up to the next finding.
const partAbout = (text, words) => {
  const lines = linesOf(text);
  const start = lines.findIndex((line) => line.includes(words));
  expect(start).toBeGreaterThan(-1);
  const next = lines.findIndex(
    (line, at) => at > start && line.startsWith('• '),
  );
  return lines.slice(start, next < 0 ? undefined : next).join('\n');
};

describe('AC-61: all findings, with the answer and the reason of each', () => {
  test('the title, and then the findings', () => {
    const lines = linesOf(copied([findingOf('typed', FIX)]));
    expect(lines[0]).toBe('What was found in "Budget 2027"');
    expect(lines[1]).toBe('');
    expect(lines.some((line) => line.startsWith('• '))).toBe(true);
  });
  test('to fix, fine, and without an answer', () => {
    const text = copied([
      findingOf('typed', FIX),
      findingOf('total', FINE),
      findingOf('fixed'),
    ]);
    const typed = partAbout(text, 'D14');
    expect(typed).toContain('a number was typed over a formula');
    expect(typed).toMatch(/has to be fixed/i);
    expect(typed).not.toMatch(/\bfine\b/i);
    const total = partAbout(text, 'D31');
    expect(total).toContain('the total leaves out row 30');
    expect(total).toMatch(/\bfine\b/i);
    expect(total).toContain(REASON);
    expect(total).not.toMatch(/has to be fixed/i);
    const open = partAbout(text, 'F2 to F8');
    expect(open).not.toMatch(/\bfine\b|has to be fixed/i);
    expect(open).not.toContain(REASON);
    expect(text.split(REASON)).toHaveLength(2);
  });
  test('each has its own reason', () => {
    const text = copied([
      findingOf('typed', { answer: 'fine', why: 'The owner knows' }),
      findingOf('total', { answer: 'fine', why: 'Row 30 is a note' }),
    ]);
    expect(partAbout(text, 'D14')).toContain('The owner knows');
    expect(partAbout(text, 'D31')).toContain('Row 30 is a note');
  });
  test('fine without a reason has no empty one', () => {
    for (const why of ['', '   ']) {
      const text = copied([findingOf('typed', { answer: 'fine', why })]);
      expect(partAbout(text, 'D14')).toMatch(/\bfine\b/i);
      expect(text).not.toMatch(/because:?\s*$/m);
    }
  });
  test.each([
    ['typed', ['Prices', 'D14', '=B14*C14']],
    ['differs', ['Prices', 'D20', '=B20+C20']],
    ['total', ['Prices', 'D31', 'row 30']],
    ['error', ['Prices', 'E5', '#N/A']],
    ['text', ['Prices', 'A2 to A4']],
    ['fixed', ['Prices', 'F2 to F8', '1.07']],
    ['link', ['Prices', 'G2', 'Rates.xlsx']],
    ['sheet', ['Old']],
    ['rows', ['Prices', '5 to 9']],
    ['volatile', ['Prices', 'H2', 'TODAY']],
    ['macros', []],
    ['manual', []],
  ])('one of the kind %s', (kind, expected) => {
    for (const answer of [{}, FINE, FIX]) {
      const text = copied([findingOf(kind, answer)]);
      for (const words of expected) expect(text).toContain(words);
      expect(linesOf(text).some((line) => /^• \S/.test(line))).toBe(true);
      expect(text).not.toMatch(/undefined|null|\u2014|: ,|• [:,]/);
    }
  });
  test('the findings of one sheet are together', () => {
    const text = copied([
      findingOf('typed', { place: 'D101' }),
      findingOf('typed', { sheet: 'Costs', place: 'D202' }),
      findingOf('total', { place: 'D103' }),
      findingOf('total', { sheet: 'Costs', place: 'D204' }),
    ]);
    const at = Object.fromEntries(
      ['D101', 'D103', 'D202', 'D204'].map((place) => [
        place,
        text.indexOf(place),
      ]),
    );
    expect(Object.values(at)).not.toContain(-1);
    expect(at.D103 < at.D202 || at.D204 < at.D101).toBe(true);
    expect(text).toContain('Prices');
    expect(text).toContain('Costs');
  });
  test('60 of a kind and 300 together are all there', () => {
    const kinds = ['typed', 'differs', 'error', 'text', 'fixed'];
    const all = kinds.flatMap((kind, own) =>
      Array.from({ length: 60 }, (_, at) =>
        findingOf(kind, { place: `K${1001 + own * 100 + at}` }),
      ),
    );
    const text = copied(all);
    for (const { place } of all) expect(text).toContain(place);
  });
  test('it says how many were left out', () => {
    const findings = [findingOf('text'), findingOf('fixed')];
    expect(copied(findings, { more: 'text 214' })).toContain('214 more');
    const both = copied(findings, { more: 'text 214, fixed 31' });
    expect(both).toContain('214 more');
    expect(both).toContain('31 more');
    expect(copied(findings, { more: '' })).not.toMatch(/\d+ more/);
  });
  test('an imported workbook without a file has them too', () => {
    expect(copied([findingOf('typed')], { file: '' })).toContain('D14');
  });
});

describe('AC-62: the values of cells', () => {
  const own = { value: '867530907' };
  test('are there when they are kept', () => {
    const text = copied(
      [findingOf('typed', own), findingOf('text', { value: '867530911' })],
      { values: 'yes' },
    );
    expect(partAbout(text, 'D14')).toContain('867530907');
    expect(partAbout(text, 'A2 to A4')).toContain('867530911');
  });
  test('are not there when they are not kept', () => {
    // Also when a value is still in the work.
    for (const kind of Object.keys(EACH))
      expect(copied([findingOf(kind, own)], { values: '' })).not.toContain(
        '8675309',
      );
  });
  test('a finding without a value has no empty one', () => {
    const text = copied([findingOf('typed')], { values: 'yes' });
    expect(text).toContain('D14');
    expect(text).not.toMatch(/undefined|null|: ?$/m);
  });
  test('one of 40 characters is whole, and one of 41 is cut', () => {
    const withValue = (value) =>
      copied([findingOf('text', { value })], { values: 'yes' });
    expect(withValue('x'.repeat(40))).toMatch(/x{40}(?!x|\.\.\.)/);
    const text = withValue('x'.repeat(41));
    expect(text).toMatch(/x{30}/);
    expect(text).not.toContain('x'.repeat(41));
    const emoji = withValue(`a${'😀'.repeat(30)}`);
    expect(emoji).toContain('a😀😀');
    expect(emoji.isWellFormed()).toBe(true);
  });
});

describe('nothing found', () => {
  test('in the words of the page', () => {
    const text = copied([]);
    expect(linesOf(text)[0]).toBe('What was found in "Budget 2027"');
    expect(text).toContain(
      "The tool found none of its 12 things. That doesn't mean that the numbers are right.",
    );
    expect(text).not.toMatch(/correct/i);
  });
  test('in a file that was read in part', () => {
    const text = copied([], { partly: 'yes' });
    expect(text).toContain('in the part that was read');
  });
});

test('there is nothing to copy before a file is opened', () => {
  expect(foundText(createItem(sheet, 'w1', NOW))).toBe('');
  expect(copied([], { file: '' })).toBe('');
  expect(copied([], { file: '  ' })).toBe('');
});

describe('AC-63: nothing in it runs in a sheet', () => {
  // "zq" is in no word of the tool, so no line may start with it.
  const expectSafe = (text) => {
    expect(text).toMatch(/zq/i);
    expect(text).not.toContain('\t');
    for (const line of linesOf(text).filter((one) => one !== ''))
      expect(line).toMatch(/^(•|(?!zq)[a-z])/i);
  };
  const KINDS = Object.keys(EACH);
  const BAD = [
    ...['=zq', '+zq', '-zq', '@zq', '＝zq', '＋zq', '－zq', '＠zq'],
    ...['\t=zq', '\n=zq', '\r=zq', '\r\n=zq', 'zq\tzq', 'zq\nzq', 'zq\n\nzq'],
    ...['"zq\n=zq"', ' =zq'],
  ];
  test.each(BAD)('%j as a title, a sheet, a reason and a value', (bad) => {
    expectSafe(copied([findingOf('typed')], { title: bad }));
    expectSafe(copied([], { title: bad }));
    for (const kind of KINDS) {
      expectSafe(copied([findingOf(kind, { answer: 'fine', why: bad })]));
      expectSafe(copied([findingOf(kind, { sheet: bad, place: 'D14' })]));
    }
    expectSafe(copied([findingOf('link', { detail: bad })]));
    expectSafe(copied([findingOf('typed', { detail: `=${bad}` })]));
    expectSafe(copied([findingOf('text', { value: bad })], { values: 'yes' }));
  });
  test('a tab and a line break become a space', () => {
    const text = copied(
      [
        findingOf('text', {
          sheet: 'Old\tlist\nof May',
          value: '4\t5\n6',
          answer: 'fine',
          why: 'two\toffices\nand a shop',
        }),
      ],
      { title: 'Budget\tof\nMay', values: 'yes' },
    );
    expect(linesOf(text)[0]).toBe('What was found in "Budget of May"');
    for (const words of ['Old list of May', '4 5 6', 'two offices and a shop'])
      expect(text).toContain(words);
  });
  test('with any title, sheets, values and reasons', async () => {
    const bad = fc
      .array(
        fc.constantFrom(
          ...['=', '+', '-', '@', '＝', '\t', '\n', '\r', ' ', '"', '•', 'zq'],
        ),
        { minLength: 1, maxLength: 8 },
      )
      .map((parts) => `${parts.join('')}zq`);
    const findings = fc.array(
      fc.record({
        kind: fc.constantFrom(...KINDS),
        sheet: bad,
        value: bad,
        detail: bad,
        answer: fc.constantFrom('', 'fine', 'fix'),
        why: bad,
      }),
      { minLength: 1, maxLength: 4 },
    );
    await fc.assert(
      fc.property(
        bad,
        findings,
        fc.constantFrom('', 'yes'),
        (title, all, values) => {
          const own = all.map(({ kind, ...parts }) => findingOf(kind, parts));
          expectSafe(copied(own, { title, values }));
        },
      ),
      { numRuns: 300 },
    );
  });
});

test('one that was not found again says so', () => {
  const lost = 'It was not found again in the newer version';
  const one = sample.workbooks
    .flatMap((item) => item.findings.map((finding) => ({ item, finding })))
    .find(({ finding }) => finding.gone === 'lost');
  expect(foundText(one.item)).toContain(lost);
  const findings = one.item.findings.map((own) => ({ ...own, gone: '' }));
  expect(foundText({ ...one.item, findings })).not.toContain(lost);
});

test('a finding without an answer says so', () => {
  expect(copied([findingOf('fixed')])).toContain('No answer yet.');
  expect(copied([findingOf('fixed', FIX)])).not.toContain('No answer yet.');
});
describe('the line at the button says whether the copy has values', () => {
  const lineFor = (findings, parts) => foundCopy(itemOf(findings, parts)).line;
  const HAS =
    'The copy of what was found has formulas, the names of sheets and linked files, and values of cells.';
  const HAS_NOT =
    'The copy of what was found has formulas and the names of sheets and linked files, but no values of cells.';
  const kept = { values: 'yes' };
  test('one value is enough', () => {
    const findings = [findingOf('typed', { value: '120' }), findingOf('total')];
    expect(lineFor(findings, kept)).toBe(HAS);
    expect(lineFor(findings)).toBe(HAS_NOT);
  });
  test('none, when no finding has one', () => {
    expect(lineFor([findingOf('typed')], kept)).toBe(HAS_NOT);
  });
});
