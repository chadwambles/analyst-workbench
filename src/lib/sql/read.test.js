import { describe, expect, test } from 'vitest';
import { readQuery } from './read.js';

const PG = 'postgresql';
const MS = 'sqlserver';
const MY = 'mysql';

// The pieces in short: a text as 'it', a name as "it", a group as (it), a case as {it}.
const short = (pieces) =>
  pieces
    .map(({ kind, text, inside }) => {
      if (kind === 'text') return `'${text}'`;
      if (kind === 'name') return `"${text}"`;
      if (kind === 'group') return `(${short(inside)})`;
      if (kind === 'case') return `{${short(inside)}}`;
      return text;
    })
    .join(' ');
const statementsOf = (text, database = PG, more) =>
  readQuery(text, database, more).statements.map(short);

describe('texts, names and comments', () => {
  test.each([
    ['words in capitals', PG, 'select Total', 'SELECT TOTAL'],
    ['numbers', PG, 'a 1.5 .5 2e-3 7.', 'A 1.5 .5 2e-3 7.'],
    [
      'signs of more than one letter',
      PG,
      'a<>b::c||d->>e',
      'A <> B :: C || D ->> E',
    ],
    ['two quotes in a text', PG, "'it''s' x", "'it''s' X"],
    ['a backslash is only a letter', PG, "'a\\' x", "'a\\' X"],
    ['but not behind an E', PG, "E'it\\'s' x", "'it's' X"],
    ['a small e too', PG, "e'it\\'s' x", "'it's' X"],
    ['an N in SQL Server', MS, "N'it' x", "'it' X"],
    ['a backslash behind an E in SQL Server', MS, "E'a\\' x", "'a\\' X"],
    ['a backslash in MySQL', MY, "'it\\'s' x", "'it's' X"],
    ['a double one', MY, "'a\\\\' x", "'a\\' X"],
    ['double quotes in PostgreSQL', PG, '"my name" x', '"my name" X'],
    ['double quotes in MySQL', MY, '"my text" x', "'my text' X"],
    ['a name keeps its backslash', PG, '"a\\\\b" x', '"a\\\\b" X'],
    ['a name between backticks', MY, '`my name` x', '"my name" X'],
    ['a name in square brackets', MS, '[my name] x', '"my name" X'],
    ['square brackets elsewhere', PG, 'a[1]', 'A [ 1 ]'],
    ['dollar quotes', PG, "$$it's$$ x", "'it's' X"],
    ['dollar quotes with a name', PG, '$a$one $$ two$a$ x', "'one $$ two' X"],
    ['a dollar alone', PG, '$1 x', '$ 1 X'],
    ['dollars in MySQL', MY, '$$ x', '$ $ X'],
    ['a comment', PG, 'a -- it (\nb', 'A B'],
    ['a comment at the end', PG, 'a -- it (', 'A'],
    ['two minus signs in MySQL', MY, '5--3', '5 - - 3'],
    ['a comment in MySQL', MY, 'a -- it (\nb', 'A B'],
    ['an empty one at the end', MY, 'a --', 'A'],
    ['a number sign in MySQL', MY, 'a # it (\nb', 'A B'],
    ['a number sign in SQL Server', MS, '#a b', '#A B'],
    ['a comment between signs', PG, 'a/* it ( */b', 'A B'],
    ['a short one', PG, 'a/**/b', 'A B'],
    ['one inside another', PG, 'a /* b /* c */ d */ e', 'A E'],
    ['which MySQL does not have', MY, 'a /* b /* c */ d', 'A D'],
    ['a slash alone', PG, 'a / b * c', 'A / B * C'],
  ])('%s', (_, database, text, expected) => {
    expect(statementsOf(text, database)).toEqual([expected]);
  });

  test('what MySQL runs in a comment is a part, when that is asked for', () => {
    const text = 'a /*! b */ c /* d */';
    const keepsRun = { keepsRun: true };
    expect(statementsOf(text, MY)).toEqual(['A C']);
    expect(statementsOf(text, MY, keepsRun)).toEqual(['A /*! b */ C']);
    expect(statementsOf(text, PG, keepsRun)).toEqual(['A C']);
    const [[, part]] = readQuery(text, MY, keepsRun).statements;
    expect(part).toMatchObject({ kind: 'sign', at: 2, end: 10 });
  });

  test('each part knows its line and its place', () => {
    const text = "a\n\n 'b\nc' (d\n)\ncase e end";
    const [[a, b, group, one]] = readQuery(text, PG).statements;
    expect(a).toEqual({ kind: 'word', text: 'A', line: 1, at: 0, end: 1 });
    expect(b).toEqual({ kind: 'text', text: 'b\nc', line: 3, at: 4, end: 9 });
    expect(group).toMatchObject({ kind: 'group', line: 4, at: 10, end: 14 });
    expect(group.inside[0]).toMatchObject({ text: 'D', line: 4, at: 11 });
    expect(one).toMatchObject({ kind: 'case', line: 6, at: 15, end: 25 });
    expect(text.slice(one.at, one.end)).toBe('case e end');
  });
});

describe('what never closes', () => {
  test.each([
    ['a text', PG, "a\n'b", 'quote', 2],
    ['a text behind an E', PG, "a\nE'b\\'", 'quote', 2],
    ['a text with a backslash in MySQL', MY, "a\n'b\\'", 'quote', 2],
    ['a name', PG, 'a\n"b', 'quote', 2],
    ['dollar quotes', PG, 'a\n$$b$', 'quote', 2],
    ['a comment', PG, 'a (\n/* b', 'comment', 2],
    ['one inside another', PG, 'a\n/* b /* c */', 'comment', 2],
  ])('%s', (_, database, text, what, line) => {
    expect(readQuery(text, database).open).toEqual([{ what, line }]);
  });

  test('brackets, also in front of a semicolon', () => {
    const { open, closed, statements } = readQuery('a (b;\nc (d (e)', PG);
    expect(open).toEqual([
      { what: 'parenthesis', line: 1 },
      { what: 'parenthesis', line: 2 },
    ]);
    expect(closed).toEqual([]);
    expect(statements.map(short)).toEqual(['A (B)', 'C (D (E))']);
  });

  test('a CASE alone is not a bracket', () => {
    expect(readQuery('case a; case b', PG).open).toEqual([]);
  });

  test('a bracket that was never opened', () => {
    const { open, closed } = readQuery('a)\n(b))', PG);
    expect(open).toEqual([]);
    expect(closed).toEqual([1, 2]);
  });

  test('a bracket closes the CASE in it', () => {
    expect(statementsOf('(case a) b')).toEqual(['({A}) B']);
    expect(statementsOf('case a end b end')).toEqual(['{A} B END']);
    expect(statementsOf('a end')).toEqual(['A END']);
  });

  test('hundreds of brackets in each other are cut off, and still close', () => {
    const deep = (many) => `${'('.repeat(many)}a${')'.repeat(many)} b; (c)`;
    const { open, closed, statements } = readQuery(deep(1000), PG);
    expect(open).toEqual([]);
    expect(closed).toEqual([]);
    expect(statements).toHaveLength(2);
    expect(statements[0].map(({ text }) => text)).toEqual([undefined, 'B']);
    const levels = (list) => (list?.[0] ? 1 + levels(list[0].inside) : 0);
    expect(levels(statements[0])).toBe(201);
    expect(levels(readQuery(deep(150), PG).statements[0])).toBe(151);
    // The next statement starts from nothing.
    const after = readQuery(`${'('.repeat(300)}; (c) d`, PG).statements[1];
    expect(short(after)).toBe('(C) D');
  });
});

describe('where a statement ends', () => {
  test.each([
    ['a semicolon', 'select a; ; select b;', ['SELECT A', 'SELECT B']],
    ['a new line', 'select a\nselect b', ['SELECT A', 'SELECT B']],
    ['the same line goes on', 'select a select b', ['SELECT A SELECT B']],
    ['UNION goes on', 'select a\nunion\nselect b', ['SELECT A UNION SELECT B']],
    ['so does a sign', 'select a,\nselect b', ['SELECT A , SELECT B']],
    ['a name is no verb', 'select a\n"SELECT" b', ['SELECT A "SELECT" B']],
    [
      'INSERT and SELECT',
      'insert into a\nselect b',
      ['INSERT INTO A SELECT B'],
    ],
    [
      'INSERT with values',
      'insert into a\nvalues (1)\nselect b',
      ['INSERT INTO A VALUES (1)', 'SELECT B'],
    ],
    [
      'WITH has its verb last',
      'with a as (select 1)\nselect b\ndelete c',
      ['WITH A AS (SELECT 1) SELECT B', 'DELETE C'],
    ],
    [
      'a setting',
      'set nocount on\nselect a',
      ['SET NOCOUNT ON', 'SELECT a'.toUpperCase()],
    ],
    [
      'a setting on one line',
      'set nocount on select a',
      ['SET NOCOUNT ON', 'SELECT A'],
    ],
    [
      'ON outside a setting',
      'select a from b join c on\nselect d',
      ['SELECT A FROM B JOIN C ON SELECT D'],
    ],
    ['IF on one line', 'use a\nselect b', ['USE A', 'SELECT B']],
    [
      'MERGE',
      'merge a\nwhen matched then\nupdate set b = 1\ndelete c',
      ['MERGE A WHEN MATCHED THEN UPDATE SET B = 1 DELETE C'],
    ],
    [
      'the steps of a procedure',
      'create procedure a as\nselect b\nselect c',
      ['CREATE PROCEDURE A AS', 'SELECT B', 'SELECT C'],
    ],
    [
      'but not those of a view',
      'create view a as\nselect b\nselect c',
      ['CREATE VIEW A AS SELECT B', 'SELECT C'],
    ],
  ])('%s', (_, text, expected) => {
    expect(statementsOf(text, MS)).toEqual(expected);
  });

  test('nothing at all', () => {
    expect(readQuery('', PG)).toEqual({ statements: [], closed: [], open: [] });
    expect(readQuery(' ;\n-- a', PG).statements).toEqual([]);
  });
});
