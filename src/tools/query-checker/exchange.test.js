import { describe, expect, test } from 'vitest';
import { toCsv } from '../../lib/export.js';
import { fromCsv, fromText } from '../../lib/sheet/in.js';
import { csvColumns, csvRows, toMarkdown } from '../../lib/sheet/out.js';
import { sheet } from './logic.js';
import { queryOf } from './testQuery.js';

const csv = (...queries) =>
  toCsv(csvColumns(sheet), csvRows(sheet, { queries, selectedId: null }));
// A query without its ids, which an import makes new.
const partsOf = ({ title, database, lines }) => ({
  title,
  database,
  lines: lines.map((line) => ({ ...line, id: '' })),
});
const HEADER =
  "query,database,row,line,spaces in front,why that's fine,found,missing,query number";

const MAY = queryOf(
  "SELECT id, total\nFROM orders\nWHERE ordered_on BETWEEN '2027-05-01' AND '2027-05-31'",
  { title: 'Orders in May', whys: { 3: 'ordered_on has no time' } },
);
const shares = queryOf(
  'SELECT city,\n  COUNT(paid_on) / COUNT(*) AS paid\n\nFROM orders\n-- by city\nGROUP BY city',
  { title: 'Shares', database: 'sqlserver' },
);
const odd = queryOf(
  '=1+1, "all"\n+3\n-5\n@home\n\'quoted\n\'=1\n   a  =  b | c\n# `x` *y* <z> \\ [n]\n---\n1. One\n007\n\ncaf\u00e9 \u{1F680}',
  { title: 'Shares', database: 'mysql', whys: { 2: '=SUM(A1) | "x"' } },
);
const empty = { ...queryOf(''), title: 'Empty', lines: [] };

describe('CSV', () => {
  test('AC-34: a row for each line, and one for a query without any', () => {
    expect(csv(MAY, shares, empty).split('\r\n')).toEqual([
      `\uFEFF${HEADER}`,
      'Orders in May,PostgreSQL,1,"SELECT id, total",,,,,1',
      'Orders in May,PostgreSQL,2,FROM orders,,,,,1',
      "Orders in May,PostgreSQL,3,WHERE ordered_on BETWEEN '2027-05-01' AND '2027-05-31',,ordered_on has no time,A date range can miss most of its last day,,1",
      'Shares,SQL Server,1,"SELECT city,",,,,Look at what was found,2',
      'Shares,SQL Server,2,COUNT(paid_on) / COUNT(*) AS paid,2,,Dividing by zero; Whole numbers lose their decimals,Look at what was found,2',
      'Shares,SQL Server,3,,,,,Look at what was found,2',
      'Shares,SQL Server,4,FROM orders,,,,Look at what was found,2',
      "Shares,SQL Server,5,'-- by city,,,,Look at what was found,2",
      'Shares,SQL Server,6,GROUP BY city,,,,Look at what was found,2',
      'Empty,PostgreSQL,,,,,,Paste a query,3',
      '',
    ]);
  });

  test('AC-38: what goes out comes back, also with the same title', () => {
    const queries = [MAY, shares, odd, empty];
    const { found, unused, unnamed } = fromCsv(sheet, csv(...queries));
    expect(found.map(({ value }) => partsOf(value))).toEqual(
      queries.map(partsOf),
    );
    expect(found[0]).toMatchObject({
      detail: '3 lines.',
      status: 'Nothing left to look at',
    });
    expect(unused).toEqual([]);
    expect(unnamed).toBe(false);
  });

  test('R13: found and missing are skipped, and worked out again', () => {
    const { found, unused } = fromCsv(
      sheet,
      'MISSING,Line,Found,Query\nNothing,SELECT *,Dividing by zero,Mine\n',
    );
    expect(unused).toEqual([]);
    expect(found[0]).toMatchObject({
      title: 'Mine',
      status: 'Look at what was found',
    });
  });

  test('R13: spaces in front of the line itself are left out', () => {
    const { found } = fromCsv(
      sheet,
      'query,line,spaces in front\nMine,"   FROM orders",\nMine,"  WHERE id = 5",4\n',
    );
    expect(found[0].value.lines).toMatchObject([
      { text: 'FROM orders', indent: '' },
      { text: 'WHERE id = 5', indent: '4' },
    ]);
  });

  test.each([
    ['', 'postgresql'],
    ['postgresql', 'postgresql'],
    ['SQL server', 'sqlserver'],
    ['MYSQL', 'mysql'],
  ])('R13: the database %j is read as "%s"', (typed, database) => {
    const { found } = fromCsv(
      sheet,
      `query,database,line\nMine,${typed},SELECT 1\n`,
    );
    expect(found[0].value.database).toBe(database);
  });

  test('R13: another database is a problem, with what it can be', () => {
    expect(
      fromCsv(sheet, 'query,database,line\nMine,Oracle,SELECT 1\n').found,
    ).toEqual([
      {
        title: 'Mine',
        problem:
          '"Oracle" is not known for "Database". It can be "PostgreSQL", "SQL Server" or "MySQL".',
      },
    ]);
  });

  test('R13: a query has one database', () => {
    expect(
      fromCsv(
        sheet,
        'query,database,line\nMine,MySQL,SELECT 1\nMine,PostgreSQL,FROM a\n',
      ).found,
    ).toEqual([
      {
        title: 'Mine',
        problem:
          'Rows 2 and 3 have the same title, but "database" is different.',
      },
    ]);
  });

  test.each([
    ['line', 'Line', 5000],
    ["why that's fine", "Why that's fine", 200],
  ])('R13: "%s" has a limit, and is never cut', (column, name, limit) => {
    const read = (length) =>
      fromCsv(sheet, `query,${column}\nMine,${'x'.repeat(length)}\n`).found[0];
    expect(read(limit).problem).toBeUndefined();
    expect(read(limit + 1)).toEqual({
      title: 'Mine',
      problem: `Row 2: "${name}" is ${limit + 1} characters. The limit is ${limit}.`,
    });
  });

  test('R13: 500 lines fit, and 501 do not', () => {
    const read = (count) =>
      fromCsv(sheet, `query,line\n${'Mine,SELECT 1\n'.repeat(count)}`).found[0];
    expect(read(500).value.lines).toHaveLength(500);
    expect(read(501)).toEqual({
      title: 'Mine',
      problem: 'There are 501 lines. The limit is 500.',
    });
  });
});

describe('Markdown', () => {
  test('AC-33, AC-39: is the layout of the spec, and comes back', () => {
    const text = `## Orders in May

- **Database:** PostgreSQL

| Line | Spaces in front | Why that's fine | Found |
| --- | --- | --- | --- |
| SELECT id, total |  |  |  |
| FROM orders |  |  |  |
| WHERE ordered\\_on BETWEEN '2027-05-01' AND '2027-05-31' |  | ordered\\_on has no time | A date range can miss most of its last day |
`;
    expect(toMarkdown(sheet, MAY)).toBe(text);
    // As the spec writes it, without a mark in front of the "_".
    for (const one of [text, text.replaceAll('\\', '')]) {
      const { found } = fromText(sheet, one);
      expect(found).toHaveLength(1);
      expect(found[0].status).toBe('Nothing left to look at');
      expect(partsOf(found[0].value)).toEqual(partsOf(MAY));
    }
  });

  test('R13: an agent can leave out "Spaces in front" and "Found"', () => {
    const { found } = fromText(
      sheet,
      "## Mine\n\n| Line | Why that's fine |\n| --- | --- |\n| SELECT * | Only a look |\n| FROM orders |  |\n",
    );
    expect(partsOf(found[0].value)).toEqual(
      partsOf(
        queryOf('SELECT *\nFROM orders', {
          title: 'Mine',
          whys: { 1: 'Only a look' },
        }),
      ),
    );
  });

  test('an empty query says "No lines yet.", and comes back', () => {
    const text = toMarkdown(sheet, empty);
    expect(text).toBe(
      '## Empty\n\n- **Database:** PostgreSQL\n\nNo lines yet.\n',
    );
    expect(fromText(sheet, text).found[0]).toMatchObject({
      title: 'Empty',
      status: 'Paste a query',
    });
  });

  test.each([
    ['odd text', odd],
    ['an unfinished query', shares],
  ])('AC-39: %s comes back as it was', (_, query) => {
    const { found } = fromText(sheet, toMarkdown(sheet, query));
    expect(partsOf(found[0].value)).toEqual(partsOf(query));
  });
});
