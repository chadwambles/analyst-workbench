import { readFile } from 'node:fs/promises';
import { sheet } from '../src/tools/table-diagram/logic.js';
import {
  callout,
  choice,
  copied,
  extraWidth,
  press,
  toolFor,
} from './sheet.js';
import { expect, test } from './test.js';

// Every criterion in specs/table-diagram.md has a test here. What works the same in
// every tool of this kind is checked by sheet.js.

// The example under "Exports" in the spec. An underscore gets a backslash in front,
// as in every tool's Markdown.
const GOOD = `## Online store

| Table | Column | Key | Links to | Kind of link | Why it's fine |
| --- | --- | --- | --- | --- | --- |
| customers | customer\\_id | Key |  | Many to one |  |
| customers | email | No |  | Many to one |  |
| orders | order\\_id | Key |  | Many to one |  |
| orders | customer\\_id | No | customers | Many to one |  |
| order\\_lines | order\\_id | Key | orders | Many to one |  |
| order\\_lines | line | Key |  | Many to one |  |
| order\\_lines | product\\_id | No | products.product\\_id | Many to one |  |
| products | product\\_id | Key |  | Many to one |  |
`;

const tool = toolFor(sheet, {
  id: 'table-diagram',
  titleLabel: 'What the diagram is of',
  status: 'Add a column',
  statuses: [
    'Add a column',
    'Name every table',
    'Name every column',
    'Remove a duplicate column',
    'Make it smaller',
    'Add the missing table',
    'Check a link',
    'Add a table in between',
    'Choose a key',
    'Link every table',
    'Ready',
  ],
  table: 'columns',
  label: 'Table',
  other: { part: 'to', value: 'customers' },
  good: { title: 'Online store', text: GOOD },
  csv: {
    name: 'table-diagrams.csv',
    header:
      "diagram,row,table,column,key,links to,kind of link,why it's fine,missing,diagram number",
    items: [
      {
        title: 'Shop',
        rows: [
          { table: 'orders', name: 'order_id', key: 'key' },
          {
            table: 'orders',
            name: 'customer, old',
            to: '=x',
            link: 'one',
            why: 'Only "old" rows',
          },
        ],
      },
    ],
    lines: [
      'Nothing in it,,,,,,,,Add a column,1',
      'Shop,1,orders,order_id,Key,,Many to one,,,2',
      `Shop,2,orders,"customer, old",No,'=x,One to one,"Only ""old"" rows",,2`,
    ],
  },
  skill: 'map-tables',
  // The spec has the rules, not the exact words. SKILL.md has to use these.
  mustSay: [
    'Never invent a table, a column or a link',
    'the key of each table',
    'only when I agree',
  ],
  // The example under "Exports" in the spec.
  example: { title: 'Online store', detail: '8 columns.' },
  stops: [
    ...[1, 2, 3, 4, 5, 6, 7, 8].flatMap((number) => [
      ...[
        'Table',
        'Column',
        'Key',
        'Links to',
        'Kind of link',
        "Why it's fine",
      ].map((label) => `${label}, column ${number}`),
      `Delete column ${number}`,
    ]),
    'Add a column',
    'Add several at once',
    'Diagram',
    'Download picture',
    // The diagram can scroll, so the keyboard has to reach it.
    'Diagram, scrolls',
    'The links in words',
    'Copy the links',
  ],
  absent: [
    'Kind of link, column 1',
    'Kind of link, column 2',
    'Kind of link, column 3',
    'Kind of link, column 6',
    'Kind of link, column 8',
  ],
  heading: 'Which tables belong together?',
  text: 'List the columns of your tables, and say which are keys and which link to another table. The tool draws the diagram, and finds tables without a key, links that go nowhere and tables that link to nothing.',
  samples: 17,
});
const { check } = tool;

test('AC-1: the first diagram is made, open, and ready for its title', ({
  page,
}) => check.first(page));

test('AC-2: a new diagram goes to the top', ({ page }) => check.newOnTop(page));

test('AC-3: a deleted diagram comes back in its place', ({ page }) =>
  check.deleteItem(page));

test('AC-4: a copy is on top, and changes on its own', ({ page }) =>
  check.duplicate(page));

test('AC-5: a title stops at 80 characters, and is never empty', ({ page }) =>
  check.title(page));

test('AC-7: a deleted column comes back in its place', ({ page }) =>
  check.deleteRow(page));

test('AC-8: rows from a spreadsheet are added at once, and Undo takes them away', ({
  page,
}) => check.addSeveral(page));

test('AC-9: a pasted row that does not fit is named, and nothing is added', ({
  page,
}) => check.badSeveral(page));

test('AC-10: a diagram with 300 columns is full, and says so', ({ page }) =>
  check.full(page));

const region = (page, name) => page.getByRole('region', { name, exact: true });
const diagram = (page) => region(page, 'Diagram');
const picture = (page, title) =>
  diagram(page).getByRole('img', {
    name: `Diagram of ${title}. The links in words are under it.`,
    exact: true,
  });
const box = (page, name) => diagram(page).locator(`[data-table="${name}"]`);
const boxes = (page) => diagram(page).locator('[data-table]');
const arrow = (page, from, to) =>
  diagram(page).locator(`[data-from="${from}"][data-to="${to}"]`);
const arrows = (page) => diagram(page).locator('[data-from][data-to]');
const links = (page) =>
  region(page, 'The links in words').getByRole('listitem');

const settle = async (own, text) => {
  await own.fill(text);
  await own.press('Tab');
};
const choose = (page, name, label) =>
  choice(page, name).selectOption({ label });
const expectChosen = (page, name, words) =>
  expect(choice(page, name).locator('option:checked')).toHaveText(words);
const expectCallout = (page, message) =>
  expect(callout(page).getByText(message, { exact: true })).toBeVisible();
const pressCallout = (page, name) =>
  callout(page).getByRole('button', { name, exact: true }).click();
const expectCounts = (page, words) =>
  expect(
    page.getByRole('list', { name: 'Counts' }).getByRole('listitem'),
  ).toHaveText(words);
async function expectStatus(page, status) {
  await tool.showList(page);
  await expect(tool.entries(page)).toHaveText([`Mine${status}`]);
  await tool.open(page, 'Mine');
}
async function expectReady(page) {
  await expect(callout(page)).toHaveCount(0);
  await expectStatus(page, 'Ready');
}

const KEY = { key: 'key' };
const ORDER_ID = ['orders', 'order_id', KEY];
const CUSTOMER_ID = ['customers', 'customer_id', KEY];
const TO_CUSTOMERS = ['orders', 'customer_id', { to: 'customers' }];
const rowsOf = (columns) =>
  columns.map(([table, name, parts]) => ({ table, name, ...parts }));
// The diagram called "Mine", with these columns: [[table, name, other parts]].
const startColumns = (page, ...columns) =>
  tool.start(page, [{ title: 'Mine', rows: rowsOf(columns) }]);

test('AC-6: a new column is at the end, in the table of the last one', async ({
  page,
}) => {
  await startColumns(page, CUSTOMER_ID, ORDER_ID);
  await tool.addRow(page).click();
  await expect(tool.cell(page, 3)).toHaveValue('orders');
  await expect(tool.cell(page, 3, 'Column')).toBeFocused();
  await page.keyboard.type('status');
  await page.keyboard.press('Tab');
  await tool.expectSaved(page, 'status');
  const [{ columns }] = await tool.savedWork(page);
  expect(columns.map(({ table, name }) => [table, name])).toEqual([
    ['customers', 'customer_id'],
    ['orders', 'order_id'],
    ['orders', 'status'],
  ]);
});

test('AC-11: the bar counts the tables, the columns and the links', async ({
  page,
}) => {
  await startColumns(
    page,
    CUSTOMER_ID,
    ORDER_ID,
    TO_CUSTOMERS,
    ['refunds', 'refund_id', KEY],
    ['refunds', 'order_id', { to: 'orders' }],
  );
  await expectCounts(page, ['3 tables', '5 columns', '2 links']);
  await settle(tool.cell(page, 5, 'Links to'), '');
  await expectCounts(page, ['3 tables', '5 columns', '1 link']);
});

test('AC-12: a missing table is named, and the button adds a key for it', async ({
  page,
}) => {
  await startColumns(page, ORDER_ID, TO_CUSTOMERS);
  await expectCallout(
    page,
    `"customer_id" in "orders" links to "customers", and that table isn't in the list. Add it, or say why it's fine.`,
  );
  await expectStatus(page, 'Add the missing table');
  await expect(box(page, 'customers')).toContainText('not in the list');
  await pressCallout(page, 'Add "customers"');
  await expect(tool.cell(page, 3)).toHaveValue('customers');
  await expectChosen(page, 'Key, column 3', 'Key');
  const name = tool.cell(page, 3, 'Column');
  await expect(name).toHaveValue('');
  await expect(name).toBeFocused();
  await expectCallout(
    page,
    'Column 3 has no name. What is it called in "customers"?',
  );
  await settle(name, 'customer_id');
  await expect(box(page, 'customers')).not.toContainText('not in the list');
  await expectReady(page);
});

test('AC-13: a table without a key needs one, or a reason', async ({
  page,
}) => {
  await startColumns(page, ['visits', 'page'], ['visits', 'day']);
  const ask = `"visits" has no key. Which column is different in every row? Choose "Key" for it, or fill in "Why it's fine" at column 1.`;
  await expectCallout(page, ask);
  await expectStatus(page, 'Choose a key');
  await pressCallout(page, 'Go to column 1');
  await expect(choice(page, 'Key, column 1')).toBeFocused();
  await choose(page, 'Key, column 2', 'Key');
  await expectReady(page);
  await choose(page, 'Key, column 2', 'No');
  await expectCallout(page, ask);
  await settle(tool.cell(page, 1, "Why it's fine"), 'Only a log');
  await expectReady(page);
});

test('AC-14: a link that is many to many asks for a table between', async ({
  page,
}) => {
  await startColumns(
    page,
    ['products', 'product_id', KEY],
    ['products', 'tag', { to: 'tags' }],
    ['tags', 'tag', KEY],
  );
  await expect(callout(page)).toHaveCount(0);
  await choose(page, 'Kind of link, column 2', 'Many to many');
  await expectCallout(
    page,
    `"tag" in "products" has a many to many link to "tags". That needs a table in between, with a row for each pair. Add one, or say why it's fine.`,
  );
  await expect(
    callout(page).getByRole('button', { name: 'Go to column 2', exact: true }),
  ).toBeVisible();
  await expectStatus(page, 'Add a table in between');
  await settle(tool.cell(page, 2, "Why it's fine"), 'Only a sketch');
  await expectReady(page);
});

test('AC-15: a table that links to nothing needs a link, or a reason', async ({
  page,
}) => {
  await startColumns(page, ['settings', 'name', KEY]);
  await expectReady(page);
  await tool.showList(page);

  await startColumns(page, CUSTOMER_ID, ORDER_ID, TO_CUSTOMERS, [
    'settings',
    'name',
    KEY,
  ]);
  const ask = `"settings" links to nothing, and nothing links to it. Does one of its columns point to another table, or does another table point to it? Fill in "Links to", or fill in "Why it's fine" at column 4.`;
  await expectCallout(page, ask);
  await expectStatus(page, 'Link every table');
  await pressCallout(page, 'Go to column 4');
  const to = tool.cell(page, 4, 'Links to');
  await expect(to).toBeFocused();
  await settle(to, 'customers');
  await expectReady(page);
  await settle(to, '');
  await expectCallout(page, ask);
  await settle(tool.cell(page, 4, "Why it's fine"), 'Only settings');
  await expectReady(page);
});

test('AC-16: a link to a column that is not there is named', async ({
  page,
}) => {
  await startColumns(
    page,
    ORDER_ID,
    ['orders', 'customer_id', { to: 'customers.id' }],
    CUSTOMER_ID,
  );
  await expectCallout(
    page,
    `"customer_id" in "orders" links to "id" in "customers", and that table has no such column. Check the name, or say why it's fine.`,
  );
  await expectStatus(page, 'Check a link');
  await pressCallout(page, 'Go to column 2');
  await expect(tool.cell(page, 2, 'Links to')).toBeFocused();
  await settle(tool.cell(page, 2, "Why it's fine"), 'Renamed next week');
  await expectReady(page);
});

test('AC-17: letter case does not count, and a name can have a period', async ({
  page,
}) => {
  await startColumns(page, ['Orders', 'order_id', KEY], ['orders', 'status']);
  await expectCounts(page, ['1 table', '2 columns', '0 links']);
  await expect(boxes(page)).toHaveCount(1);
  await expectReady(page);
  await tool.showList(page);

  await startColumns(
    page,
    ['shop.orders', 'order_id', KEY],
    ['refunds', 'refund_id', KEY],
    ['refunds', 'order', { to: 'shop.orders' }],
    ['returns', 'return_id', KEY],
    ['returns', 'order', { to: 'shop.orders.order_id' }],
  );
  await expectCounts(page, ['3 tables', '5 columns', '2 links']);
  await expect(arrow(page, 'refunds', 'shop.orders')).toHaveCount(1);
  await expect(arrow(page, 'returns', 'shop.orders')).toHaveCount(1);
  await expectReady(page);
});

test('AC-18: with everything in order it is ready, without a callout', async ({
  page,
}) => {
  await startColumns(page, ORDER_ID, TO_CUSTOMERS, ['customers', 'id']);
  await expect(callout(page)).toBeVisible();
  await choose(page, 'Key, column 3', 'Key');
  await expectReady(page);
});

test('AC-19: the diagram has every table, column and link, and follows the list', async ({
  page,
}) => {
  await startColumns(page, CUSTOMER_ID, ORDER_ID, TO_CUSTOMERS, [
    'orders',
    'status',
  ]);
  await expect(picture(page, 'Mine')).toBeVisible();
  await expect(boxes(page)).toHaveCount(2);
  for (const words of ['customers', 'customer_id', 'key']) {
    await expect(box(page, 'customers')).toContainText(words);
  }
  for (const words of ['orders', 'order_id', 'key', 'customer_id', 'status']) {
    await expect(box(page, 'orders')).toContainText(words);
  }
  await expect(arrows(page)).toHaveCount(1);
  await expect(arrow(page, 'orders', 'customers')).toHaveCount(1);

  await settle(tool.cell(page, 4, 'Column'), 'paid_at');
  await expect(box(page, 'orders')).toContainText('paid_at');
  await expect(box(page, 'orders')).not.toContainText('status');
  await settle(tool.cell(page, 4), 'payments');
  await expect(boxes(page)).toHaveCount(3);
  await expect(box(page, 'payments')).toContainText('paid_at');
  await settle(tool.cell(page, 4, 'Links to'), 'orders');
  await expect(arrow(page, 'payments', 'orders')).toHaveCount(1);
  await press(page, 'Delete column 3');
  await expect(arrow(page, 'orders', 'customers')).toHaveCount(0);
  await expect(arrows(page)).toHaveCount(1);
  await tool.rename(page, 'Basket');
  await expect(picture(page, 'Basket')).toBeVisible();
});

test('R9: a long name is cut at 30 characters in the diagram', async ({
  page,
}) => {
  await startColumns(page, ['x'.repeat(31), 'y'.repeat(30), KEY]);
  await expect(boxes(page)).toHaveCount(1);
  await expect(boxes(page)).toContainText(`${'x'.repeat(30)}...`);
  await expect(boxes(page)).not.toContainText('x'.repeat(31));
  await expect(boxes(page)).toContainText('y'.repeat(30));
  await expect(boxes(page)).not.toContainText('y...');
});

test('AC-20: the largest diagram is drawn within a second, and no two boxes touch', async ({
  page,
}) => {
  test.setTimeout(240_000);
  const slowly = expect.configure({ timeout: 60_000 });
  // 30 tables with a key, 2 links and 7 other columns: 30 x 10 = 300 columns, and
  // 30 x 2 = 60 links.
  const columns = Array.from({ length: 30 }, (_, i) => [
    [`t${i}`, 'id', KEY],
    [`t${i}`, 'next', { to: `t${(i + 1) % 30}` }],
    [`t${i}`, 'later', { to: `t${(i + 7) % 30}.id` }],
    ...[4, 5, 6, 7, 8, 9, 10].map((number) => [`t${i}`, `column_${number}`]),
  ]).flat();
  await tool.start(page, [
    { title: 'Large', rows: rowsOf(columns) },
    { title: 'Small', rows: rowsOf([ORDER_ID]) },
  ]);
  await slowly(boxes(page)).toHaveCount(30);
  await expect(arrows(page)).toHaveCount(60);
  await expectCounts(page, ['30 tables', '300 columns', '60 links']);
  await expect(callout(page)).toHaveCount(0);
  expect(await extraWidth(page)).toBeLessThanOrEqual(0);

  // diagram.test.js checks the arrows. Here the text has its real width.
  const touching = await boxes(page).evaluateAll((all) => {
    const areas = all.map((one) => one.getBoundingClientRect());
    return areas.flatMap((a, index) =>
      areas
        .slice(index + 1)
        .filter(
          (b) =>
            a.left < b.right &&
            b.left < a.right &&
            a.top < b.bottom &&
            b.top < a.bottom,
        ),
    ).length;
  });
  expect(touching).toBe(0);

  const times = [];
  for (let turn = 0; turn < 3; turn += 1) {
    await tool.open(page, 'Small');
    await slowly(boxes(page)).toHaveCount(1);
    await tool.showList(page);
    // Counts from the click until everything is drawn.
    await page.evaluate(() => {
      window.drawnIn = new Promise((resolve) => {
        const handleClick = () => {
          const start = performance.now();
          const count = (what) => document.querySelectorAll(what).length;
          const look = () => {
            const isThere =
              count('[data-table]') === 30 &&
              count('[data-from][data-to]') === 60;
            if (isThere) resolve(performance.now() - start);
            else requestAnimationFrame(look);
          };
          requestAnimationFrame(look);
        };
        document.addEventListener('click', handleClick, {
          capture: true,
          once: true,
        });
      });
    });
    await tool.open(page, 'Large');
    times.push(await page.evaluate(() => window.drawnIn));
  }
  // The best of three, so that a busy computer doesn't fail it.
  expect(Math.min(...times)).toBeLessThan(1000);
});

test('AC-21: with 31 tables there is a line instead of the diagram', async ({
  page,
}) => {
  const tables = Array.from({ length: 31 }, (_, i) => [`t${i + 1}`, 'id', KEY]);
  await startColumns(page, ...tables);
  await expectCallout(
    page,
    'There are 31 tables, and more than 30 are hard to read in one picture. Split them into two or more diagrams.',
  );
  await expect(
    callout(page).getByRole('button', {
      name: 'Go to column 31',
      exact: true,
    }),
  ).toBeVisible();
  await expectStatus(page, 'Make it smaller');
  const line = page.getByText(
    'More than 30 tables are hard to read in one picture. Split them into two diagrams.',
    { exact: true },
  );
  await expect(line).toBeVisible();
  await expect(picture(page, 'Mine')).toHaveCount(0);
  await press(page, 'Delete column 31');
  await expect(
    diagram(page).getByRole('img', { name: 'Diagram of Mine.', exact: true }),
  ).toBeVisible();
  await expect(boxes(page)).toHaveCount(30);
  await expect(line).toHaveCount(0);
});

test('AC-22: a box shows 12 of 20 columns, with the keys and the links', async ({
  page,
}) => {
  // 18 parts, a link and a key.
  const parts = Array.from({ length: 18 }, (_, i) => [
    'orders',
    `part_${String(i + 1).padStart(2, '0')}`,
  ]);
  await startColumns(page, ...parts, TO_CUSTOMERS, ORDER_ID, CUSTOMER_ID);
  const orders = box(page, 'orders');
  // The key, the link and the first 10 parts are 12, and 20 - 12 = 8.
  for (const words of ['order_id', 'customer_id', 'part_01', 'part_10']) {
    await expect(orders).toContainText(words);
  }
  await expect(orders).toContainText('and 8 more');
  await expect(orders).not.toContainText('part_11');
  await expect(box(page, 'customers')).not.toContainText('more');
});

test('AC-23: the picture is named after the diagram, and says nothing about me', async ({
  page,
  browserName,
}) => {
  await startColumns(page, CUSTOMER_ID, ORDER_ID, TO_CUSTOMERS);
  await tool.rename(page, 'Shop: in/out');
  const [file] = await Promise.all([
    page.waitForEvent('download'),
    press(page, 'Download picture'),
  ]);
  const name = file.suggestedFilename();
  // WebKit on Linux saves a space as an underscore.
  expect(browserName === 'webkit' ? name.replaceAll('_', ' ') : name).toBe(
    'Shop in out.png',
  );
  const bytes = await readFile(await file.path());

  // The image itself. Text would be in tEXt, iTXt, zTXt or eXIf.
  for (let at = 8; at < bytes.length; at += 12 + bytes.readUInt32BE(at)) {
    // Firefox adds deBG, which holds a background color. WebKit can add sBIT,
    // the number of bits in a color.
    expect('IHDR sRGB gAMA pHYs deBG sBIT IDAT IEND'.split(' ')).toContain(
      bytes.toString('latin1', at + 4, at + 8),
    );
  }

  // In a page of its own, because the site's own pages refuse images from data.
  const blank = await page.context().newPage();
  const ink = await blank.evaluate(async (base64) => {
    const image = new Image();
    image.src = `data:image/png;base64,${base64}`;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = image.width;
    canvas.height = image.height;
    const context = canvas.getContext('2d');
    context.drawImage(image, 0, 0);
    const darkIn = (top, height) => {
      const { data } = context.getImageData(0, top, image.width, height);
      let dark = 0;
      for (let at = 0; at < data.length; at += 4) {
        if (data[at] < 100) dark += 1;
      }
      return dark;
    };
    // The picture is twice as large as on the screen. The title stands on 50, and
    // the diagram starts at 70.
    return [darkIn(0, 110), darkIn(140, image.height - 140)];
  }, bytes.toString('base64'));
  await blank.close();
  for (const dark of ink) expect(dark).toBeGreaterThan(100);
});

test('AC-24: a wide diagram scrolls in its own box on a phone, and the page does not', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 800 });
  // 30 of the widest letter are wider than the screen, however the boxes stand.
  const wide = 'W'.repeat(30);
  await startColumns(page, [wide, wide, KEY], ['b', wide, { to: wide }]);
  await expect(boxes(page)).toHaveCount(2);
  const scroller = page.getByRole('group', {
    name: 'Diagram, scrolls',
    exact: true,
  });
  expect(
    await scroller.evaluate((own) => own.scrollWidth > own.clientWidth),
  ).toBe(true);
  expect(await extraWidth(page)).toBeLessThanOrEqual(0);
  await scroller.focus();
  await page.keyboard.press('ArrowRight');
  await expect
    .poll(() => scroller.evaluate((own) => own.scrollLeft))
    .toBeGreaterThan(0);
  expect(await page.evaluate(() => window.scrollX)).toBe(0);
});

test('AC-25: each kind of link has its own words', async ({ page }) => {
  await startColumns(page, CUSTOMER_ID, ORDER_ID);
  await expect(
    diagram(page).getByRole('img', { name: 'Diagram of Mine.', exact: true }),
  ).toBeVisible();
  // Without links it is not there.
  await expect(region(page, 'The links in words')).toHaveCount(0);
  await tool.showList(page);

  await startColumns(
    page,
    TO_CUSTOMERS,
    ['passports', 'person_id', { to: 'people.id', link: 'one' }],
    ['products', 'tag', { to: 'tags', link: 'both' }],
    ['employees', 'manager_id', { to: 'employees' }],
    ['people', 'id', KEY],
  );
  await expect(links(page)).toHaveText([
    'Each row in orders has one row in customers, through customer_id. A row in customers can have many rows in orders.',
    'Each row in passports has one row in people, matching person_id to id. A row in people has one row in passports at most.',
    'A row in products can have many rows in tags, through tag. A row in tags can have many rows in products.',
    'Each row in employees can point to another row in employees, through manager_id.',
  ]);
});

test('AC-26: the links are copied with the title', async ({ page }) => {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  // Without underscores, because the spec doesn't say if they get a backslash.
  await startColumns(
    page,
    ['orders', 'customer', { to: 'customers' }],
    ['employees', 'manager', { to: 'employees' }],
  );
  const text = await copied(page, 'Copy the links');
  expect(text.trimEnd()).toBe(
    `## Mine

- Each row in orders has one row in customers, through customer. A row in customers can have many rows in orders.
- Each row in employees can point to another row in employees, through manager.`,
  );
});

test('AC-27: a refresh keeps the work and the open diagram', ({ page }) =>
  check.refresh(page));

test('AC-28: a failed save says so and keeps the work', ({ page }) =>
  check.failedSave(page));

test('AC-29: in two tabs, either version can be kept', ({ page }) =>
  check.twoTabs(page));

test('AC-30: work that cannot be read is kept until "Start again"', ({
  page,
}) => check.damaged(page));

test('AC-31: a ready diagram is copied as Markdown', ({ page }) =>
  check.markdown(page));

test('AC-32: the CSV has a row for each column', ({ page }) => check.csv(page));

test('AC-33: a comma, a quote and a formula stay text in the CSV', ({ page }) =>
  check.csvCell(page));

test('AC-34: a restore asks first, and cancelling changes nothing', ({
  page,
}) => check.restore(page));

test('AC-35: a file that is not a backup changes nothing', ({ page }) =>
  check.badBackup(page));

test('AC-36: an exported CSV comes back with nothing lost', ({ page }) =>
  check.csvBack(page));

test('AC-37: copied Markdown can be pasted in', ({ page }) =>
  check.markdownBack(page));

test('AC-38: an import adds to the end, and Undo takes it all back', ({
  page,
}) => check.importAdds(page));

test('AC-39: cancelling adds nothing', ({ page }) => check.cancelImport(page));

test('AC-40: a file that cannot be used says why and adds nothing', ({
  page,
}) => check.wrongFile(page));

test('AC-41: one with a problem is named, and the good one is offered', ({
  page,
}) => check.oneBad(page));

test('AC-42: a file saved by Excel, in another order, is read correctly', ({
  page,
}) => check.excelFile(page));

test('AC-43: text with no column of its own is not lost silently', ({ page }) =>
  check.strayText(page));

test('AC-44: a note in pasted text is named', ({ page }) =>
  check.strayNote(page));

test('AC-45: Undo of an import goes away once an imported diagram is changed', ({
  page,
}) => check.undoGone(page));

test('AC-46: the copy and the skill hold the same text', ({ page }) =>
  check.copySkill(page));

test('AC-47: none of my text is in the instructions', ({ page }) =>
  check.noWorkInSkill(page));

test('AC-48: the instructions pasted into Import give one ready diagram', ({
  page,
}) => check.skillExample(page));

test('AC-49: the instructions say what the agent must not do', ({ page }) =>
  check.skillRules(page));

test('AC-50: a blocked copy says so and selects the text', ({ page }) =>
  check.blockedCopy(page));

test('AC-51: the zip holds one folder with a skill agents accept', ({ page }) =>
  check.zip(page));

test('AC-52: Tab reaches everything in the editor, in order, with a full ring', ({
  page,
}) => check.tabOrder(page));

test('AC-53: a diagram is made, copied and deleted by keyboard alone', ({
  page,
}) => check.keyboard(page));

test('AC-54: the page does not scroll sideways, also with long words', ({
  page,
}) => check.narrow(page));

test('AC-55: the samples show every status', ({ page }) => check.samples(page));

test('AC-56: changing a sample leaves my own diagrams alone', ({ page }) =>
  check.ownApart(page));
