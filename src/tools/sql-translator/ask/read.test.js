import { describe, expect, test } from 'vitest';
import { listedAs, read, SHOP } from './testShop.js';

// Rules R13 to R17 in specs/sql-translator.md.
const EVERY = {
  customers: 'customer_id, name, city, state, newsletter',
  orders: 'order_id, customer_id, ordered_on, ship_date, status, total, fee',
};
const LONG = `SELECT
  customers.customer_id,
  customers.name,
  customers.city,
  customers.state,
  customers.newsletter`;

// Written out by hand. One text, or one for each database.
const SHAPES = [
  [
    'a list',
    'name and city of customers in Texas',
    "SELECT name, city\nFROM customers\nWHERE state = 'Texas';",
  ],
  [
    'a count',
    'how many orders were paid',
    "SELECT COUNT(*) AS number\nFROM orders\nWHERE status = 'paid';",
  ],
  [
    'for each',
    'total sales by state',
    'SELECT customers.state, SUM(orders.total) AS sum_total\nFROM orders\nJOIN customers ON customers.customer_id = orders.customer_id\nGROUP BY customers.state;',
  ],
  [
    'a name with a number beside it',
    'customer names with the number of orders',
    'SELECT customers.name, COUNT(*) AS number\nFROM orders\nJOIN customers ON customers.customer_id = orders.customer_id\nGROUP BY customers.name, customers.customer_id;',
  ],
  [
    'different ones',
    'how many different cities do customers live in',
    'SELECT COUNT(DISTINCT city) AS different_city\nFROM customers;',
  ],
  [
    'conditions',
    "orders with a total over 100 that aren't cancelled and have no ship date",
    `SELECT ${EVERY.orders}\nFROM orders\nWHERE ship_date IS NULL\n  AND total > 100\n  AND (status <> 'cancelled' OR status IS NULL);`,
  ],
  [
    'yes or no',
    'customers with the newsletter',
    {
      postgresql: `SELECT ${EVERY.customers}\nFROM customers\nWHERE newsletter = TRUE;`,
      sqlserver: `SELECT ${EVERY.customers}\nFROM customers\nWHERE newsletter = 1;`,
      mysql: `SELECT ${EVERY.customers}\nFROM customers\nWHERE newsletter = TRUE;`,
    },
  ],
  [
    'time: last month',
    'how many orders were ordered last month',
    {
      postgresql:
        "SELECT COUNT(*) AS number\nFROM orders\nWHERE ordered_on >= date_trunc('month', CURRENT_DATE) - INTERVAL '1 month'\n  AND ordered_on < date_trunc('month', CURRENT_DATE);",
      sqlserver:
        'SELECT COUNT(*) AS number\nFROM orders\nWHERE ordered_on >= DATEADD(month, DATEDIFF(month, 0, GETDATE()) - 1, 0)\n  AND ordered_on < DATEADD(month, DATEDIFF(month, 0, GETDATE()), 0);',
      mysql:
        'SELECT COUNT(*) AS number\nFROM orders\nWHERE ordered_on >= MAKEDATE(YEAR(CURRENT_DATE), 1) + INTERVAL MONTH(CURRENT_DATE) - 1 MONTH - INTERVAL 1 MONTH\n  AND ordered_on < MAKEDATE(YEAR(CURRENT_DATE), 1) + INTERVAL MONTH(CURRENT_DATE) - 1 MONTH;',
    },
  ],
  [
    'time: a month and its year',
    'how many orders were ordered since March 2026',
    {
      postgresql:
        "SELECT COUNT(*) AS number\nFROM orders\nWHERE ordered_on >= DATE '2026-03-01';",
      sqlserver:
        "SELECT COUNT(*) AS number\nFROM orders\nWHERE ordered_on >= CAST('2026-03-01' AS date);",
      mysql:
        "SELECT COUNT(*) AS number\nFROM orders\nWHERE ordered_on >= DATE '2026-03-01';",
    },
  ],
  [
    'time: the last 30 days',
    'how many orders were ordered in the last 30 days',
    {
      postgresql:
        'SELECT COUNT(*) AS number\nFROM orders\nWHERE ordered_on >= CURRENT_DATE - 29\n  AND ordered_on < CURRENT_DATE + 1;',
      sqlserver:
        'SELECT COUNT(*) AS number\nFROM orders\nWHERE ordered_on >= DATEADD(day, -29, CAST(GETDATE() AS date))\n  AND ordered_on < DATEADD(day, 1, CAST(GETDATE() AS date));',
      mysql:
        'SELECT COUNT(*) AS number\nFROM orders\nWHERE ordered_on >= CURRENT_DATE - INTERVAL 29 DAY\n  AND ordered_on < CURRENT_DATE + INTERVAL 1 DAY;',
    },
  ],
  [
    'time: by week',
    'number of orders by week ordered',
    {
      postgresql:
        "SELECT\n  CAST(date_trunc('week', ordered_on) AS date) AS week,\n  COUNT(*) AS number\nFROM orders\nGROUP BY CAST(date_trunc('week', ordered_on) AS date);",
      sqlserver:
        'SELECT\n  CAST(DATEADD(day, DATEDIFF(day, 0, ordered_on) / 7 * 7, 0) AS date) AS week,\n  COUNT(*) AS number\nFROM orders\nGROUP BY CAST(DATEADD(day, DATEDIFF(day, 0, ordered_on) / 7 * 7, 0) AS date);',
      mysql:
        'SELECT\n  DATE(ordered_on) - INTERVAL WEEKDAY(ordered_on) DAY AS week,\n  COUNT(*) AS number\nFROM orders\nGROUP BY DATE(ordered_on) - INTERVAL WEEKDAY(ordered_on) DAY;',
    },
  ],
  [
    'top and bottom',
    '5 products with the most units',
    {
      postgresql:
        'SELECT products.name, SUM(order_lines.quantity) AS total_quantity\nFROM order_lines\nJOIN products ON products.product_id = order_lines.product_id\nGROUP BY products.name, products.product_id\nHAVING SUM(order_lines.quantity) IS NOT NULL\nORDER BY SUM(order_lines.quantity) DESC\nFETCH FIRST 5 ROWS WITH TIES;',
      sqlserver:
        'SELECT TOP (5) WITH TIES\n  products.name,\n  SUM(order_lines.quantity) AS total_quantity\nFROM order_lines\nJOIN products ON products.product_id = order_lines.product_id\nGROUP BY products.name, products.product_id\nHAVING SUM(order_lines.quantity) IS NOT NULL\nORDER BY SUM(order_lines.quantity) DESC;',
      mysql:
        'SELECT name, total_quantity\nFROM (\n  SELECT\n    products.name,\n    SUM(order_lines.quantity) AS total_quantity,\n    RANK() OVER (ORDER BY SUM(order_lines.quantity) DESC) AS place\n  FROM order_lines\n  JOIN products ON products.product_id = order_lines.product_id\n  GROUP BY products.name, products.product_id\n  HAVING SUM(order_lines.quantity) IS NOT NULL\n) AS ranked\nWHERE place <= 5\nORDER BY place;',
    },
  ],
  [
    'after grouping',
    'customers with more than 3 orders',
    `${LONG}\nFROM customers\nWHERE (\n  SELECT COUNT(*)\n  FROM orders\n  WHERE orders.customer_id = customers.customer_id\n) > 3;`,
  ],
  [
    'none of them',
    'customers who never ordered',
    `${LONG}\nFROM customers\nWHERE NOT EXISTS (\n  SELECT 1\n  FROM orders\n  WHERE orders.customer_id = customers.customer_id\n);`,
  ],
  [
    'two linked tables',
    'average total for customers in Texas',
    {
      postgresql:
        "SELECT AVG(orders.total) AS average_total\nFROM orders\nJOIN customers ON customers.customer_id = orders.customer_id\nWHERE customers.state = 'Texas';",
      sqlserver:
        "SELECT AVG(1.0 * orders.total) AS average_total\nFROM orders\nJOIN customers ON customers.customer_id = orders.customer_id\nWHERE customers.state = 'Texas';",
      mysql:
        "SELECT AVG(orders.total) AS average_total\nFROM orders\nJOIN customers ON customers.customer_id = orders.customer_id\nWHERE customers.state = 'Texas';",
    },
  ],
];
describe.each(SHAPES)('AC-51: %s', (shape, question, sql) => {
  test.each(['postgresql', 'sqlserver', 'mysql'])('on %s', (database) => {
    expect(read(question, { database }).sql).toBe(sql[database] ?? sql);
  });
});

describe('AC-52: a join that repeats rows', () => {
  test.each([
    'total sales by category',
    'total sales for kitchen products',
    'sales per product',
  ])('%s has no SQL, and says why', (question) => {
    const { state, sql, cant } = read(question);
    expect([state, sql]).toEqual(['cant', null]);
    expect(cant[0].text).toMatch(/count more than once\.$/);
  });

  test('a key of two columns is not a row of its own in one of them', () => {
    const { state, sql } = read('total fee by product');
    expect([state, sql]).toEqual(['cant', null]);
  });

  test('a condition on many rows counts each order once', () => {
    expect(read('how many different orders have kitchen products').sql).toMatch(
      /^SELECT COUNT\(\*\) AS number\nFROM orders\nWHERE EXISTS \(/,
    );
  });
});

describe('AC-53: times', () => {
  const daysOf = (question) =>
    read(question)
      .lines.map(({ reads }) => / from .*| since .*| up to .*/.exec(reads)?.[0])
      .find(Boolean)
      ?.trim();

  test.each([
    ['orders ordered last month', 'from October 1, 2027 to October 31, 2027'],
    [
      'orders ordered in the last 30 days',
      'from October 26, 2027 to November 24, 2027',
    ],
    ['orders ordered last week', 'from November 15, 2027 to November 21, 2027'],
    ['orders ordered in march', 'from March 1, 2027 to March 31, 2027'],
    // It hasn't begun this year.
    [
      'orders ordered in december',
      'from December 1, 2026 to December 31, 2026',
    ],
  ])('%s is %s', (question, days) => {
    expect(daysOf(question)).toBe(days);
  });

  test('the last day counts to its last minute', () => {
    const { sql } = read('orders ordered between march 3 and march 9');
    expect(sql).toContain("ordered_on >= DATE '2027-03-03'");
    expect(sql).toContain("ordered_on < DATE '2027-03-10'");
  });

  test('a month without a year is said', () => {
    expect(read('orders ordered in december').decided).toContain(
      'A date without a year is the last one that has begun, so this is about December 1, 2026.',
    );
  });
});

test('AC-54: ties are kept, and that is said', () => {
  const { sql, decided } = read('5 products with the most units');
  expect(sql).toContain('WITH TIES');
  expect(decided).toContain(
    'When several share place 5, you get all of them, so there can be more than 5.',
  );
});

describe('AC-56: names and values', () => {
  test('an apostrophe in a value', () => {
    expect(read("customers in Coeur d'Alene").sql).toContain(
      "WHERE state = 'Coeur d''Alene'",
    );
  });

  test('a name that is a word of SQL', () => {
    const own = listedAs({
      order: [
        ['id', 'number', { key: 'key' }],
        ['group', 'text'],
        ['select', 'text', { values: 'yes, no' }],
      ],
    });
    const question = 'number of orders for each group';
    expect(read(question, own).sql).toBe(
      'SELECT "group", COUNT(*) AS number\nFROM "order"\nGROUP BY "group";',
    );
    expect(read(question, { ...own, database: 'sqlserver' }).sql).toContain(
      'FROM [order]',
    );
    expect(read(question, { ...own, database: 'mysql' }).sql).toContain(
      'FROM `order`',
    );
  });

  test('a backslash and letters that are not plain', () => {
    const own = listedAs({
      files: [
        ['id', 'number', { key: 'key' }],
        ['place', 'text', { values: 'Zürich' }],
        ['path', 'text'],
      ],
    });
    expect(
      read('files in Zürich', { ...own, database: 'sqlserver' }).sql,
    ).toContain("place = N'Zürich'");
    expect(
      read('files with path "C\\new"', {
        ...own,
        database: 'mysql',
        answers: { '"C\\new"': 'files.path' },
      }).sql,
    ).toContain("path = 'C\\\\new'");
  });
});

describe('AC-57: what it does not do', () => {
  test.each([
    ['delete all cancelled orders', 'This asks to change something'],
    ['set the status to paid for order 7', 'This asks to change something'],
    ['running total of sales by month', 'adds up along the way'],
    ['share of sales by state', 'a share or a percentage'],
    ['top 3 orders by total in each state', 'a top inside each group'],
    ['sales this month compared to last month', 'two periods'],
    ['customers and their orders', 'two tables side by side'],
    ['customers with all orders paid', 'about all of them'],
    ['customers whose orders are all paid', 'about all of them'],
    ['customers with orders where all of them are paid', 'about all of them'],
  ])('%s', (question, why) => {
    const { state, sql, cant } = read(question);
    expect([state, sql]).toEqual(['cant', null]);
    expect(cant.map(({ text }) => text).join(' ')).toContain(why);
  });
});

describe('AC-63: a word that fits two things is asked about', () => {
  test('two dates, until it is answered', () => {
    const { state, sql, asks } = read('paid orders since march');
    expect([state, sql]).toEqual(['ask', null]);
    expect(asks).toEqual([
      {
        words: 'since march',
        text: '"since march" can be orders.ordered_on or orders.ship_date. Which one?',
        choices: [
          { means: 'orders.ordered_on', words: 'orders.ordered_on' },
          { means: 'orders.ship_date', words: 'orders.ship_date' },
        ],
      },
    ]);
    const then = read('paid orders since march', {
      answers: { 'since march': 'orders.ship_date' },
    });
    expect(then.state).toBe('ready');
    expect(then.sql).toContain("ship_date >= DATE '2027-03-01'");
  });

  test('two numbers', () => {
    const { asks } = read('orders over 100');
    expect(asks[0].choices.map(({ means }) => means)).toEqual([
      'orders.total',
      'orders.fee',
    ]);
  });

  test.each([
    ['best customers', 'Say what to measure'],
    ['customers with paid and open orders', 'Say "or"'],
    ['orders since 03/04/2027 ordered', 'so the month is clear'],
    ['paid orders in Texas or Ohio over 100', 'Ask it in two questions'],
  ])('%s has to be said in another way', (question, how) => {
    const { state, sql, again } = read(question);
    expect([state, sql]).toEqual(['again', null]);
    expect(again.map(({ text }) => text).join(' ')).toContain(how);
  });

  test('"none of these" counts as not understood', () => {
    const { state, sql, again } = read('orders over 100', {
      answers: { 'over 100': 'none' },
    });
    expect([state, sql]).toEqual(['again', null]);
    expect(again[0].text).toBe(
      'I don\'t know "over 100". Say it another way, or add it under "Also called".',
    );
  });
});

describe('AC-65: a value that is not listed', () => {
  test('asks in which column to look', () => {
    const { state, asks } = read('customers in Ghent');
    expect(state).toBe('ask');
    expect(asks[0].text).toBe(
      'I don\'t know "Ghent". It isn\'t among the values you listed. Which column is it in?',
    );
    expect(asks[0].choices.map(({ means }) => means)).toEqual([
      'customers.name',
      'customers.city',
      'products.name',
    ]);
    expect(
      read('customers in Ghent', { answers: { Ghent: 'customers.city' } }).sql,
    ).toContain("WHERE city = 'Ghent'");
  });
});

describe('typing mistakes', () => {
  test('a word that is nearly one of the names is read as that name', () => {
    const { state, fixed } = read('how many custmers');
    expect(state).toBe('ready');
    expect(fixed).toEqual([{ text: 'custmers', wrote: 'customer' }]);
  });

  test.each(['late', 'early', 'too', 'own', 'half', 'rarely'])(
    'AC-64: "%s" is right as it is, and never passed over',
    (word) => {
      expect(read(`customers ${word}`).sql).toBe(null);
    },
  );
});

describe('two rows, or one', () => {
  test('a paid order and also an open one are two orders', () => {
    const { sql } = read('customers with a paid order and also an open order');
    expect(sql.split('EXISTS').length).toBe(3);
  });

  test('"don\'t have a paid order" is about the orders', () => {
    const { sql } = read("customers that don't have a paid order");
    expect(sql).toContain('WHERE NOT EXISTS (');
    expect(sql).toContain("orders.status = 'paid'");
  });
});

// AC-58 and AC-66: with words from the shop, from the rules and from nowhere.
const WORDS =
  'customers orders products lines Texas paid open total fee city name state newsletter kitchen how many average highest top 5 3 by per with without never not all every only and or , over under between more than last month week since March before after in of the a who different sorted first Zork flibber 100 2027 most units each no is empty show delete share top best late too also both'.split(
    ' ',
  );
test('AC-58 and AC-66: random words never give SQL with a word left over', () => {
  let seed = 7;
  const random = (many) => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return Math.floor((seed / 2147483648) * many);
  };
  const known = new Set([
    ...SHOP.tables.map(({ name }) => name),
    ...SHOP.columns.map(({ name }) => name),
  ]);
  let many = 0;
  for (let round = 0; round < 1500; round += 1) {
    const question = Array.from(
      { length: 2 + random(8) },
      () => WORDS[random(WORDS.length)],
    ).join(' ');
    const { sql, lines, asks, again, cant } = read(question);
    if (sql === null) continue;
    many += 1;
    expect([asks, again, cant], question).toEqual([[], [], []]);
    expect(
      lines.filter(({ reads }) => reads === ''),
      question,
    ).toEqual([]);
    expect(question).not.toMatch(/Zork|flibber/);
    // Its names, without texts, the words of SQL and the names it gives to a number.
    const names = sql
      .replace(/'[^']*'/g, '')
      .replace(/ AS \w+/g, '')
      .match(/\b[a-z][a-z_]+\b/g)
      .filter((word) => !['date_trunc', 'date'].includes(word));
    expect(
      names.filter((word) => !known.has(word)),
      question,
    ).toEqual([]);
  }
  expect(many).toBeGreaterThan(25);
}, 30_000);

describe('AC-59: every word is in the list', () => {
  test('each part in its order, and the others as not needed', () => {
    const { lines, notNeeded } = read(
      'please show me the total sales by state last month ordered',
    );
    expect(lines.map(({ words, reads }) => [words, reads])).toEqual([
      ['total', 'the total of'],
      ['sales', 'orders.total'],
      ['by', 'for each'],
      ['state', 'one row for each customers.state'],
      [
        'last month',
        'orders.ordered_on from October 1, 2027 to October 31, 2027',
      ],
      ['ordered', 'orders.ordered_on'],
    ]);
    expect(notNeeded).toEqual(['please', 'show', 'me', 'the']);
    expect(lines[1].reason).toBe('You call it that');
  });
});

describe('AC-61: what was decided', () => {
  test.each([
    ["orders that aren't cancelled", 'Rows without orders.status are kept.'],
    ['average total', 'Rows without orders.total are skipped.'],
    [
      'total sales by state',
      'Rows of orders without orders.customer_id are left out, because customers is used too.',
    ],
    [
      'customer names with the number of orders',
      "A row of customers without any orders isn't there.",
    ],
    [
      'customers in Texas',
      "You didn't say which columns, so it shows every column you listed for customers.",
    ],
    ['customers in Texas', 'The rows come in no set order.'],
    [
      'customers in Texas',
      'Capitals count: "Texas" and "texas" are two values there.',
    ],
    ['orders ordered this week', 'A week starts on Monday.'],
  ])('%s: %s', (question, text) => {
    expect(read(question).decided).toContain(text);
  });

  test('capitals make no difference on the other databases', () => {
    const { decided } = read('customers in Texas', { database: 'mysql' });
    expect(decided.join(' ')).not.toContain('Capitals');
  });
});

describe('what is typed is asked for exactly', () => {
  test('a number too long to keep as it is gives no SQL', () => {
    for (const question of [
      'customer 12345678901234567890',
      `the ${'9'.repeat(30)} highest orders by total`,
      'orders with a total over 12345678901234567890',
    ]) {
      expect(read(question).sql, question).toBe(null);
    }
  });

  test('a number of 15 digits is kept', () => {
    expect(read('customer 123456789012345').sql).toContain('= 123456789012345');
  });

  test('a "!" beside a sign with a meaning of its own is escaped too', () => {
    expect(read('customers whose name contains "a!b_c"').sql).toContain(
      "'%a!!b!_c%' ESCAPE '!'",
    );
    const { sql } = read('customers whose name contains "a!b"');
    expect(sql).toContain("'%a!b%'");
    expect(sql).not.toContain('ESCAPE');
  });
});

test('"average quantity per product" asks which average is meant', () => {
  const vague = read('average quantity per product');
  expect(vague.state).toBe('again');
  expect(vague.again[0].text).toContain('"for each" in place of "per"');
  for (const question of [
    'average quantity for each product',
    'average units of order lines per product',
  ]) {
    expect(read(question).sql, question).toContain('AVG(');
  }
});

// Each of these had SQL for another question once, and nothing said so.
describe('no word that changes the answer is passed over', () => {
  const sqlOf = (question) => read(question).sql;

  test.each([
    'orders in March and April 2026',
    'orders yesterday and today',
    'number of paid orders and number of orders',
    'total sales in 2026 and total sales',
    'orders with a fee',
    'customers with a city',
    'who has the highest total',
    'who ordered Kitchen products',
    'customers sorted by state then name',
    'products sorted by category and name',
    'sold customers',
    'customers made in 1990',
    'products done',
  ])('there is no SQL for "%s"', (question) => {
    expect(sqlOf(question)).toBe(null);
  });

  test('"over 100 with a fee" asks which number is over 100', () => {
    const { asks, sql } = read('orders over 100 with a fee');
    expect(sql).toBe(null);
    expect(asks.map(({ words }) => words)).toEqual(['over 100']);
  });

  test('"with orders but no paid orders" is about both', () => {
    for (const link of ['but', 'and']) {
      const sql = sqlOf(`customers with orders ${link} no paid orders`);
      expect(sql).toMatch(/WHERE EXISTS \([^]*AND NOT EXISTS \([^]*'paid'/);
    }
    expect(sqlOf('customers without paid orders')).not.toMatch(
      /(?<!NOT )EXISTS/,
    );
  });

  test('"orders for customer 5" lists the orders', () => {
    for (const question of ['orders for customer 5', 'customer 5 orders']) {
      expect(sqlOf(question)).toMatch(/FROM orders\n/);
    }
    expect(sqlOf('products in order 12')).toMatch(/FROM products\n/);
    expect(sqlOf('customer 5')).toMatch(/FROM customers\n/);
  });

  test('"orders placed in May" are the orders of May', () => {
    expect(
      read('orders placed in May', {
        answers: { 'in May': 'orders.ordered_on' },
      }).sql,
    ).toContain('ordered_on >=');
  });

  test('a top for each says which ones are not there', () => {
    expect(read('which state has the fewest orders').decided).toContain(
      "A customers.state without any orders isn't there.",
    );
  });

  test('rows without a date are said once, and one way', () => {
    const { decided } = read('number of orders per month since June', {
      answers: { 'since June': 'orders.ordered_on' },
    });
    expect(decided.filter((one) => /ordered_on/.test(one))).toHaveLength(
      decided.filter((one) => /ordered_on are left out/.test(one)).length,
    );
  });
});

describe('what the last set of questions found', () => {
  test('"not based in Texas" is about Texas', () => {
    const { sql } = read('customers whose state is not Texas');
    expect(sql).toContain("state <> 'Texas'");
    expect(read('customers not in state Texas').sql).not.toMatch(
      /state IS NULL\n\s+AND state =/,
    );
  });

  test('the number of different ones is one number', () => {
    const { sql } = read('from how many different cities do customers come');
    expect(sql).not.toMatch(/GROUP BY/);
    expect(sql).toMatch(/COUNT\(DISTINCT city\)/);
  });

  test('the most expensive of every kind is turned down', () => {
    expect(read('highest total of every state').sql).not.toBe(undefined);
    expect(read('the order with the highest total of every state').sql).toBe(
      null,
    );
  });

  test('one average of two kinds is asked about', () => {
    const { again, sql } = read('average fee of paid and open orders');
    expect(sql).toBe(null);
    expect(again[0].text).toContain('Say "or"');
    expect(read('average fee of paid or open orders').sql).toContain('AVG(');
  });
});

describe('what the last review found', () => {
  // { table: { column: type } }. A key ends in _id and is the first one.
  const listedAs = (all) => {
    const tables = Object.keys(all).map((name) => ({
      ...{ id: name, name, row: '', also: '' },
    }));
    const columns = Object.entries(all).flatMap(([table, own]) =>
      Object.entries(own).map(([name, type], index) => ({
        ...{ id: `${table}.${name}`, table, name, also: '', values: '' },
        type: type.startsWith('>') ? 'number' : type,
        key: index === 0 ? 'key' : 'no',
        to: type.startsWith('>') ? type.slice(1) : '',
      })),
    );
    return { tables, columns };
  };
  const of = (tables, question, more) =>
    read(question, { ...listedAs(tables), ...more });
  const ACCOUNTS = { accounts: { account_id: 'number', balance: 'number' } };

  test('a sign and a decimal point belong to the number', () => {
    expect(of(ACCOUNTS, 'accounts with a balance below -100').sql).toContain(
      'balance < -100',
    );
    expect(of(ACCOUNTS, 'accounts with a balance over .5').sql).toContain(
      'balance > 0.5',
    );
    for (const sign of ['!=', '<>']) {
      expect(of(ACCOUNTS, `accounts where balance ${sign} 100`).sql).toBe(null);
    }
  });

  test.each([
    'total sales excluding customers in Texas',
    'orders not from customers in Texas',
    'number of orders per city for customers in Texas with more than 3 orders',
    'which customer had the biggest sale',
    'average sales per state',
    'products price between 1950 and 2050',
  ])('there is no SQL for "%s"', (question) => {
    expect(read(question).sql).toBe(null);
  });

  test('"more than 3 orders and a paid order" are two conditions', () => {
    const { sql } = read('customers with more than 3 orders and a paid order');
    const [exists, count] = sql.split('SELECT COUNT(*)');
    expect(exists).toContain("orders.status = 'paid'");
    expect(count).not.toContain('paid');
    expect(count).toContain('> 3');
  });

  test('the most recent order goes by the date of the order', () => {
    const tables = {
      customers: { customer_id: 'number', name: 'text', signup_date: 'date' },
      orders: { order_id: 'number', customer: '>customers', day: 'date' },
    };
    const { sql } = of(tables, 'which customer has the most recent order');
    expect(sql).toContain('MAX(orders.day)');
    expect(sql).not.toContain('signup_date');
    expect(of(tables, 'which customer has the oldest order').sql).toContain(
      'MIN(orders.day)',
    );
    expect(of(tables, 'newest customer').sql).toContain('signup_date');
  });

  test('two ways that share a table in between are two ways', () => {
    const tables = {
      cities: { city_id: 'number', name: 'text' },
      airports: { airport_id: 'number', city: '>cities' },
      flights: {
        ...{ flight_id: 'number', origin: '>airports', goal: '>airports' },
      },
    };
    expect(of(tables, 'number of flights per city').sql).toBe(null);
  });

  test('a total says that it is one', () => {
    expect(read('which customer has the most revenue').decided).toContain(
      'orders.total is added up for each one.',
    );
  });

  test('a price of 2000 is no year', () => {
    const tables = {
      products: { product_id: 'number', price: 'number', added: 'date' },
    };
    expect(of(tables, 'products with price of 2000').sql).toContain(
      'price = 2000',
    );
    expect(
      of(tables, 'products with price between 1950 and 2050').sql,
    ).toContain('price BETWEEN 1950 AND 2050');
    expect(of(tables, 'products added in 2025').sql).toContain('2025-01-01');
  });

  test('working in March is not being hired in March', () => {
    const tables = { employees: { employee_id: 'number', hired_on: 'date' } };
    const asks = (words) => of(tables, `how many employees ${words}`).sql;
    expect(asks('were working in March')).toBe(null);
    expect(asks('came in March')).toBe(null);
    expect(asks('were hired in March')).toContain('hired_on');
  });

  test('a range says which rows are left out', () => {
    expect(read('orders with a total between 100 and 200').decided).toContain(
      'Rows without orders.total are left out.',
    );
  });

  test('a year on the first day is about the last one too', () => {
    const { sql, decided } = read(
      'orders placed between March 3, 2026 and March 9',
    );
    expect(sql).toContain("ordered_on < DATE '2026-03-10'");
    expect(decided.join(' ')).not.toContain('A date without a year');
    expect(
      read('orders placed between December 3, 2025 and January 9').sql,
    ).toContain("ordered_on < DATE '2026-01-10'");
  });

  test('MySQL gets no second column called "place"', () => {
    const tables = {
      results: { result_id: 'number', place: 'number', run_on: 'date' },
    };
    const { sql } = of(tables, '10 most recent results', { database: 'mysql' });
    expect(sql).toContain('AS top_place');
    expect(sql).toContain('WHERE top_place <= 10');
  });

  test('a word that was read as another one says so', () => {
    const line = read('custmers in Texas').lines.find(
      ({ words }) => words === 'custmers',
    );
    expect(line.reason).toBe('Read as "customer"');
  });
});

describe('what the last 100 questions found', () => {
  test('"without the newsletter" asks about the ones where it is empty', () => {
    const { asks, sql } = read('customers without the newsletter');
    expect(sql).toBe(null);
    expect(asks[0].text).toContain('What does "not" mean here?');
    const by = (means) =>
      read('customers without the newsletter', {
        answers: { newsletter: means },
      });
    expect(by('no').sql).toContain('newsletter = FALSE');
    expect(by('no').decided).toContain(
      'Rows without customers.newsletter are left out.',
    );
    expect(by('any').sql).toContain('newsletter IS NULL');
  });

  test('"paid Kitchen and Garden" asks what the first word is about', () => {
    expect(read('Texas customers and orders').sql).toBe(null);
    const { again, sql } = read('newsletter Texas and Ohio customers');
    expect(sql).toBe(null);
    expect(again[0].text).toContain('If the first word is about all of them');
  });

  test('the kind with the lowest price is one of them, and not a price', () => {
    const [products] = SHOP.tables.filter(({ name }) => name === 'products');
    const price = {
      ...{ id: 'p', table: products.id, name: 'price', type: 'number' },
      ...{ key: 'no', to: '', also: '', values: '' },
    };
    const { sql } = read('Kitchen product with the lowest price', {
      columns: [...SHOP.columns, price],
    });
    expect(sql).toContain('ORDER BY price');
    expect(sql).not.toContain('MIN(');
  });

  test('a birthday is never the date by itself', () => {
    const people = {
      tables: [{ id: 't', name: 'people', row: '', also: '' }],
      columns: [
        ['person_id', 'number', 'key'],
        ['born_on', 'date', 'no'],
      ].map(([name, type, key]) => ({
        ...{ id: name, table: 't', name, type, key },
        ...{ to: '', also: '', values: '' },
      })),
    };
    expect(read('people this year', people).sql).toBe(null);
    expect(read('people born this year', people).sql).toContain('born_on >=');
  });
});
