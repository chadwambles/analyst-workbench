import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { toCsv } from '../../lib/export.js';
import { fromCsv, fromText } from '../../lib/sheet/in.js';
import { csvColumns, csvRows, toMarkdown } from '../../lib/sheet/out.js';
import { createItem } from '../../lib/sheet/work.js';
import { CAUSES, ERRORS } from './causes.js';
import { causesFor, sheet, STATUS } from './logic.js';

const NOW = '2027-05-20T09:00:00.000Z';
const itemOf = (error, formula, more = {}) => ({
  ...createItem(sheet, 'e1', NOW),
  error,
  formula,
  ...more,
});
const checkOf = (cause, result, note = '') => ({
  id: `${cause}-1`,
  cause,
  result,
  note,
});
const csv = (...errors) =>
  toCsv(csvColumns(sheet), csvRows(sheet, { errors, selectedId: null }));
const partsOf = (one) => ({
  ...one,
  id: undefined,
  updatedAt: undefined,
  checks: one.checks.map(({ cause, result, note }) => ({
    cause,
    result,
    note,
  })),
});

const PRICE = itemOf('na', '=VLOOKUP(A2,Prices!$A$2:$C$90,3,FALSE)', {
  title: 'Price is missing for new products',
  cause: 'New products have an ID that is text, and the price list has numbers',
  fix: 'Made the IDs in the export numbers',
  checks: [
    checkOf('not-in-list', 'no', 'Ctrl+F finds it'),
    checkOf('number-or-text', 'yes', 'ISNUMBER says FALSE in A2'),
  ],
});
const RING = itemOf('circular', '=SUM(D2:D20)', {
  title: 'Twice',
  cell: 'D20',
});
const ODD = itemOf('text', '\'=SUM(A1,"=1+1";B1)', {
  title: 'Twice',
  program: 'sheets',
  cause: '=A2 | "Kim", caf\u00e9',
  checks: [checkOf('set-to-text', 'no', "'007, = and `B2`")],
});
const EMPTY = itemOf('', '', { title: 'Empty' });
const ALL = [PRICE, RING, ODD, EMPTY];

describe('CSV', () => {
  test('AC-31: the columns, a row for each check and one without any', () => {
    const [header, ...rows] = csv(PRICE, EMPTY).split('\r\n');
    expect(header).toBe(
      '\uFEFFname,for,error,in cell,formula,checked,was it,what you saw,the cause,what fixed it,missing,error number',
    );
    expect(rows).toHaveLength(4);
    expect(rows[1]).toContain(',One is a number and the other is text,Yes,');
    expect(rows[2]).toBe(`Empty,Excel,,,,,,,,,${STATUS.choose},2`);
  });

  test('AC-32: a formula gets an apostrophe, so it never runs', () => {
    expect(csv(PRICE)).toContain('"\'=VLOOKUP(A2,Prices!$A$2:$C$90,3,FALSE)"');
  });

  test('AC-35: what goes out comes back, also with the same title', () => {
    const { found, unused, unnamed } = fromCsv(sheet, csv(...ALL));
    expect(found.map(({ problem }) => problem)).toEqual(
      ALL.map(() => undefined),
    );
    expect(found.map(({ value }) => partsOf(value))).toEqual(ALL.map(partsOf));
    expect([unused, unnamed]).toEqual([[], false]);
  });

  test.each(['excel', 'sheets'])(
    'AC-35: every error comes back, for %s, in the words of the file',
    (program) => {
      const all = Object.keys(ERRORS).map((error) =>
        itemOf(error, '=A2/B2', { program, title: error }),
      );
      const file = csv(...all);
      for (const words of ['#N/A', '#####', 'circular reference'])
        expect(file).toContain(`,${words},`);
      expect(file).toContain(',shows as text,');
      const { found } = fromCsv(sheet, file);
      expect(found.map(({ value }) => partsOf(value))).toEqual(
        all.map(partsOf),
      );
    },
  );

  test('every cause comes back by its words', () => {
    for (const [cause, words] of Object.entries(CAUSES)) {
      const { found } = fromCsv(
        sheet,
        `error,formula,checked,was it\n#N/A,=A2,"${words}",no\n`,
      );
      expect(found[0].value.checks[0]).toMatchObject({ cause, result: 'no' });
    }
  });

  test("a check that doesn't fit the formula is kept, and doesn't show", () => {
    const { found } = fromCsv(
      sheet,
      'error,formula,checked,was it\n#N/A,=A2/B2,An add-in is off,no\n',
    );
    const { value } = found[0];
    expect(value.checks).toHaveLength(1);
    expect(causesFor(value).filter(({ answer }) => answer)).toEqual([]);
  });

  test('AC-39: without an error column nothing is added', () => {
    expect(fromCsv(sheet, 'name,for\nMine,Excel\n').problem).toBe(
      'The file has no "error" column. Nothing was added.',
    );
  });

  test('AC-41: semicolons, another order, and an empty "for"', () => {
    const { found } = fromCsv(
      sheet,
      'Formula;ERROR;For;Name\r\n"=IF(A1>1;""a"";""b"")";#n/a;;Caf\u00e9\r\n=A1;#ERROR!;GOOGLE SHEETS;Two\r\n',
    );
    expect(found.map(({ value }) => partsOf(value))).toEqual([
      partsOf(itemOf('na', '=IF(A1>1;"a";"b")', { title: 'Caf\u00e9' })),
      partsOf(itemOf('error', '=A1', { title: 'Two', program: 'sheets' })),
    ]);
  });

  const x = (count) => 'x'.repeat(count);
  test.each([
    ['a title of 81 letters', `${x(81)},#N/A,=A1,,,,,,`, /title/],
    ['a formula that is too long', `Mine,#N/A,${x(8193)},,,,,,`, /Formula/],
    ['a cell that is too long', `Mine,#N/A,=A1,${x(21)},,,,,`, /In cell/],
    ['a cause that is too long', `Mine,#N/A,=A1,,,,,${x(301)},`, /cause/],
    ['a fix that is too long', `Mine,#N/A,=A1,,,,,,${x(301)}`, /fixed/],
    [
      'a note that is too long',
      `Mine,#N/A,=A1,,FILTER found nothing,no,${x(201)},,`,
      /saw/,
    ],
    ["an error that isn't there", 'Mine,#OOPS!,=A1,,,,,,', /Error/],
    ["a cause that isn't there", 'Mine,#N/A,=A1,,Bad luck,no,,,', /Checked/],
    [
      'another answer',
      'Mine,#N/A,=A1,,FILTER found nothing,maybe,,,',
      /Was it/,
    ],
    ['no answer', 'Mine,#N/A,=A1,,FILTER found nothing,,,,', /Was it/],
    ['a note without a check', 'Mine,#N/A,=A1,,,,I saw it,,', /Checked/],
  ])('AC-40: %s is said, and the others come in', (_, row, words) => {
    const { found } = fromCsv(
      sheet,
      `name,error,formula,in cell,checked,was it,what you saw,the cause,what fixed it\nGood,#N/A,=A2,,,,,,\n${row}\n`,
    );
    expect(found).toHaveLength(2);
    expect(found[0].value.formula).toBe('=A2');
    expect(found[1].problem).toMatch(words);
  });

  test('the limits themselves fit, and so do 20 checks', () => {
    const most = itemOf('na', `=${x(8191)}`, {
      title: x(80),
      cell: x(20),
      cause: x(300),
      fix: x(300),
      checks: Object.keys(CAUSES)
        .slice(0, 20)
        .map((cause) => checkOf(cause, 'no', x(200))),
    });
    const { found } = fromCsv(sheet, csv(most));
    expect(partsOf(found[0].value)).toEqual(partsOf(most));
    const more = {
      ...most,
      checks: Object.keys(CAUSES)
        .slice(0, 21)
        .map((cause) => checkOf(cause, 'no')),
    };
    expect(fromCsv(sheet, csv(more)).found[0].problem).toMatch(/20/);
  });

  test('AC-42: text after the last column', () => {
    const { found } = fromCsv(sheet, 'error,formula\n#N/A,=SUM(A1,B1)\n');
    expect(found[0].problem).toBeTruthy();
  });
});

describe('Markdown', () => {
  test('AC-30: the layout of the spec', () => {
    const spec = readFileSync(
      new URL('../../../specs/formula-error.md', import.meta.url),
      'utf8',
    );
    const [, example] = spec.match(
      /```\n(## Price is missing for new products[\s\S]*?in A2 \|)\n```/,
    );
    expect(toMarkdown(sheet, PRICE).trim()).toBe(example);
  });

  test('without checks it says so, and "In cell" is there when it is filled in', () => {
    expect(toMarkdown(sheet, RING)).toContain('- **In cell:** D20\n');
    expect(toMarkdown(sheet, RING)).toContain('Nothing checked yet.');
    expect(toMarkdown(sheet, PRICE)).not.toContain('In cell');
  });

  test('AC-36: what is copied comes back', () => {
    const { found, leftOut } = fromText(
      sheet,
      ALL.map((one) => toMarkdown(sheet, one)).join('\n'),
    );
    expect(found.map(({ problem }) => problem)).toEqual(
      ALL.map(() => undefined),
    );
    expect(found.map(({ value }) => partsOf(value))).toEqual(ALL.map(partsOf));
    expect(leftOut).toBe(false);
  });

  test('a formula with a code fence and a heading in it stays whole', () => {
    const one = itemOf('value', '=A1&"\n```\n## Not a title\n"', {
      title: 'Odd',
    });
    const { found } = fromText(sheet, toMarkdown(sheet, one));
    expect(found.map(({ value }) => partsOf(value))).toEqual([partsOf(one)]);
  });

  test('AC-43: a note is named, and is in no field', () => {
    const { found } = fromText(
      sheet,
      `${toMarkdown(sheet, PRICE)}\nAsk Kim about this one.\n`,
    );
    expect(found[0].problem).toContain('Ask Kim about this one.');
  });
});
