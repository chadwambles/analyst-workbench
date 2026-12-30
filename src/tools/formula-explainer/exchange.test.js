import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { toCsv } from '../../lib/export.js';
import { fromCsv, fromText } from '../../lib/sheet/in.js';
import { csvColumns, csvRows, toMarkdown } from '../../lib/sheet/out.js';
import { createItem } from '../../lib/sheet/work.js';
import { sheet } from './logic.js';

const NOW = '2027-05-20T09:00:00.000Z';
const itemOf = (formula, more = {}) => ({
  ...createItem(sheet, 'f1', NOW),
  formula,
  ...more,
});
const reason = (trap, part, why) => ({ id: `${trap}-1`, trap, part, why });
const csv = (...formulas) =>
  toCsv(csvColumns(sheet), csvRows(sheet, { formulas, selectedId: null }));
const partsOf = ({ title, program, version, copied, formula, keeps }) => ({
  title,
  program,
  version,
  copied,
  formula,
  keeps: keeps.map(({ trap, part, why }) => ({ trap, part, why })),
});

const LOOKUP = 'VLOOKUP(A2,Prices!$A$2:$C$90,3,FALSE)';
const PRICE = itemOf(`=IFERROR(${LOOKUP},"not found")`, {
  title: 'Price of a product',
  copied: 'down',
  keeps: [
    reason(
      'hides',
      `IFERROR(${LOOKUP},"not found")`,
      'Agreed with the team, and checked without it first',
    ),
    reason('column', LOOKUP, 'The price list is locked'),
  ],
});
const LINES = itemOf('=IF(\n  A1>1,\n  "a | b",\n  "*x* # `y`"\n)', {
  title: 'Twice',
  program: 'sheets',
});
const ODD = itemOf('\'=SUM(A1,"=1+1")', { title: 'Twice', version: '2019' });
const EMPTY = itemOf('', { title: 'Empty' });
const ALL = [PRICE, LINES, ODD, EMPTY];

describe('CSV', () => {
  test('AC-37: the columns, a row for each reason and one without any', () => {
    const [header, ...rows] = csv(PRICE, EMPTY).split('\r\n');
    expect(header).toBe(
      "\uFEFFname,for,version,copy it,formula,trap,part,why that's fine,found,missing,formula number",
    );
    expect(rows).toHaveLength(4);
    expect(rows[2]).toBe('Empty,Excel,Microsoft 365,,,,,,,Paste a formula,2');
    expect(rows[1]).toContain(',The column number is typed in,');
    expect(rows[1]).toContain(
      ',It hides every error; The column number is typed in,,1',
    );
  });

  test('AC-38: a formula gets an apostrophe, so it never runs', () => {
    expect(csv(PRICE)).toContain(
      '"\'=IFERROR(VLOOKUP(A2,Prices!$A$2:$C$90,3,FALSE),""not found"")"',
    );
  });

  test('AC-41: what goes out comes back, also with the same title', () => {
    const { found, unused, unnamed } = fromCsv(sheet, csv(...ALL));
    expect(found.map(({ value }) => partsOf(value))).toEqual(ALL.map(partsOf));
    expect(found.map(({ status }) => status)).toEqual([
      'Explained',
      'Explained',
      'Explained',
      'Paste a formula',
    ]);
    expect([unused, unnamed]).toEqual([[], false]);
  });

  test('AC-45: without a formula column nothing is added', () => {
    expect(fromCsv(sheet, 'name,for\nMine,Excel\n').problem).toBe(
      'The file has no "formula" column. Nothing was added.',
    );
  });

  test('only a column of formulas is enough', () => {
    const { found } = fromCsv(sheet, 'formula\n=A1\n=B1\n=B1*2\n');
    expect(found.map(({ value }) => value.formula)).toEqual([
      '=A1',
      '=B1',
      '=B1*2',
    ]);
    expect(found[0].title).toBe('Untitled formula');
  });

  test('AC-47: semicolons, another order, and versions by their year', () => {
    const { found } = fromCsv(
      sheet,
      'Version;FORMULA;For;Copy it;Name\r\n2021;"=IF(A1>1;""a"";""b"")";excel;to the right;Caf\u00e9\r\n;=A1;GOOGLE SHEETS;;Two\r\n',
    );
    expect(found.map(({ value }) => partsOf(value))).toEqual([
      partsOf(
        itemOf('=IF(A1>1;"a";"b")', {
          title: 'Caf\u00e9',
          version: '2021',
          copied: 'right',
        }),
      ),
      partsOf(itemOf('=A1', { title: 'Two', program: 'sheets' })),
    ]);
  });

  test.each([
    ['a title of 81 letters', `${'x'.repeat(81)},=A1,,,`, /title/],
    ['a formula that is too long', `Long,${'9'.repeat(8193)},,,`, /Formula/],
    ["a version that isn't there", 'Mine,=A1,2013,,', /Version/],
    ["a trap that isn't there", 'Mine,=A1,,Something,A1', /Trap/],
    ['a reason without its trap', 'Mine,=A1,,,A1', /"Trap" is empty/],
    ['a reason without its part', 'Mine,=A1,,It hides every error,', /"Part"/],
  ])('AC-46: %s is said, and the others come in', (_, row, words) => {
    const { found } = fromCsv(
      sheet,
      `name,formula,version,trap,part\nGood,=A2,,,\n${row}\n`,
    );
    expect(found).toHaveLength(2);
    expect(found[0].value.formula).toBe('=A2');
    expect(found[1].problem).toMatch(words);
  });

  test('AC-48: text after the last column', () => {
    const { found } = fromCsv(sheet, 'name,formula\nMine,=SUM(A1,B1)\n');
    expect(found[0].problem).toBeTruthy();
  });
});

describe('Markdown', () => {
  test('AC-36: the layout of the spec', () => {
    const spec = readFileSync(
      new URL('../../../specs/formula-explainer.md', import.meta.url),
      'utf8',
    );
    // The steps have the words of the tool, which can say more than the example.
    const withoutSteps = (text) =>
      text
        .split('\n')
        .filter((line) => !/^\d+\. /.test(line))
        .join('\n')
        .replace(/\n{3,}/g, '\n\n')
        .trim();
    const [, example] = spec.match(
      /```\n(## Price of a product[\s\S]*?locked \|)\n```/,
    );
    const text = toMarkdown(sheet, PRICE);
    expect(withoutSteps(text)).toBe(withoutSteps(example));
    expect(text).toMatch(
      /\n1\. VLOOKUP\(.*\n2\. IFERROR\(step 1, "not found"\)/,
    );
  });

  test('AC-42: what is copied comes back', () => {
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

  test.each([
    ['in a longer block', '````', '````', '\n\nIs it fine?'],
    ['in a block with a language', '```markdown', '```', ''],
  ])('%s, as AI agents write it', (_, start, end, after) => {
    const { found } = fromText(
      sheet,
      `Here it is:\n\n${start}\n${toMarkdown(sheet, PRICE)}${end}${after}`,
    );
    expect(partsOf(found[0].value)).toEqual(partsOf(PRICE));
  });

  test('with a language behind the fence of the formula', () => {
    const { found } = fromText(sheet, '## Mine\n\n```excel\n=A1\n```\n');
    expect(found[0].value.formula).toBe('=A1');
  });

  test('AC-49: a note is named, and is in no field', () => {
    const { found } = fromText(
      sheet,
      `${toMarkdown(sheet, PRICE)}\nAsk Kim about this one.\n`,
    );
    expect(found[0].problem).toContain('Ask Kim about this one.');
  });

  test('two code blocks under one heading', () => {
    const { found } = fromText(
      sheet,
      '## Mine\n\n```\n=A1\n```\n\n```\n=B1\n```\n',
    );
    expect(found[0].problem).toContain('"=B1"');
  });
});
