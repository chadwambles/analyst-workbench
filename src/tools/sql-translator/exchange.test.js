import { describe, expect, test } from 'vitest';
import { toCsv } from '../../lib/export.js';
import { fromCsv, fromText } from '../../lib/sheet/in.js';
import { csvColumns, csvRows, toMarkdown } from '../../lib/sheet/out.js';
import { sheet } from './logic.js';
import { itemOf } from './testItem.js';

// These are the translations from SQL. Milestone 66 adds those from a question.

const csv = (...translations) =>
  toCsv(csvColumns(sheet), csvRows(sheet, { translations, selectedId: null }));
// A translation without its ids, which an import makes new.
const partsOf = ({ title, direction, database, lines }) => ({
  title,
  direction,
  database,
  lines: lines.map(({ text, indent }) => ({ text, indent })),
});
const HEADER =
  'translation,starts from,database,question,row,line,spaces in front,table,one row is,column,type,key,links to,also called,values it can have,your words,read as,explained,missing,translation number';
// From "table" to "read as". A line has nothing there.
const NONE = Array(10).fill('');
const lineOf = (start, text, spaces, ...end) =>
  [...start, text, spaces, ...NONE, ...end].join(',');

const PAID = itemOf(
  "SELECT region, SUM(amount) AS total\nFROM orders\nWHERE status = 'paid'\nGROUP BY region\nORDER BY total DESC;",
  { title: 'Paid orders by region' },
);
const unclosed = itemOf("SELECT id,\n  total\n\nFROM 'orders\n-- all", {
  title: 'Twice',
  database: 'sqlserver',
});
// Text that a spreadsheet or Markdown could read as something else.
const odd = itemOf(
  '=1+1, "all"\n+3\n-5\n@home\n\'quoted\n\'=1\n   a  =  b | c\n# `x` *y* <z> \\ [n]\n## Not a title\n- **Database:** PostgreSQL\n| a | b |\n| --- | --- |\n---\n1. One\n007\n\ncaf\u00e9 \u{1F680}',
  { title: 'Twice', database: 'mysql' },
);
const empty = { ...itemOf(''), title: 'Empty', lines: [] };

describe('CSV', () => {
  test('AC-24: a row for each line, and one for a translation without any', () => {
    const paid = ['Paid orders by region', 'SQL', 'PostgreSQL', ''];
    const PAID_END = [
      '"For each region, the total of amount for orders where status is paid, highest first."',
      '',
      '1',
    ];
    const open = ['Twice', 'SQL', 'SQL Server', ''];
    const OPEN_END = ['', "Find what isn't closed", '2'];
    expect(csv(PAID, unclosed, empty).split('\r\n')).toEqual([
      `\uFEFF${HEADER}`,
      lineOf(
        [...paid, 'line 1'],
        '"SELECT region, SUM(amount) AS total"',
        '',
        ...PAID_END,
      ),
      lineOf([...paid, 'line 2'], 'FROM orders', '', ...PAID_END),
      lineOf([...paid, 'line 3'], "WHERE status = 'paid'", '', ...PAID_END),
      lineOf([...paid, 'line 4'], 'GROUP BY region', '', ...PAID_END),
      lineOf([...paid, 'line 5'], 'ORDER BY total DESC;', '', ...PAID_END),
      lineOf([...open, 'line 1'], '"SELECT id,"', '', ...OPEN_END),
      lineOf([...open, 'line 2'], 'total', '2', ...OPEN_END),
      lineOf([...open, 'line 3'], '', '', ...OPEN_END),
      lineOf([...open, 'line 4'], "FROM 'orders", '', ...OPEN_END),
      lineOf([...open, 'line 5'], "'-- all", '', ...OPEN_END),
      lineOf(
        ['Empty', 'SQL', 'PostgreSQL', '', ''],
        '',
        '',
        '',
        'Paste a query',
        '3',
      ),
      '',
    ]);
  });

  test('AC-25: text that starts as a formula gets an apostrophe', () => {
    const text = csv(odd);
    expect(text).toContain(',"\'=1+1, ""all""",');
    for (const cell of ["'+3", "'-5", "'@home"]) {
      expect(text).toContain(`,${cell},`);
    }
  });

  test('AC-28: what goes out comes back, also with the same title', () => {
    const items = [PAID, unclosed, odd, empty];
    const { found, unused, unnamed } = fromCsv(sheet, csv(...items));
    expect(found.map(({ value }) => partsOf(value))).toEqual(
      items.map(partsOf),
    );
    expect(found[0].status).toBe('Explained');
    expect(found[3].status).toBe('Paste a query');
    expect(unused).toEqual([]);
    expect(unnamed).toBe(false);
  });

  test('R21: explained and missing are skipped, and worked out again', () => {
    const { found, unused } = fromCsv(
      sheet,
      'MISSING,Line,Explained,Starts from,Translation\nPaste a query,SELECT 1,Something else,sql,Mine\n',
    );
    expect(unused).toEqual([]);
    expect(found[0]).toMatchObject({ title: 'Mine', status: 'Explained' });
  });

  test('AC-34: with semicolons and the columns in another order', () => {
    const { found } = fromCsv(
      sheet,
      'spaces in front;LINE;Database;Starts from;translation\r\n;"SELECT a; b";MySQL;SQL;Caf\u00e9\r\n4;FROM t;MySQL;SQL;Caf\u00e9\r\n',
    );
    expect(found).toHaveLength(1);
    expect(partsOf(found[0].value)).toEqual(
      partsOf(
        itemOf('SELECT a; b\n    FROM t', {
          title: 'Caf\u00e9',
          database: 'mysql',
        }),
      ),
    );
  });

  test('R21: neighbors with the same title are one, unless their number differs', () => {
    const titles = (text) => fromCsv(sheet, text).found.map((one) => one.title);
    expect(
      titles(
        'translation,starts from,line\nA,SQL,SELECT 1\nA,SQL,FROM t\nB,SQL,SELECT 2\n',
      ),
    ).toEqual(['A', 'B']);
    expect(
      titles(
        'translation,starts from,line,translation number\nA,SQL,SELECT 1,1\nA,SQL,SELECT 2,2\n',
      ),
    ).toEqual(['A', 'A']);
  });

  test('AC-32: a file without the column "translation" is refused', () => {
    expect(fromCsv(sheet, 'query,line\nMine,SELECT 1\n')).toEqual({
      problem: 'The file has no "translation" column. Nothing was added.',
    });
  });

  test.each([
    [
      'starts from',
      'JSON',
      '"JSON" is not known for "Starts from". It can be "SQL" or "A question".',
    ],
    [
      'database',
      'Oracle',
      '"Oracle" is not known for "Database". It can be "PostgreSQL", "SQL Server" or "MySQL".',
    ],
  ])('R21: another word under "%s" is a problem', (column, word, problem) => {
    expect(
      fromCsv(sheet, `translation,${column},line\nMine,${word},SELECT 1\n`)
        .found,
    ).toEqual([{ title: 'Mine', problem }]);
  });

  test('AC-33: a title of 81 characters is refused, and the good one is not', () => {
    const { found } = fromCsv(
      sheet,
      `translation,starts from,line\nGood,SQL,SELECT 1\n${'x'.repeat(80)},SQL,SELECT 1\n${'x'.repeat(81)},SQL,SELECT 1\n`,
    );
    expect(found.map(({ problem }) => problem)).toEqual([
      undefined,
      undefined,
      'The title is 81 characters. The limit is 80.',
    ]);
  });

  test('R21: a line has a limit, and is never cut', () => {
    const read = (length) =>
      fromCsv(
        sheet,
        `translation,starts from,line\nMine,SQL,${'x'.repeat(length)}\n`,
      ).found[0];
    expect(read(5000).value.lines[0].text).toHaveLength(5000);
    expect(read(5001)).toEqual({
      title: 'Mine',
      problem: 'Row 2: "Line" is 5001 characters. The limit is 5000.',
    });
  });

  test('R21: 500 lines fit, and 501 do not', () => {
    const read = (count) =>
      fromCsv(
        sheet,
        `translation,starts from,line\n${'Mine,SQL,SELECT 1\n'.repeat(count)}`,
      ).found[0];
    expect(read(500).value.lines).toHaveLength(500);
    expect(read(501)).toEqual({
      title: 'Mine',
      problem: 'There are 501 lines. The limit is 500.',
    });
  });
});

const HEAD = '- **Starts from:** SQL\n- **Database:** PostgreSQL';
const pasted = (query, after = '') =>
  fromText(
    sheet,
    `## Mine\n\n${HEAD}\n\n\`\`\`sql\n${query}\n\`\`\`\n${after}`,
  );

describe('Markdown', () => {
  test('AC-23, AC-29: is the layout of the spec, and comes back', () => {
    const text = `## Paid orders by region

- **Starts from:** SQL
- **Database:** PostgreSQL

\`\`\`sql
SELECT region, SUM(amount) AS total
FROM orders
WHERE status = 'paid'
GROUP BY region
ORDER BY total DESC;
\`\`\`
`;
    expect(toMarkdown(sheet, PAID)).toBe(text);
    const { found } = fromText(sheet, text);
    expect(found).toHaveLength(1);
    expect(found[0].status).toBe('Explained');
    expect(partsOf(found[0].value)).toEqual(partsOf(PAID));
  });

  test('the spaces in front and the empty lines are in the query', () => {
    expect(toMarkdown(sheet, unclosed)).toContain(
      "```sql\nSELECT id,\n  total\n\nFROM 'orders\n-- all\n```\n",
    );
  });

  test('an empty one says "Nothing to translate yet.", and comes back', () => {
    const text = toMarkdown(sheet, empty);
    expect(text).toBe(`## Empty\n\n${HEAD}\n\nNothing to translate yet.\n`);
    const { found } = fromText(sheet, text);
    expect(found[0].status).toBe('Paste a query');
    expect(partsOf(found[0].value)).toEqual(partsOf(empty));
  });

  test.each([
    ['odd text', odd],
    ['an unfinished query', unclosed],
    [
      'three backticks in the query',
      itemOf('SELECT 1\n/*\n```\n## Old\n```\n*/', { title: 'Fence' }),
    ],
    [
      'empty lines at both ends',
      itemOf('\nSELECT 1\n\n', { title: 'Open ends' }),
    ],
    ['a title with signs', itemOf('SELECT 1', { title: '# *A* _b_ | `c`' })],
  ])('AC-29: %s comes back as it was', (_, item) => {
    const { found } = fromText(sheet, toMarkdown(sheet, item));
    expect(found).toHaveLength(1);
    expect(partsOf(found[0].value)).toEqual(partsOf(item));
  });

  test('two translations in one text, also with a title in a query', () => {
    const { found } = fromText(
      sheet,
      `${toMarkdown(sheet, odd)}\n${toMarkdown(sheet, PAID)}`,
    );
    expect(found.map(({ value }) => partsOf(value))).toEqual(
      [odd, PAID].map(partsOf),
    );
  });

  test('line breaks of Windows are read too', () => {
    const { found } = fromText(
      sheet,
      toMarkdown(sheet, PAID).replaceAll('\n', '\r\n'),
    );
    expect(partsOf(found[0].value)).toEqual(partsOf(PAID));
  });

  test('AC-35: text after the query is named, and is in no field', () => {
    expect(pasted('SELECT 1', '\nThanks, Ann\n').found).toEqual([
      {
        title: 'Mine',
        problem: 'This is not part of a translation: "Thanks, Ann"',
      },
    ]);
  });

  test('R21: the limits hold here too', () => {
    const problemOf = (query) => pasted(query).found[0].problem;
    expect(problemOf('x'.repeat(5000))).toBeUndefined();
    expect(problemOf('x'.repeat(5001))).toContain(
      'is 5001 characters. The limit is 5000.',
    );
    expect(problemOf(`${'a\n'.repeat(499)}a`)).toBeUndefined();
    expect(problemOf(`${'a\n'.repeat(500)}a`)).toBe(
      'There are 501 lines. The limit is 500.',
    );
  });

  test('text without a heading is refused', () => {
    expect(fromText(sheet, 'Dear team, here it is').found).toBeUndefined();
  });
});

describe('AC-33: what is wrong is named', () => {
  test.each(['abc', '-3', '1.5', '1e9'])('%s spaces in front', (spaces) => {
    const read = fromCsv(
      sheet,
      `translation,line,spaces in front\r\nA,SELECT 1,${spaces}`,
    );
    expect(JSON.stringify(read)).toContain('is not a whole number');
  });
  test('a code block that never closes', () => {
    expect(fromText(sheet, '## A\n\n```sql\nSELECT 1').problem).toBe(
      "A code block isn't closed. Put ``` on a line of its own under the code. Nothing was added.",
    );
  });
});
