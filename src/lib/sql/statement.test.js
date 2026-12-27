import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { readQuery } from './read.js';
import { readStatement, unitOf } from './statement.js';

const read = (text, database = 'postgresql') => {
  const [pieces] = readQuery(text, database).statements;
  return readStatement(pieces, text, database);
};

// A value in short: (sign left right).
function short(one) {
  if (one === null || one === undefined) return '-';
  if (typeof one !== 'object') return String(one);
  const no = one.isNot ? 'not ' : '';
  const all = (list) => list.map(short).join(' ');
  switch (one.kind) {
    case 'column':
      return one.names.join('.');
    case 'text':
      return `'${one.text}'`;
    case 'number':
      return one.text;
    case 'star':
      return one.table ? `${one.table}.*` : '*';
    case 'null':
      return 'null';
    case 'truth':
      return String(one.isTrue);
    case 'now':
      return `<${one.what}>`;
    case 'span':
      return `[${short(one.number)} ${one.unit}]`;
    case 'word':
      return one.text;
    case 'minus':
      return `(- ${short(one.value)})`;
    case 'sum':
      return `(${one.sign} ${short(one.left)} ${short(one.right)})`;
    case 'compare':
      return `(${one.sign}${one.some && ` ${one.some}`} ${short(one.left)} ${short(one.right)})`;
    case 'differs':
      return `(${no}differs ${short(one.left)} ${short(one.right)})`;
    case 'and':
    case 'or':
    case 'row':
      return `(${one.kind} ${all(one.all)})`;
    case 'not':
      return `(not ${short(one.value)})`;
    case 'empty':
      return `(${no}empty ${short(one.value)})`;
    case 'is':
      return `(${no}is ${one.truth} ${short(one.value)})`;
    case 'between':
      return `(${no}between ${all([one.value, one.low, one.high])})`;
    case 'like':
      return `(${no}${one.isAnyCase ? 'ilike' : 'like'} ${all([one.value, one.pattern])}${one.escape && ` ${one.escape}`})`;
    case 'in':
      return `(${no}in ${short(one.value)} ${one.query ? 'query' : all(one.list)})`;
    case 'exists':
      return `(${no}exists)`;
    case 'query-value':
      return 'query';
    case 'cast':
      return `(as ${one.type} ${short(one.value)})`;
    case 'case':
      return `(case ${short(one.of)} ${one.whens.map(({ when, then }) => `[${short(when)} ${short(then)}]`).join(' ')} ${short(one.other)})`;
    case 'call': {
      const order = one.order
        ? ` by ${all(one.order.map(({ value }) => value))}`
        : '';
      const apart = one.separator ? ` ${short(one.separator)}` : '';
      const filter = one.filter ? ` only ${short(one.filter)}` : '';
      return `${one.name}(${one.isDistinct ? 'distinct ' : ''}${all(one.args)}${apart}${order}${filter})`;
    }
    case 'window': {
      const { name = '', by = [], order = [], frame = '' } = one.window;
      return `${short(one.call)}{${name}|${all(by)}|${order.map(({ value, isDown }) => short(value) + (isDown ? ' down' : '')).join(' ')}|${frame}}`;
    }
    default:
      return one.kind;
  }
}
const valueOf = (text, database) => {
  const { body } = read(`SELECT ${text}`, database);
  return body.items.length === 1 ? short(body.items[0].value) : 'several';
};

describe('values', () => {
  it.each([
    ['a', 'a'],
    ['sales.orders.id', 'sales.orders.id'],
    ['"Order Date"', 'Order Date'],
    ['o.order', 'o.order'],
    ["'it''s'", "'it's'"],
    ['a COLLATE "C" || b', '(|| collate b)'],
    ['1.5', '1.5'],
    ['+3', '3'],
    ['-3', '(- 3)'],
    ['- -a', '(- (- a))'],
    ['NULL', 'null'],
    ['true', 'true'],
    ['FALSE', 'false'],
    ['CURRENT_DATE', '<today>'],
    ['CURRENT_TIMESTAMP()', '<now>'],
    ['LOCALTIMESTAMP', '<now>'],
    ['CURRENT_TIME', '<time>'],
    ["DATE '2027-01-31'", "'2027-01-31'"],
    ["TIMESTAMP '2027-01-31 10:00'", "'2027-01-31 10:00'"],
    ['date', 'date'],
    ['a + b * c', '(+ a (* b c))'],
    ['(a + b) * c', '(* (+ a b) c)'],
    ['a - b - c', '(- (- a b) c)'],
    ['a / b % c', '(% (/ a b) c)'],
    ["a || ' ' || b", "(|| (|| a ' ') b)"],
    ['(1, 2)', '(row 1 2)'],
    ['(SELECT 1)', 'query'],
    ['a::int', '(as int a)'],
    ['a::numeric(10, 2)::text', '(as text (as numeric(10, 2) a))'],
    ['a::double  precision', '(as double precision a)'],
    ['a::timestamp with time zone', '(as timestamp with time zone a)'],
    ['-a::int', '(- (as int a))'],
    ['CAST(a + 1 AS varchar(20))', '(as varchar(20) (+ a 1))'],
    ['TRY_CAST(a AS int)', '(as int a)'],
    ['EXTRACT(year FROM d)', 'EXTRACT(YEAR d)'],
    ["INTERVAL '30 days'", '[30 day]'],
    ["INTERVAL '1' month", '[1 month]'],
    ['INTERVAL 7 DAY', '[7 day]'],
    ['INTERVAL n DAY', '[n day]'],
    ['CASE WHEN a = 1 THEN 2 END', '(case - [(= a 1) 2] -)'],
    [
      "CASE a WHEN 1 THEN 'x' WHEN 2 THEN 'y' ELSE 'z' END",
      "(case a [1 'x'] [2 'y'] 'z')",
    ],
  ])('reads %s', (text, expected) => {
    expect(valueOf(text)).toBe(expected);
  });

  it.each([
    ['COUNT(*)', 'COUNT(*)'],
    ['now()', 'NOW()'],
    ['count(DISTINCT a)', 'COUNT(distinct a)'],
    ['dbo.f(a, 1)', 'DBO.F(a 1)'],
    ['LEFT(a, 3)', 'LEFT(a 3)'],
    ["STRING_AGG(a, ', ' ORDER BY b)", "STRING_AGG(a ', ' by b)"],
    ["GROUP_CONCAT(a SEPARATOR ';')", "GROUP_CONCAT(a ';')"],
    [
      "STRING_AGG(a, ',') WITHIN GROUP (ORDER BY b, c)",
      "STRING_AGG(a ',' by b c)",
    ],
    ['SUM(a) FILTER (WHERE b > 1)', 'SUM(a only (> b 1))'],
    ['RANK() OVER (ORDER BY a DESC)', 'RANK(){||a down|}'],
    [
      'SUM(a) OVER (PARTITION BY b, c ORDER BY d ASC ROWS  BETWEEN 2 PRECEDING AND CURRENT ROW)',
      'SUM(a){|b c|d|ROWS BETWEEN 2 PRECEDING AND CURRENT ROW}',
    ],
    ['SUM(a) OVER ()', 'SUM(a){|||}'],
    ['SUM(a) OVER w', 'SUM(a){w|||}'],
    ['SUM(a) OVER (w ORDER BY b)', 'SUM(a){w||b|}'],
  ])('reads the function %s', (text, expected) => {
    expect(valueOf(text)).toBe(expected);
  });

  it('keeps how a function was written', () => {
    const { value } = read('SELECT score_V2(a)').body.items[0];
    expect(value).toMatchObject({ name: 'SCORE_V2', called: 'score_V2' });
  });

  it('knows which sums had parentheses', () => {
    const { value } = read('SELECT (a + b) * c').body.items[0];
    expect(value.left.isGrouped).toBe(true);
    expect(value.right.isGrouped).toBeUndefined();
  });

  it('reads || only where it puts texts together', () => {
    expect(valueOf('a || b', 'sqlserver')).toBe('(|| a b)');
    expect(valueOf('a || b', 'mysql')).toBe('unread');
  });

  it('reads CONVERT only in SQL Server', () => {
    expect(valueOf('CONVERT(varchar(10), d, 120)', 'sqlserver')).toBe(
      '(as varchar(10) d)',
    );
    expect(valueOf('CONVERT(date, d)', 'sqlserver')).toBe('(as date d)');
    expect(valueOf('CONVERT(varchar(10) d)', 'sqlserver')).toBe('unread');
  });

  it.each([
    'a b c',
    '*a',
    'a +',
    'a NOT 1',
    'a IS 5',
    "a REGEXP 'x'",
    'EXISTS (1)',
    'EXTRACT(year d)',
    'CASE a END',
    'CASE WHEN a THEN 1 ELSE 2 3 END',
    "INTERVAL 'soon' DAY",
    'INTERVAL 3 moons',
    'f(a b)',
    'CAST(a int)',
    'SUM(a) OVER (nonsense here)',
    'a @> b',
    'a -> b',
  ])("doesn't guess at %s", (text) => {
    expect(valueOf(text)).toBe('unread');
  });
});

describe('conditions', () => {
  const where = (text) =>
    short(read(`SELECT 1 FROM t WHERE ${text}`).body.where.part);

  it.each([
    ['a = 1 OR b = 2 AND c = 3', '(or (= a 1) (and (= b 2) (= c 3)))'],
    ['(a = 1 OR b = 2) AND c = 3', '(and (or (= a 1) (= b 2)) (= c 3))'],
    ['a AND b AND c', '(and a b c)'],
    ['NOT a = 1 AND b', '(and (not (= a 1)) b)'],
    ['NOT NOT a', '(not (not a))'],
    ['a <> 1', '(<> a 1)'],
    ['a != 1', '(!= a 1)'],
    ['a >= b + 1', '(>= a (+ b 1))'],
    ['a = ANY (SELECT 1)', '(= ANY a query)'],
    ['a > ALL (b)', '(> ALL a b)'],
    ['a IS NULL', '(empty a)'],
    ['a IS NOT NULL', '(not empty a)'],
    ['a IS UNKNOWN', '(empty a)'],
    ['a IS NOT TRUE', '(not is true a)'],
    ['a IS FALSE', '(is false a)'],
    ['a IS DISTINCT FROM 1', '(differs a 1)'],
    ['a IS NOT DISTINCT FROM 1', '(not differs a 1)'],
    ['a IN (1, 2)', '(in a 1 2)'],
    ['a NOT IN (SELECT b FROM u)', '(not in a query)'],
    ['a BETWEEN 1 AND 2 AND b', '(and (between a 1 2) b)'],
    ['a NOT BETWEEN 1 AND 2', '(not between a 1 2)'],
    ["a LIKE 'x%'", "(like a 'x%')"],
    ["a NOT ILIKE '%x'", "(not ilike a '%x')"],
    ["a LIKE 'x!%' ESCAPE '!'", "(like a 'x!%' !)"],
    ['EXISTS (SELECT 1)', '(exists)'],
    ['NOT EXISTS (SELECT 1)', '(not exists)'],
  ])('reads %s', (text, expected) => {
    const found = where(text).replace(
      '(= ANY a query-value)',
      '(= ANY a query)',
    );
    expect(found).toBe(expected);
  });
});

describe('a query', () => {
  const from = (text) =>
    read(`SELECT 1 FROM ${text}`).body.from.map(
      ({ join, table, on, using }) => [
        join,
        table.kind === 'table' ? table.name : table.kind,
        table.alias,
        on ? short(on) : using,
      ],
    );

  it('reads what is shown, with its names', () => {
    const { items } = read(
      'SELECT a, b AS "Total Sum", c total, t.*, * FROM t',
    ).body;
    expect(items.map(({ value, name }) => [short(value), name])).toEqual([
      ['a', ''],
      ['b', 'Total Sum'],
      ['c', 'total'],
      ['t.*', ''],
      ['*', ''],
    ]);
  });

  it('reads the ways to give a name that only SQL Server and MySQL have', () => {
    const names = (text, database) =>
      read(text, database).body.items.map(({ name }) => name);
    expect(names('SELECT total = SUM(a), b AS [My b]', 'sqlserver')).toEqual([
      'total',
      'My b',
    ]);
    expect(names("SELECT a AS 'x', b 'y'", 'mysql')).toEqual(['x', 'y']);
  });

  it('reads tables and joins', () => {
    expect(from('orders')).toEqual([[null, 'orders', '', undefined]]);
    expect(from('dbo.orders AS o, items i')).toEqual([
      [null, 'orders', 'o', undefined],
      ['comma', 'items', 'i', null],
    ]);
    expect(
      from(`a JOIN b ON a.x = b.x INNER JOIN c USING (y, z)
        LEFT OUTER JOIN d ON true RIGHT JOIN e ON true
        FULL JOIN f ON true CROSS JOIN g`),
    ).toEqual([
      [null, 'a', '', undefined],
      ['inner', 'b', '', '(= a.x b.x)'],
      ['inner', 'c', '', ['y', 'z']],
      ['left', 'd', '', 'true'],
      ['right', 'e', '', 'true'],
      ['full', 'f', '', 'true'],
      ['cross', 'g', '', null],
    ]);
    expect(from('(SELECT 1) AS t (x), LATERAL (SELECT 2) u, f(1) v')).toEqual([
      [null, 'made', 't', undefined],
      ['unread', 'unread', undefined, undefined],
      ['comma', 'called', 'v', null],
    ]);
    const hint = read('SELECT 1 FROM t WITH (NOLOCK) WHERE a = 1', 'sqlserver');
    expect(hint.body.from).toHaveLength(1);
    expect(hint.body.where).not.toBeNull();
  });

  it('leaves out only the join that it cannot read', () => {
    const text =
      'SELECT 1 FROM a JOIN b ON b.x = a.x CROSS APPLY f(a.x) y NATURAL JOIN c JOIN d ON true';
    const { from: all } = read(text, 'sqlserver').body;
    expect(all.map(({ join }) => join)).toEqual([
      null,
      'inner',
      'unread',
      'unread',
      'inner',
    ]);
    const typed = ({ table }) => text.slice(table.at, table.end);
    expect(all.slice(2, 4).map(typed)).toEqual([
      'CROSS APPLY f(a.x) y',
      'NATURAL JOIN c',
    ]);
  });

  it('reads groups, conditions on groups and named windows', () => {
    const { body } = read(
      'SELECT a FROM t GROUP BY a, b HAVING COUNT(*) > 1 WINDOW w AS (PARTITION BY a)',
    );
    expect(body.group.part.all.map(short)).toEqual(['a', 'b']);
    expect(short(body.having.part)).toBe('(> COUNT(*) 1)');
    expect(body.windows.all[0]).toMatchObject({ name: 'w' });
    expect(short(body.windows.all[0].window.by[0])).toBe('a');
  });

  it('reads DISTINCT, and DISTINCT ON', () => {
    expect(read('SELECT DISTINCT a').body.isDistinct).toBe(true);
    expect(read('SELECT ALL a').body.isDistinct).toBe(false);
    const { body } = read('SELECT DISTINCT ON (a, b) c');
    expect(body.isDistinct).toBe(false);
    expect(body.distinctOn.map(short)).toEqual(['a', 'b']);
  });

  it('reads the order', () => {
    const { order } = read(
      'SELECT a FROM t ORDER BY a, b DESC NULLS LAST, 3 ASC',
    );
    expect(
      order.part.all.map(({ value, isDown, nulls }) => [
        short(value),
        isDown,
        nulls,
      ]),
    ).toEqual([
      ['a', false, ''],
      ['b', true, 'LAST'],
      ['3', false, ''],
    ]);
  });

  it.each([
    ['SELECT a FROM t LIMIT 10', '10', undefined],
    ['SELECT a FROM t LIMIT 10 OFFSET 20', '10', '20'],
    ['SELECT a FROM t LIMIT 20, 10', '10', '20'],
    ['SELECT a FROM t OFFSET 5 ROWS FETCH NEXT 10 ROWS ONLY', '10', '5'],
    ['SELECT a FROM t FETCH FIRST ROW ONLY', '1', undefined],
    ['SELECT TOP 10 a FROM t', '10', undefined],
    ['SELECT TOP (10) a FROM t', '10', undefined],
    ['SELECT a FROM t LIMIT ALL OFFSET 2', undefined, '2'],
  ])('reads where it is cut off: %s', (text, limit, offset) => {
    const query = read(text);
    expect(query.rest).toEqual([]);
    expect(query.limit?.value.text).toBe(limit);
    expect(query.offset?.value.text).toBe(offset);
  });

  it('reads a cut with ties, and in percent', () => {
    expect(
      read('SELECT TOP 5 PERCENT WITH TIES a FROM t', 'sqlserver').limit,
    ).toMatchObject({ isPercent: true, isTies: true });
    expect(
      read('SELECT a FROM t FETCH FIRST 5 ROWS WITH TIES').limit,
    ).toMatchObject({ isPercent: false, isTies: true });
    // A column can be called "top".
    expect(read('SELECT top FROM t').limit).toBeNull();
  });

  it('reads sets, with INTERSECT before the others', () => {
    const { body } = read(
      'SELECT 1 UNION ALL SELECT 2 INTERSECT SELECT 3 EXCEPT (SELECT 4)',
    );
    expect(body).toMatchObject({
      kind: 'set',
      word: 'EXCEPT',
      isAll: false,
      left: { word: 'UNION', isAll: true, right: { word: 'INTERSECT' } },
      right: { kind: 'query', isGrouped: true },
    });
  });

  it('reads queries that are made first', () => {
    const query = read(
      'WITH RECURSIVE a (x, y) AS (SELECT 1, 2), b AS MATERIALIZED (SELECT 3), c AS NOT MATERIALIZED (SELECT 4) SELECT 5',
    );
    expect(query.isLoop).toBe(true);
    expect(query.withs.map(({ name, columns }) => [name, columns])).toEqual([
      ['a', ['x', 'y']],
      ['b', []],
      ['c', []],
    ]);
    expect(read('WITH a AS (DELETE FROM t) SELECT 5').withs[0].query.kind).toBe(
      'unread',
    );
  });

  it('gives each part its place and line', () => {
    const text = 'SELECT a,\n  b -- the second\nFROM t\nWHERE a = 1\nLIMIT 3';
    const { body, limit, at, end } = read(text);
    const typed = (part) => [text.slice(part.at, part.end), part.line];
    expect(typed(body.items[1])).toEqual(['b', 2]);
    expect(typed(body.itemsSpot)).toEqual(['SELECT a,\n  b', 1]);
    expect(typed(body.where)).toEqual(['WHERE a = 1', 4]);
    expect(typed(limit)).toEqual(['LIMIT 3', 5]);
    expect([at, end]).toEqual([0, text.length]);
  });

  it.each([
    ['SELECT a, b c d, e FROM t', ({ body }) => body.items[1].value, 'b c d'],
    [
      'SELECT a FROM t WHERE a @> b GROUP BY a',
      ({ body }) => body.where,
      'WHERE a @> b',
    ],
    [
      'SELECT a FROM t GROUP BY GROUPING SETS (a) HAVING 1 = 1',
      ({ body }) => body.group,
      'GROUP BY GROUPING SETS (a)',
    ],
    ['SELECT a FROM t GROUP a', ({ body }) => body.group, 'GROUP a'],
    ['SELECT a FROM t HAVING', ({ body }) => body.having, 'HAVING'],
    ['SELECT a FROM t ORDER a LIMIT 1', ({ order }) => order, 'ORDER a'],
    ['SELECT a FROM t FOR UPDATE', ({ rest }) => rest[0], 'FOR UPDATE'],
    [
      'SELECT a FROM t WINDOW w (a) ORDER BY a',
      ({ body }) => body.windows,
      'WINDOW w (a)',
    ],
  ])('marks only what it cannot read in %s', (text, find, typed) => {
    const query = read(text);
    const part = find(query);
    expect((part.part ?? part).kind).toBe('unread');
    expect(text.slice(part.at, part.end)).toBe(typed);
    expect(query.body.from[0].table.name).toBe('t');
  });

  it('marks a hole in what is shown', () => {
    const kinds = (text) =>
      read(text).body.items.map(({ value }) => value.kind);
    expect(kinds('SELECT a, FROM t')).toEqual(['column', 'unread']);
    expect(kinds('SELECT FROM t')).toEqual(['unread']);
  });
});

describe('changes', () => {
  it('reads UPDATE', () => {
    const one = read(
      'UPDATE orders o SET price = o.price * 2, x @ y, note = NULL FROM c WHERE o.id = c.id RETURNING *',
    );
    expect(one).toMatchObject({ kind: 'update', table: { name: 'orders' } });
    expect(one.sets.map(({ name, kind }) => name ?? kind)).toEqual([
      'price',
      'unread',
      'note',
    ]);
    expect(one.from[0].table.name).toBe('c');
    expect(short(one.where.part)).toBe('(= o.id c.id)');
    expect(one.rest).toHaveLength(1);
  });

  it('reads DELETE, with and without a condition', () => {
    expect(read('DELETE FROM t')).toMatchObject({
      kind: 'delete',
      where: null,
    });
    expect(short(read('DELETE FROM t WHERE a = 1').where.part)).toBe('(= a 1)');
    expect(read('DELETE FROM t WHERE a @> 1').where.part.kind).toBe('unread');
    expect(read('DELETE FROM t USING u WHERE t.a = u.a').from).toHaveLength(1);
    expect(
      read('DELETE o FROM orders o WHERE o.id = 1', 'sqlserver'),
    ).toMatchObject({ target: 'o', table: { name: 'orders', alias: 'o' } });
  });

  it('reads INSERT', () => {
    const one = read("INSERT INTO sales.t (a, b) VALUES (1, 'x'), (2, NULL)");
    expect(one).toMatchObject({ table: { name: 't' }, columns: ['a', 'b'] });
    expect(one.rows).toHaveLength(2);
    expect(read('INSERT INTO t DEFAULT VALUES').rows).toEqual([]);
    expect(read('INSERT INTO t (SELECT a FROM u)').query.kind).toBe('query');
    const chosen = read(
      'INSERT INTO t (a) SELECT a FROM u WHERE a > 1 ON CONFLICT DO NOTHING',
    );
    expect(short(chosen.query.body.where.part)).toBe('(> a 1)');
    expect(chosen.rest).toHaveLength(1);
    const returned = read('INSERT INTO t SELECT a FROM u RETURNING a');
    expect(returned.query.body.from).toHaveLength(1);
    expect(returned.rest).toHaveLength(1);
  });

  it('reads a change behind WITH', () => {
    const one = read('WITH a AS (SELECT 1) DELETE FROM t WHERE b = 1');
    expect(one).toMatchObject({ kind: 'delete', withs: [{ name: 'a' }] });
  });
});

describe('what is no query', () => {
  it.each([
    'CREATE TABLE t (a int)',
    'DROP TABLE t',
    'INSERT INTO t',
    'UPDATE t',
    'WITH a SELECT 1',
    'SELECT a FROM t LIMIT',
    'MERGE INTO t USING u ON a = b WHEN MATCHED THEN DELETE',
  ])('says so for %s', (text) => {
    expect(read(text)).toMatchObject({ kind: 'unread', at: 0, line: 1 });
  });
});

describe('unitOf', () => {
  it('knows the short names', () => {
    expect(['dd', 'Months', 'yyyy', 'moon'].map(unitOf)).toEqual([
      'day',
      'month',
      'year',
      undefined,
    ]);
  });
});

it('never fails on a query with words left out or doubled', () => {
  const words =
    "WITH a AS ( SELECT DISTINCT x , COUNT ( * ) OVER ( PARTITION BY y ) FROM t LEFT JOIN u ON t.a = u.a WHERE NOT b IN ( 1 , 2 ) AND c BETWEEN 1 AND 2 ) SELECT CASE WHEN a LIKE 'x' THEN 1 END FROM a UNION SELECT 1 ORDER BY 1 LIMIT 3".split(
      ' ',
    );
  fc.assert(
    fc.property(
      fc.array(fc.nat(words.length - 1), { minLength: 1, maxLength: 40 }),
      fc.boolean(),
      fc.constantFrom('postgresql', 'sqlserver', 'mysql'),
      (places, isLeftOut, database) => {
        const text = (
          isLeftOut
            ? words.filter((_, index) => !places.includes(index))
            : places.map((place) => words[place])
        ).join(' ');
        for (const pieces of readQuery(text, database).statements) {
          const { at, end } = readStatement(pieces, text, database);
          expect(at).toBeLessThanOrEqual(end);
        }
      },
    ),
    { numRuns: 1000 },
  );
});
