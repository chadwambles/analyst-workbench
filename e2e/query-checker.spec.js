import { readFile } from 'node:fs/promises';
import { allSql } from '../src/tools/join-checker/sql.js';
import { sheet } from '../src/tools/query-checker/logic.js';
import { EVERY } from '../src/tools/query-checker/testQuery.js';
import {
  callout,
  choice,
  chooseCsv,
  field,
  press,
  status,
  toolFor,
  undo,
} from './sheet.js';
import { expect, test } from './test.js';

// Every criterion in specs/query-checker.md has a test here. What works the same
// in every tool of this kind is checked by sheet.js.

const LOOK = 'Look at what was found';
const NOTHING_LEFT = 'Nothing left to look at';

// The example under "Exports" in the spec.
const GOOD = `## Orders in May

- **Database:** PostgreSQL

| Line | Spaces in front | Why that's fine | Found |
| --- | --- | --- | --- |
| SELECT id, total |  |  |  |
| FROM orders |  |  |  |
| WHERE ordered\\_on BETWEEN '2027-05-01' AND '2027-05-31' |  | ordered\\_on has no time | A date range can miss most of its last day |
`;

const box = (page) => field(page, 'Query');
const reason = (page, line) => field(page, `Why that's fine, line ${line}`);

const tool = toolFor(sheet, {
  id: 'query-checker',
  titleLabel: 'Name of the query',
  status: 'Paste a query',
  statuses: [
    'Paste a query',
    "Find what isn't closed",
    'Check that it is SQL',
    'Stop before you run it',
    LOOK,
    NOTHING_LEFT,
  ],
  table: 'lines',
  cell: box,
  other: { part: 'why', value: 'It is fine', label: "Why that's fine" },
  good: { title: 'Orders in May', text: GOOD },
  csv: {
    name: 'queries.csv',
    header:
      "query,database,row,line,spaces in front,why that's fine,found,missing,query number",
    items: [
      {
        title: 'Shares',
        database: 'sqlserver',
        rows: [
          'SELECT city,',
          { text: 'COUNT(paid_on) / COUNT(*) AS paid', indent: '2' },
          '',
          { text: 'FROM orders', why: '007' },
          '-- by city',
          'GROUP BY city',
        ],
      },
    ],
    lines: [
      'Nothing in it,PostgreSQL,,,,,,Paste a query,1',
      `Shares,SQL Server,1,"SELECT city,",,,,${LOOK},2`,
      `Shares,SQL Server,2,COUNT(paid_on) / COUNT(*) AS paid,2,,Dividing by zero; Whole numbers lose their decimals,${LOOK},2`,
      `Shares,SQL Server,3,,,,,${LOOK},2`,
      `Shares,SQL Server,4,FROM orders,,'007,,${LOOK},2`,
      `Shares,SQL Server,5,'-- by city,,,,${LOOK},2`,
      `Shares,SQL Server,6,GROUP BY city,,,,${LOOK},2`,
    ],
  },
  skill: 'check-query',
  // The spec has the rules, not the exact words. SKILL.md has to use these.
  mustSay: [
    ...EVERY.map(({ name }) => name),
    'the line, why it matters and what to check',
    'Never run the query',
    'Never call a query correct because nothing was found',
  ],
  // The example under "Exports" in the spec.
  example: { title: 'Orders in May', detail: '3 lines.' },
  stops: ['Query', 'Database', 'What was found', "Why that's fine, line 3"],
  heading: 'It ran. But is the number right?',
  text: "Paste a query. The tool looks for 13 common traps, such as a date range that misses its last day, and shows the line, why it matters and what to check. It never runs the query, and it isn't AI.",
  samples: 16,
});
const { check } = tool;

const TOO_LONG =
  "That's too long. The limit is 500 lines of 5,000 characters. Check one query at a time.";
const NOTHING =
  "The tool found none of the 13 traps. That doesn't mean the query is correct.";
const NOT_AI = `These are written rules, not AI. They look for 13 traps and nothing else. They can miss one, and they can be wrong. If a finding is wrong, say why under "Why that's fine".`;
const JOINS =
  'To see whether a join repeats or loses rows, use the join checker.';
const LEFT_JOIN =
  'SELECT o.id\nFROM orders o\nLEFT JOIN payments p ON p.order_id = o.id\nWHERE ';

const found = (page) =>
  page.getByRole('region', { name: 'What was found', exact: true });
const findings = (page) => found(page).getByRole('listitem');
const nameOf = (id) => EVERY.findLast((one) => one.id === id).name;

// Opens the tool with this in the box.
async function startQuery(page, sql) {
  await tool.start(page, [{ title: 'Mine' }]);
  await box(page).fill(sql);
}
const expectCallout = (page, message) =>
  expect(callout(page).getByText(message, { exact: true })).toBeVisible();
async function expectStatus(page, words) {
  await tool.showList(page);
  await expect(tool.entries(page)).toHaveText([`Mine${words}`]);
  await tool.open(page, 'Mine');
}
const expectCounts = (page, words) =>
  expect(
    page.getByRole('list', { name: 'Counts' }).getByRole('listitem'),
  ).toHaveText(words);
// all: [[line, id of the trap]], one for each line in the list.
async function expectFound(page, all) {
  await expect(findings(page)).toHaveCount(all.length);
  for (const [index, [line, id]] of all.entries()) {
    const item = findings(page).nth(index);
    await expect(item).toContainText(nameOf(id));
    await expect(item.getByRole('textbox')).toHaveAccessibleName(
      `Why that's fine, line ${line}`,
    );
  }
}
async function giveReason(page, line, words) {
  await reason(page, line).fill(words);
  await reason(page, line).press('Tab');
}

test('AC-1: the first query is made, open, and ready for its title', ({
  page,
}) => check.first(page));

test('AC-2: a new query goes to the top', ({ page }) => check.newOnTop(page));

test('AC-3: a deleted query comes back in its place', ({ page }) =>
  check.deleteItem(page));

test('AC-4: a copy is on top, and changes on its own', ({ page }) =>
  check.duplicate(page));

test('AC-5: a title stops at 80 characters, and is never empty', ({ page }) =>
  check.title(page));

test('AC-6: a pasted query keeps its lines, also after a refresh', async ({
  page,
}) => {
  await startQuery(page, '\nSELECT *\n\n  FROM orders\n\tWHERE id = 5\n');
  await box(page).press('Tab');
  await expect(
    page.getByText('Line numbers match the query you paste.'),
  ).toBeVisible();
  await expect(
    page.getByText('It stays in this browser, and is never run.'),
  ).toBeVisible();
  const see = async () => {
    await expect(box(page)).toHaveValue(
      '\nSELECT *\n\n  FROM orders\n    WHERE id = 5\n',
    );
    await expectCounts(page, ['6 lines', '1 to look at', '0 kept']);
    await expectFound(page, [[2, 'star']]);
  };
  await see();
  await tool.expectSaved(page, 'WHERE id = 5');
  await page.reload();
  await see();
});

test('AC-6: a query can be typed, with spaces and new lines', async ({
  page,
}) => {
  const sql = 'SELECT id\n  FROM orders\n\nWHERE id = 5';
  await startQuery(page, '');
  await box(page).pressSequentially(sql);
  await expect(box(page)).toHaveValue(sql);
});

test('AC-7: a reason stays with its line when one is added above it', async ({
  page,
}) => {
  await startQuery(page, 'SELECT id\nFROM orders\nLIMIT 5');
  await giveReason(page, 3, 'Any five will do');
  await box(page).fill('-- Orders\nSELECT id\nFROM orders\nLIMIT 5');
  await expect(reason(page, 4)).toHaveValue('Any five will do');
  await expect(reason(page, 3)).toHaveCount(0);
  await expectCounts(page, ['4 lines', '0 to look at', '1 kept']);
});

test('AC-8: a query that is too long leaves the box as it was', async ({
  page,
}) => {
  const lines = (count) => Array(count).fill('-- note').join('\n');
  await startQuery(page, 'SELECT 1');
  // 7 + 4,994 = 5,001.
  for (const long of [lines(501), `SELECT ${'x'.repeat(4994)}`]) {
    await box(page).fill(long);
    await expect(page.getByText(TOO_LONG, { exact: true })).toBeVisible();
    await expect(box(page)).toHaveValue('SELECT 1');
  }
  await box(page).fill(lines(500));
  await expect(box(page)).toHaveValue(lines(500));
  await expect(page.getByText(TOO_LONG, { exact: true })).toHaveCount(0);
});

test('AC-9: two queries are each checked by themselves', async ({ page }) => {
  await startQuery(
    page,
    'DELETE FROM carts;\nSELECT id FROM orders WHERE id = 5;',
  );
  await expectFound(page, [[1, 'nowhere']]);
});

test('AC-10: the words of a trap in a comment, a text or a name are fine', async ({
  page,
}) => {
  await startQuery(
    page,
    `SELECT "SELECT *", 'a = NULL' AS note -- UNION\n/* DELETE FROM carts;\nLIMIT 5 */\nFROM orders`,
  );
  await expect(found(page).getByText(NOTHING, { exact: true })).toBeVisible();
  await expect(findings(page)).toHaveCount(0);
});

for (const [what, line, message] of [
  [
    'a quote',
    "WHERE city = 'Paris",
    'The quote on line 4 is never closed, so nothing after it was checked.',
  ],
  [
    'a comment',
    '/* later',
    'The comment on line 4 is never closed, so nothing after it was checked.',
  ],
  [
    'a bracket',
    'WHERE id IN (1, 2',
    'The parenthesis on line 4 is never closed. Is a part of the query missing?',
  ],
  [
    'a closing bracket too many',
    'WHERE id = 5)',
    'Line 4 closes a parenthesis that was never opened. Is a part of the query missing?',
  ],
]) {
  test(`AC-11: ${what} is named, with its line`, async ({ page }) => {
    await startQuery(page, `SELECT id\nFROM orders\n\n${line}`);
    await expectCallout(page, message);
    await expectStatus(page, "Find what isn't closed");
    await press(page, 'Go to line 4');
    await expect(reason(page, 4)).toBeFocused();
  });
}

test('AC-12: text that is not SQL is named, and a reason closes it', async ({
  page,
}) => {
  await startQuery(page, 'Dear team,\nhere are the numbers');
  await expectCallout(
    page,
    "This doesn't look like SQL. There is no SELECT, INSERT, UPDATE or DELETE in it. Paste the whole query, or say why it's fine.",
  );
  await expectStatus(page, 'Check that it is SQL');
  await press(page, 'Go to line 1');
  await expect(reason(page, 1)).toBeFocused();
  await giveReason(page, 1, 'It is a part of one');
  await expect(callout(page)).toHaveCount(0);
  await expectStatus(page, NOTHING_LEFT);
});

for (const [sql, does] of [
  ["UPDATE orders\nSET status = 'new'", 'change'],
  ['DELETE FROM carts', 'delete'],
]) {
  test(`AC-13: a query that can ${does} every row says to stop`, async ({
    page,
  }) => {
    await startQuery(page, sql);
    await expectCallout(
      page,
      `Line 1 can ${does} every row in the table, because there is no WHERE. Add one, or say why it's fine.`,
    );
    await expectStatus(page, 'Stop before you run it');
    await box(page).fill(`${sql}\nWHERE id = 5`);
    await expect(callout(page)).toHaveCount(0);
    await expectStatus(page, NOTHING_LEFT);
  });
}

// Types each query, and looks at what is found in it.
async function expectEach(page, cases) {
  await startQuery(page, '');
  for (const [sql, all] of cases) {
    await box(page).fill(sql);
    await expectFound(page, all);
  }
}

test('AC-14: NOT IN with an inner query and = NULL are found on their line', ({
  page,
}) =>
  expectEach(page, [
    [
      'SELECT id\nFROM customers\nWHERE id NOT IN (SELECT customer_id FROM orders)\nAND city = NULL',
      [
        [3, 'notin'],
        [4, 'null'],
      ],
    ],
    [
      "SELECT id\nFROM customers\nWHERE status NOT IN ('new', 'old')\nAND city IS NULL",
      [],
    ],
  ]));

test('AC-15: a last day without a time is found, unless the column is a date', ({
  page,
}) =>
  expectEach(page, [
    [
      "SELECT id FROM orders\nWHERE ordered_on BETWEEN '2027-05-01' AND '2027-05-31'",
      [[2, 'lastday']],
    ],
    [
      "SELECT id FROM orders\nWHERE CAST(ordered_on AS DATE) BETWEEN '2027-05-01' AND '2027-05-31'",
      [],
    ],
  ]));

test('AC-16: a left join that is compared in WHERE is found, and not with IS NULL', ({
  page,
}) =>
  expectEach(page, [
    [`${LEFT_JOIN}p.status = 'paid'`, [[4, 'leftjoin']]],
    [`${LEFT_JOIN}p.id IS NULL`, []],
  ]));

test('AC-17: tables with only a comma between them are found', ({ page }) =>
  expectEach(page, [
    ['SELECT o.id\nFROM orders o, customers c', [[2, 'nolink']]],
    ['SELECT o.id\nFROM orders o, customers c\nWHERE o.customer_id = c.id', []],
  ]));

test('AC-18: AND next to OR is found, and the AND of BETWEEN is not', ({
  page,
}) =>
  expectEach(page, [
    ['SELECT id FROM orders\nWHERE a = 1 OR b = 2 AND c = 3', [[2, 'andor']]],
    ['SELECT id FROM orders\nWHERE a = 1 OR b BETWEEN 2 AND 3', []],
  ]));

test('AC-19: a division by a column or of whole numbers is found, and the last not in MySQL', async ({
  page,
}) => {
  await startQuery(
    page,
    'SELECT total / quantity,\n  COUNT(*) / 7\nFROM orders',
  );
  const database = choice(page, 'Database');
  await expect(database.locator('option')).toHaveText([
    'PostgreSQL',
    'SQL Server',
    'MySQL',
  ]);
  await expect(database.locator('option:checked')).toHaveText('PostgreSQL');
  await expectFound(page, [
    [1, 'zero'],
    [2, 'whole'],
  ]);
  await database.selectOption({ label: 'MySQL' });
  await expectFound(page, [[1, 'zero']]);
});

test('AC-20: a limit without an order, DISTINCT, UNION and SELECT * are found', ({
  page,
}) =>
  expectEach(page, [
    ['SELECT id\nFROM orders\nLIMIT 10', [[3, 'limit']]],
    [
      'SELECT DISTINCT c.id\nFROM customers c\nJOIN orders o ON o.customer_id = c.id',
      [[1, 'distinct']],
    ],
    ['SELECT id FROM a\nUNION\nSELECT id FROM b', [[2, 'union']]],
    ['SELECT *\nFROM orders', [[1, 'star']]],
    [
      'SELECT DISTINCT city FROM a\nUNION ALL\nSELECT city FROM b\nORDER BY city\nLIMIT 10',
      [],
    ],
  ]));

test('AC-21, AC-23: each trap shows its line, its words, why it matters and what to check', async ({
  page,
}) => {
  await startQuery(page, EVERY.map(({ sql }) => sql).join('\n'));
  await expect(findings(page)).toHaveCount(EVERY.length);
  for (const [index, { sql, name, why, check: todo }] of EVERY.entries()) {
    const item = findings(page).nth(index);
    for (const words of [String(index + 1), sql, name, why, todo]) {
      await expect(item).toContainText(words);
    }
  }
});

test("AC-22: the join checker's own SQL is read, and the page keeps working", async ({
  page,
}) => {
  const { joins } = JSON.parse(
    await readFile('src/tools/join-checker/sample.json', 'utf8'),
  );
  await startQuery(page, allSql(joins[0]));
  await tool.rename(page, 'Still works');
  await tool.expectSaved(page, 'Still works');
  await tool.showList(page);
  await expect(tool.entries(page)).toHaveText([/^Still works/]);
  await expect(
    tool
      .entries(page)
      .filter({ hasText: /Find what isn't closed|Check that it is SQL/ }),
  ).toHaveCount(0);
});

test('AC-23: a line of more than 200 characters is cut in the list', async ({
  page,
}) => {
  // 14 + 186 = 200, and the first line has one more.
  const line = `SELECT * FROM ${'x'.repeat(186)}`;
  await startQuery(page, `${line};\n${line}`);
  await expect(findings(page)).toHaveCount(2);
  await expect(findings(page).nth(0)).toContainText(`${line}...`);
  await expect(findings(page).nth(1)).toContainText(line);
  await expect(findings(page).nth(1)).not.toContainText(`${line}...`);
});

test('AC-24: a finding with a reason still shows, in gray, and counts as kept', async ({
  page,
}) => {
  await startQuery(page, 'SELECT *\nFROM orders\nLIMIT 5');
  const color = () =>
    findings(page)
      .first()
      .getByText(nameOf('star'))
      .first()
      .evaluate((one) => getComputedStyle(one).color);
  const before = await color();
  await expectCounts(page, ['3 lines', '2 to look at', '0 kept']);
  await giveReason(page, 1, 'Only a look');
  await expectCounts(page, ['3 lines', '1 to look at', '1 kept']);
  await expectFound(page, [
    [1, 'star'],
    [3, 'limit'],
  ]);
  await expect(reason(page, 1)).toHaveValue('Only a look');
  await expect.poll(color).not.toBe(before);
});

test('AC-25: when nothing is found, it says that this is not the same as correct', async ({
  page,
}) => {
  await startQuery(page, 'SELECT id\nFROM orders');
  await expect(found(page).getByText(NOTHING, { exact: true })).toBeVisible();
  await expect(found(page).getByText(NOT_AI, { exact: true })).toBeVisible();
  await box(page).fill('SELECT *\nFROM orders');
  await expect(found(page).getByText(NOTHING, { exact: true })).toHaveCount(0);
  await expect(found(page).getByText(NOT_AI, { exact: true })).toBeVisible();
});

test('AC-26: with everything kept or fixed there is nothing left to look at', async ({
  page,
}) => {
  await startQuery(page, 'SELECT *\nFROM orders\nLIMIT 5');
  await expectCallout(
    page,
    "Line 1: SELECT * takes every column. Fix it, or say why it's fine.",
  );
  await expectStatus(page, LOOK);
  await press(page, 'Go to line 1');
  await expect(reason(page, 1)).toBeFocused();
  await giveReason(page, 1, 'Only a look');
  await expectCallout(
    page,
    "Line 3: a row limit without an order. Fix it, or say why it's fine.",
  );
  await box(page).fill('SELECT *\nFROM orders\nORDER BY id\nLIMIT 5');
  await expect(callout(page)).toHaveCount(0);
  await expectStatus(page, NOTHING_LEFT);
});

test('AC-27: a flagged join names the join checker, without a link', async ({
  page,
}) => {
  await startQuery(page, '');
  for (const id of ['leftjoin', 'nolink', 'distinct']) {
    await box(page).fill(EVERY.find((one) => one.id === id).sql);
    await expectFound(page, [[1, id]]);
    await expect(found(page).getByText(JOINS, { exact: true })).toBeVisible();
    await expect(found(page).getByRole('link')).toHaveCount(0);
  }
  await box(page).fill('SELECT *\nFROM orders');
  await expectFound(page, [[1, 'star']]);
  await expect(found(page).getByText(JOINS, { exact: true })).toHaveCount(0);
});

test('AC-28: typing in 500 lines shows each letter in a tenth of a second', async ({
  page,
}) => {
  // 10 statements of 50 lines, with 4 things to find in each.
  const one = [
    'SELECT o.id, o.total / o.quantity AS price,',
    ...Array.from({ length: 45 }, (_, i) => `  o.column_${i} AS c${i},`),
    '  o.*',
    'FROM orders o',
    "WHERE o.city = 'Paris' OR o.city = 'Rome' AND o.total > 10",
    'LIMIT 10;',
  ];
  const sql = Array(10).fill(one).flat().join('\n');
  await startQuery(page, sql);
  await expectCounts(page, ['500 lines', '40 to look at', '0 kept']);

  await box(page).focus();
  // Counts from the key until the frame with the letter in it is painted.
  await box(page).evaluate((area) => {
    area.setSelectionRange(area.value.length, area.value.length);
    window.times = [];
    area.addEventListener('keydown', ({ timeStamp }) => {
      const before = area.value;
      const look = () => {
        if (area.value === before) requestAnimationFrame(look);
        else {
          setTimeout(() => window.times.push(performance.now() - timeStamp));
        }
      };
      requestAnimationFrame(look);
    });
  });
  const word = 'settlements';
  for (const [index, letter] of [...word].entries()) {
    await page.keyboard.press(letter);
    await page.waitForFunction(
      (count) => window.times.length === count,
      index + 1,
    );
  }
  await expect(box(page)).toHaveValue(`${sql}${word}`);
  const times = await page.evaluate(() => window.times);
  // The middle one of 11, so that one slow moment of the computer doesn't fail it.
  expect(times.sort((a, b) => a - b)[5]).toBeLessThan(100);
});

test('AC-29: a refresh keeps the work and the open query', ({ page }) =>
  check.refresh(page));

test('AC-30: a failed save says so and keeps the work', ({ page }) =>
  check.failedSave(page));

test('AC-31: in two tabs, either version can be kept', ({ page }) =>
  check.twoTabs(page));

test('AC-32: work that cannot be read is kept until "Start again"', ({
  page,
}) => check.damaged(page));

test('AC-33: a ready query is copied as Markdown', ({ page }) =>
  check.markdown(page));

test('AC-34: the CSV has a row for each line', ({ page }) => check.csv(page));

test('AC-35: a comma, a quote and a formula stay text in the CSV', ({ page }) =>
  check.csvCell(page));

test('AC-36: a restore asks first, and cancelling changes nothing', ({
  page,
}) => check.restore(page));

test('AC-37: a file that is not a backup changes nothing', ({ page }) =>
  check.badBackup(page));

test('AC-38: an exported CSV comes back with nothing lost', ({ page }) =>
  check.csvBack(page));

test('AC-39: copied Markdown can be pasted in', ({ page }) =>
  check.markdownBack(page));

test('AC-40: an import adds to the end, and Undo takes it all back', ({
  page,
}) => check.importAdds(page));

test('AC-41: cancelling adds nothing', ({ page }) => check.cancelImport(page));

test('AC-42: a file that cannot be used says why and adds nothing', ({
  page,
}) => check.wrongFile(page));

test('AC-43: one with a problem is named, and the good one is offered', ({
  page,
}) => check.oneBad(page));

test('AC-44: a file saved by Excel, in another order, is read correctly', ({
  page,
}) => check.excelFile(page));

test('AC-45: text with no column of its own is not lost silently', ({ page }) =>
  check.strayText(page));

test('AC-46: a note in pasted text is named', ({ page }) =>
  check.strayNote(page));

test('AC-48: the copy and the skill hold the same text', ({ page }) =>
  check.copySkill(page));

test('AC-49: none of my text is in the instructions', ({ page }) =>
  check.noWorkInSkill(page));

test('AC-50: the instructions pasted into Import give one ready query', ({
  page,
}) => check.skillExample(page));

test('AC-51: the instructions say what the agent must not do', ({ page }) =>
  check.skillRules(page));

test('AC-52: a blocked copy says so and selects the text', ({ page }) =>
  check.blockedCopy(page));

test('AC-53: the zip holds one folder with a skill agents accept', ({ page }) =>
  check.zip(page));

test('AC-54: Tab reaches everything in the editor, in order, with a full ring', ({
  page,
}) => check.tabOrder(page));

test('AC-56: the page does not scroll sideways, also with long words', ({
  page,
}) => check.narrow(page));

test('AC-57: the samples show every status', ({ page }) => check.samples(page));

test('AC-58: changing a sample leaves my own queries alone', ({ page }) =>
  check.ownApart(page));

// The checks of sheet.js for these two need a button that adds a row.
test('AC-47: Undo of an import goes away once an imported query is changed', async ({
  page,
}) => {
  await tool.start(page, [{ title: 'Mine' }]);
  for (const change of [
    () => tool.title(page).fill('typed'),
    () => box(page).fill('SELECT 1'),
    () => choice(page, 'Database').selectOption({ label: 'MySQL' }),
  ]) {
    await tool.openImport(page);
    await chooseCsv(page, 'query\nOne\nTwo\nThree\n');
    await press(page, 'Add 3 queries');
    await expect(undo(page)).toBeVisible();
    await change();
    await expect(undo(page)).toHaveCount(0);
  }
});

test('AC-55: a query is made, copied, deleted and brought back by keyboard alone', async ({
  page,
}) => {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  const { keyboard } = page;
  const go = async (name) => {
    await page.getByRole('button', { name, exact: true }).focus();
    await keyboard.press('Enter');
  };
  await page.goto(tool.path);
  await go('Start your first query');
  await tool.title(page).focus();
  await keyboard.press('ControlOrMeta+a');
  await keyboard.type('Typed');
  await box(page).focus();
  await keyboard.type('SELECT id FROM orders');
  await keyboard.press('Tab');
  await expect(choice(page, 'Database')).toBeFocused();
  await go('Copy as Markdown');
  await expect(status(page)).toContainText('Copied.');
  await go('Delete query');
  await expect(
    page.getByRole('button', { name: 'Start your first query' }),
  ).toBeVisible();
  await page.waitForTimeout(200); // Nobody presses the next key sooner.
  await keyboard.press('Tab');
  await expect(undo(page)).toBeFocused();
  await keyboard.press('Enter');
  await expect(tool.title(page)).toHaveValue('Typed');
  await expect(box(page)).toHaveValue('SELECT id FROM orders');
});

test('the callout opens what was found again when that is folded', async ({
  page,
}) => {
  await startQuery(page, 'DELETE FROM carts');
  const fold = page.getByRole('button', { name: 'What was found' });
  await fold.click();
  await expect(reason(page, 1)).toBeHidden();
  await page.locator('[data-next] button').click();
  await expect(fold).toHaveAttribute('aria-expanded', 'true');
  await expect(reason(page, 1)).toBeFocused();
});
