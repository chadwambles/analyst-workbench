import { PGlite } from '@electric-sql/pglite';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { createItem, newRow } from '../../lib/sheet/work.js';
import { valuesIn } from './kinds.js';
import { sheet } from './logic.js';
import { rowsOf } from './rows.js';
import { sqlOf } from './sql.js';

// The SQL runs on a real PostgreSQL, inside this test. SQL Server and MySQL can't run
// here, so for those only the text is checked.
// The product owner ran the SQL for MySQL by hand, on MySQL 8.0.

// columns: [[name, kind, other parts]].
const dataOf = (columns, fields = {}) => ({
  ...createItem(sheet, 'mine', '2027-06-01T09:00:00.000Z'),
  ...fields,
  columns: columns.map(([name, kind, parts = {}], index) =>
    newRow(sheet, 'columns', `c${index + 1}`, { name, kind, ...parts }),
  ),
});
const times = (text, part) => text.split(part).length - 1;

// A list with one choice, and a lowest that is the highest, have one value.
const same = (value) => ({ low: value, high: value });
const FIXED = [
  ['order', 'list', { list: "O'Brien" }],
  ['first name', 'list', { list: 'C:\\temp' }],
  ['price', 'amount', same('1,000.5')],
  ['day', 'date', same('2027-05-20')],
  ['paid', 'yesno'],
];

test('R13: without rows there is no SQL', () => {
  expect(sqlOf(dataOf([]))).toBe('');
  expect(sqlOf(dataOf([['a', 'yesno']], { rows: '0' }))).toBe('');
});

describe('R13: the script', () => {
  test('starts with two lines about what it is', () => {
    expect(sqlOf(dataOf(FIXED)).split('\n').slice(0, 2)).toEqual([
      '-- Invented data from analystworkbench.app. No real people.',
      '-- Written for PostgreSQL. Try it on a test database first.',
    ]);
  });

  test.each([
    ['1', 1],
    ['500', 1],
    ['501', 2],
    ['1200', 3],
  ])('%s rows are in %i batches', (rows, batches) => {
    const sql = sqlOf(dataOf([['paid', 'yesno']], { rows }));
    expect(times(sql, 'INSERT INTO')).toBe(batches);
  });

  test.each([
    ['', 'test_data'],
    ['  ', 'test_data'],
    ['shop.orders', 'shop.orders'],
    ['order', '"order"'],
    ['order items', '"order items"'],
    ['orders; DROP TABLE orders', '"orders; DROP TABLE orders"'],
  ])('the table %j is %s', (table, name) => {
    const sql = sqlOf(dataOf([['paid', 'yesno']], { table }));
    expect(sql).toContain(`INSERT INTO ${name} (paid)`);
  });

  test('AC-30: only "Create the table first" makes one, and none is deleted', () => {
    const only = sqlOf(dataOf(FIXED));
    const first = sqlOf(dataOf(FIXED, { script: 'table' }));
    expect(only).not.toContain('CREATE TABLE');
    expect(first.indexOf('CREATE TABLE test_data')).toBeGreaterThan(-1);
    expect(first.indexOf('CREATE TABLE')).toBeLessThan(
      first.indexOf('INSERT INTO'),
    );
    expect(first).not.toMatch(/\b(DROP|DELETE|TRUNCATE|REPLACE)\b/i);
  });
});

test.each([
  [
    'postgresql',
    'PostgreSQL',
    [
      '("order", "first name", price, day, paid)',
      "'O''Brien'",
      "'C:\\temp'",
      '1000.50',
      "'2027-05-20'",
    ],
    /\b(true|false)\b/i,
    /N'|`|\[/,
  ],
  [
    'sqlserver',
    'SQL Server',
    [
      '([order], [first name], price, day, paid)',
      "N'O''Brien'",
      "N'C:\\temp'",
      '1000.50',
      "'2027-05-20'",
    ],
    /, [01]\)/,
    /\b(true|false)\b|`|"/i,
  ],
  [
    'mysql',
    'MySQL',
    [
      '(`order`, `first name`, price, day, paid)',
      "'O''Brien'",
      "'C:\\\\temp'",
      '1000.50',
      "'2027-05-20'",
    ],
    /\b(true|false)\b/i,
    /N'|\[|"/,
  ],
])(
  'AC-31: %s has its own names, text and yes or no',
  (database, words, parts, has, hasNot) => {
    for (const script of ['rows', 'table']) {
      const sql = sqlOf(dataOf(FIXED, { database, script }));
      expect(sql).toContain(
        `-- Written for ${words}. Try it on a test database first.`,
      );
      for (const part of parts) expect(sql).toContain(part);
      expect(sql).toMatch(has);
      expect(sql).not.toMatch(hasNot);
    }
  },
);

describe('AC-29, AC-30: on PostgreSQL', () => {
  let db;
  beforeAll(async () => {
    db = new PGlite();
    // Starting it takes seconds, which belong here and not to the first test.
    await db.waitReady;
  }, 60_000);
  afterAll(() => db?.close());

  const days = { low: '1000-01-01', high: '9999-12-31' };
  const COLUMNS = [
    ['n', 'count'],
    ['c_first', 'first', { most: '30' }],
    ['c_last', 'last'],
    ['c_full', 'full', { most: '60' }],
    ['c_email', 'email', { most: '40' }],
    ['c_phone', 'phone'],
    ['c_company', 'company'],
    ['c_street', 'street'],
    ['c_city', 'city', { most: '12' }],
    ['c_zip', 'zip'],
    ['c_country', 'country'],
    ['c_whole', 'whole', { low: '-5', high: '999999' }],
    ['c_big', 'whole', { low: '-999999999999', high: '999999999999' }],
    ['c_amount', 'amount', { low: '-0.5', high: '9999999999.99' }],
    ['c_date', 'date', days],
    ['c_time', 'time', days],
    ['c_yesno', 'yesno'],
    ['c_list', 'list', { list: "O'Brien, a\\b, null, true, -- x;, \u{1F680}" }],
    ['c_text', 'text'],
    ['c_long', 'text', { most: '1000' }],
  ];
  const ROWS = 1200;
  // Those that can't have so many different values stay as they are.
  const withRule = (rule) =>
    dataOf(COLUMNS, { rows: `${ROWS}` }).columns.map((column) => {
      const changed = { ...column, rule };
      return rule !== 'unique' || valuesIn(changed) >= ROWS ? changed : column;
    });

  const namesIn = async (table) => {
    const { rows } = await db.query(
      'SELECT column_name AS name, is_nullable AS nullable FROM information_schema.columns WHERE table_name = $1 ORDER BY ordinal_position',
      [table],
    );
    return rows;
  };
  // Every value as text, in the order of the first column, which counts up.
  async function readBack(table) {
    const names = (await namesIn(table)).map(
      ({ name }) => `"${name.replaceAll('"', '""')}"`,
    );
    const { rows } = await db.query(
      `SELECT ${names.map((name) => `${name}::text`).join(', ')} FROM ${table} ORDER BY ${names[0]}::bigint`,
      [],
      { rowMode: 'array' },
    );
    return rows;
  }
  const expected = (item) =>
    rowsOf(item).rows.map((row) =>
      row.map((value) => (value === '' ? null : value)),
    );

  test.each(['filled', 'empty', 'unique'])(
    'AC-29: the rows go into a table that is there, with the rule %s',
    async (rule) => {
      const table = `there_${rule}`;
      const item = {
        ...dataOf([], { table, rows: `${ROWS}` }),
        columns: withRule(rule),
      };
      const names = COLUMNS.map(([name]) => `${name} text`);
      await db.exec(`CREATE TABLE ${table} (${names.join(', ')})`);
      await db.exec(sqlOf(item));
      expect(await readBack(table)).toEqual(expected(item));
    },
    60_000,
  );

  test.each(['filled', 'empty', 'unique'])(
    'AC-30: it makes the table and takes every row, with the rule %s',
    async (rule) => {
      const table = `made_${rule}`;
      const item = {
        ...dataOf([], { table, rows: `${ROWS}`, script: 'table' }),
        columns: withRule(rule),
      };
      await db.exec(sqlOf(item));
      expect(await readBack(table)).toEqual(expected(item));

      // The first column counts up, so its rule doesn't count.
      const [, ...columns] = await namesIn(table);
      if (rule !== 'unique') {
        const nullable = rule === 'empty' ? 'YES' : 'NO';
        expect(columns.map((one) => one.nullable)).toEqual(
          columns.map(() => nullable),
        );
      }
      const { rows: unique } = await db.query(
        'SELECT a.attname AS name FROM pg_index i JOIN pg_attribute a ON a.attrelid = i.indrelid AND a.attnum = ANY(i.indkey) WHERE i.indrelid = $1::regclass AND i.indisunique',
        [table],
      );
      const wanted = item.columns
        .slice(1)
        .filter((column) => column.rule === 'unique')
        .map(({ name }) => name);
      expect(
        unique
          .map(({ name }) => name)
          .filter((name) => name !== 'n')
          .sort(),
      ).toEqual(wanted.sort());
    },
    60_000,
  );

  test('AC-30: a table that is there already stays as it was', async () => {
    const item = dataOf([['n', 'count']], { table: 'twice', script: 'table' });
    await db.exec(sqlOf(item));
    await expect(db.exec(sqlOf(item))).rejects.toThrow();
    expect(await readBack('twice')).toHaveLength(20);
  }, 60_000);

  test('names with spaces, quotes and words of SQL work', async () => {
    const names = ['n', 'order', 'first name', 'a"b', 'x; DROP TABLE y'];
    const item = dataOf(
      names.map((name, index) => [name, index === 0 ? 'count' : 'city']),
      { table: 'odd_names', script: 'table' },
    );
    await db.exec(sqlOf(item));
    expect((await namesIn('odd_names')).map(({ name }) => name)).toEqual(names);
    expect(await readBack('odd_names')).toEqual(expected(item));
  }, 60_000);

  test('AC-32: with a number, only the first rows are there', async () => {
    const item = dataOf(
      [
        ['n', 'count'],
        ['note', 'text', { rule: 'empty' }],
      ],
      { table: 'first_ten', script: 'table' },
    );
    await db.exec(sqlOf(item, 10));
    expect(await readBack('first_ten')).toEqual(expected(item).slice(0, 10));

    const few = { ...item, table: 'only_seven', rows: '7' };
    await db.exec(sqlOf(few, 10));
    expect(await readBack('only_seven')).toEqual(expected(few));
  }, 60_000);
});

describe('what a database can keep', () => {
  const made = (database, columns) =>
    sqlOf(dataOf(columns, { database, script: 'table' }));
  const unique = (kind, more) => [['a', kind, { rule: 'unique', ...more }]];

  test.each([
    ['sqlserver', 'text', { most: '850' }, true],
    ['sqlserver', 'text', { most: '851' }, false],
    ['mysql', 'text', { most: '768' }, true],
    ['mysql', 'text', { most: '769' }, false],
    ['postgresql', 'text', { most: '1000' }, true],
    ['mysql', 'whole', { low: '1', high: '900' }, true],
  ])('%s, %s %j is UNIQUE: %s', (database, kind, more, is) => {
    expect(made(database, unique(kind, more)).includes(' UNIQUE')).toBe(is);
  });

  test('to MySQL, choices that differ in an accent are the same', () => {
    const list = (words) => unique('list', { list: words });
    const more = { rows: '2', awkward: 'no', script: 'table' };
    const sql = (database, words) =>
      sqlOf(dataOf(list(words), { ...more, database }));
    expect(sql('mysql', 'resume, résumé')).not.toContain(' UNIQUE');
    expect(sql('mysql', 'red, blue')).toContain(' UNIQUE');
    expect(sql('postgresql', 'resume, résumé')).toContain(' UNIQUE');
  });

  test('a row that is too wide for MySQL has its texts somewhere else', () => {
    const wide = (count) =>
      Array.from({ length: count }, (_, index) => [
        `a${index}`,
        'text',
        { most: '1000' },
      ]);
    expect(made('mysql', wide(14))).toContain('VARCHAR(1000)');
    expect(made('mysql', wide(17))).toContain('a0 TEXT NOT NULL');
    expect(made('mysql', wide(17))).not.toContain('VARCHAR');
    expect(made('sqlserver', wide(17))).toContain('NVARCHAR(1000)');
  });
});

describe('R13: every value and type is one that the database takes', () => {
  const NUMBERS = [
    ['id', 'count', { rule: 'empty' }],
    ['age', 'whole', same('7')],
    ['price', 'amount', same('1,000.5')],
    ['day', 'date', same('2027-05-20')],
    ['at', 'time', same('2027-05-20')],
    ['paid', 'yesno'],
  ];

  test.each([
    ['postgresql', 'TIMESTAMP', 'BOOLEAN'],
    ['sqlserver', 'DATETIME2(0)', 'BIT'],
    ['mysql', 'DATETIME', 'BOOLEAN'],
  ])(
    '%s has its own types, and a counter is never empty or twice',
    (database, time, yesNo) => {
      const sql = sqlOf(dataOf(NUMBERS, { database, script: 'table' }));
      // 12 digits and 2 decimals are 14.
      expect(sql).toContain(
        [
          'CREATE TABLE test_data (',
          '  id BIGINT NOT NULL UNIQUE,',
          '  age BIGINT NOT NULL,',
          '  price DECIMAL(14, 2) NOT NULL,',
          '  day DATE NOT NULL,',
          `  at ${time} NOT NULL,`,
          `  paid ${yesNo} NOT NULL`,
          ')',
        ].join('\n'),
      );
    },
  );

  test('a table in MySQL can keep every letter and emoji', () => {
    const end = (database) =>
      sqlOf(dataOf(NUMBERS, { database, script: 'table' }))
        .split('\n')
        .find((line) => line.startsWith(')'));
    expect(end('mysql')).toBe(') CHARACTER SET utf8mb4;');
    expect(end('postgresql')).toBe(');');
    expect(end('sqlserver')).toBe(');');
  });

  test.each([
    ['postgresql', "'O''Brien'", "'C:\\temp'"],
    ['sqlserver', "N'O''Brien'", "N'C:\\temp'"],
    ['mysql', "'O''Brien'", "'C:\\\\temp'"],
  ])(
    'AC-31: on %s only text and dates have quotes',
    (database, name, folder) => {
      const columns = [...FIXED.slice(0, 4), ['age', 'whole', same('7')]];
      const sql = sqlOf(
        dataOf(columns, { database, rows: '1', awkward: 'no' }),
      );
      expect(sql).toContain(
        `VALUES\n  (${name}, ${folder}, 1000.50, '2027-05-20', 7);`,
      );
    },
  );

  test('AC-31: a date and time has no N in front on SQL Server', () => {
    const at = { ...same('2027-05-20'), rule: 'filled' };
    const sql = sqlOf(dataOf([['at', 'time', at]], { database: 'sqlserver' }));
    expect(sql).toMatch(/^ {2}\('2027-05-20 \d\d:\d\d:\d\d'\)/m);
    expect(sql).not.toContain("N'");
  });

  test('AC-31: on SQL Server yes is 1 and no is 0, in the same rows', () => {
    const item = dataOf([['paid', 'yesno']], { database: 'sqlserver' });
    const values = rowsOf(item).rows.map(([value]) => value);
    expect(new Set(values).size).toBe(2);
    expect(sqlOf(item).match(/(?<=^ {2}\().*(?=\))/gm)).toEqual(
      values.map((value) => (value === 'true' ? '1' : '0')),
    );
  });

  test.each([
    ['postgresql', ' shop..orders ', '"shop..orders"'],
    ['sqlserver', '.orders', '[.orders]'],
    // MySQL has no third part.
    ['mysql', 'a.shop.orders', '`a.shop.orders`'],
  ])('on %s a table that is called %j is %s', (database, table, name) => {
    const sql = sqlOf(dataOf([['paid', 'yesno']], { table, database }));
    expect(sql).toContain(`INSERT INTO ${name} (paid)`);
  });

  test('spaces around the name of a column are not part of it', () => {
    const sql = sqlOf(dataOf([[' paid ', 'yesno']], { script: 'table' }));
    expect(sql).toContain('INSERT INTO test_data (paid) VALUES');
    expect(sql).toContain('  paid BOOLEAN NOT NULL');
  });
});

describe('R13: the size of a text in the table', () => {
  const lineOf = (kind, parts, database = 'postgresql') =>
    sqlOf(dataOf([['a', kind, parts]], { database, script: 'table' }))
      .split('\n')
      .find((line) => line.startsWith('  a '));

  test('the longest choice of a list fits', () => {
    const list = `open, ${'x'.repeat(150)}`;
    const [, size] = /VARCHAR\((\d+)\)/.exec(lineOf('list', { list }));
    expect(Number(size)).toBeGreaterThanOrEqual(150);
  });

  test('R7: what does not count for the kind is not used', () => {
    const kept = { most: '3', list: `é, ${'x'.repeat(200)}` };
    expect(lineOf('country', kept)).toBe(lineOf('country', {}));
    const [, size] = /\((\d+)\)/.exec(lineOf('country', kept));
    expect(Number(size)).toBeGreaterThanOrEqual("Côte d'Ivoire".length);
    expect(lineOf('list', { most: '3', list: 'canceled' })).toBe(
      lineOf('list', { list: 'canceled' }),
    );
    // Only the choices of a list can differ in an accent.
    expect(lineOf('text', { list: 'é', rule: 'unique' }, 'mysql')).toContain(
      ' UNIQUE',
    );
  });

  test('numbers do not make a row too wide for MySQL', () => {
    // 12 texts of 1,000 characters take 48,024 bytes of 65,535. 38 numbers of 8
    // bytes still fit.
    const columns = Array.from({ length: 50 }, (_, index) =>
      index < 12
        ? [`a${index}`, 'text', { most: '1000' }]
        : [`a${index}`, 'whole', { low: '1', high: '9' }],
    );
    const sql = sqlOf(dataOf(columns, { database: 'mysql', script: 'table' }));
    expect(times(sql, 'VARCHAR(1000)')).toBe(12);
    expect(sql).not.toContain(' TEXT');
  });
});
