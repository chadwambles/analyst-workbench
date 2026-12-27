import { readFile } from 'node:fs/promises';
import { newRow } from '../src/lib/sheet/work.js';
import { sheet } from '../src/tools/status-map/logic.js';
import {
  callout,
  choice,
  copied,
  extraWidth,
  field,
  press,
  toolFor,
  undo,
} from './sheet.js';
import { expect, test } from './test.js';

// Every criterion in specs/status-map.md has a test here. What works the same in
// every tool of this kind is checked by sheet.js.

const GOOD = `## Order

### Statuses

| Status | Kind |
| --- | --- |
| Draft | Start |
| Sent | In between |
| Paid | End |
| Canceled | End |

### Moves

| From | To | Who | When |
| --- | --- | --- | --- |
| 1. Draft | 2. Sent | Customer | The basket has something in it |
| 1. Draft | 4. Canceled | Customer |  |
| 2. Sent | 3. Paid | Payment service | The full amount came in |
| 2. Sent | 4. Canceled | Shop owner |  |
`;

const tool = toolFor(sheet, {
  id: 'status-map',
  titleLabel: 'What you are mapping',
  status: 'Add a status',
  statuses: [
    'Add a status',
    'Name every status',
    'Say it once',
    'Choose where it starts',
    'Choose where it ends',
    'Add a move',
    'Finish the moves',
    'Fix a move',
    'Reach every status',
    'Find a way out',
    'Say who',
    'Ready',
  ],
  table: 'statuses',
  label: 'Status',
  other: { part: 'kind', value: 'end' },
  good: { title: 'Order', text: GOOD },
  csv: {
    name: 'status-maps.csv',
    header: 'map,row,status,kind,from,to,who,when,missing,map number',
    items: [
      {
        title: 'Order',
        rows: [
          { name: 'New, or draft', kind: 'start' },
          { name: '007', kind: 'end' },
        ],
      },
    ],
    lines: [
      'Nothing in it,,,,,,,,Add a status,1',
      'Order,status 1,"New, or draft",Start,,,,,Add a move,2',
      "Order,status 2,'007,End,,,,,Add a move,2",
    ],
  },
  skill: 'map-statuses',
  mustSay: [
    'Never invent a status or a move.',
    'Ask me who can make each move that my notes leave open.',
    'List what must be refused.',
  ],
  example: { title: 'Library book', detail: '4 statuses, 5 moves.' },
  stops: [
    ...[1, 2, 3, 4].flatMap((row) => [
      `Status, status ${row}`,
      `Kind, status ${row}`,
      `Delete status ${row}`,
    ]),
    'Add a status',
    'Add several at once, statuses',
    ...[1, 2, 3, 4].flatMap((row) => [
      `From, move ${row}`,
      `To, move ${row}`,
      `Who can do it, move ${row}`,
      `When, move ${row}`,
      `Delete move ${row}`,
    ]),
    'Add a move',
    'Add several at once, moves',
    'Diagram',
    'Download picture',
    'Diagram, scrolls',
    'What to refuse',
    'Copy table',
    'What to refuse, scrolls',
  ],
  heading: 'Which moves must be refused?',
  text: 'List the statuses of an order, a request or anything else, and the moves between them. The tool draws them, and finds the dead ends and the statuses nothing leads to.',
  samples: 14,
});
const { check } = tool;

test('AC-1: the first map is made, open, and ready for its title', ({ page }) =>
  check.first(page));

test('AC-2: a new map goes to the top', ({ page }) => check.newOnTop(page));

test('AC-3: a deleted map comes back in its place', ({ page }) =>
  check.deleteItem(page));

test('AC-4: a copy is on top, and changes on its own', ({ page }) =>
  check.duplicate(page));

test('AC-5: a title stops at 80 characters, and is never empty', ({ page }) =>
  check.title(page));

test('AC-6: a new status is at the end, ready to type in', ({ page }) =>
  check.addRow(page));

test('AC-7: a deleted status comes back in its place', ({ page }) =>
  check.deleteRow(page));

test('AC-8: rows from a spreadsheet are added at once, and Undo takes them away', ({
  page,
}) => check.addSeveral(page));

test('AC-9: a pasted row that does not fit is named, and nothing is added', ({
  page,
}) => check.badSeveral(page));

test('AC-10: a map with 30 statuses is full, and says so', ({ page }) =>
  check.full(page));

const DRAFT = { name: 'Draft', kind: 'start' };
const PAID = { name: 'Paid', kind: 'end' };
const CANCELED = { name: 'Canceled', kind: 'end' };
// Moves for the first map: [[from, to, who]], with the numbers of statuses. 0 is
// none.
const movesOf = (...all) =>
  all.map(([from, to, who = 'Customer'], index) =>
    newRow(sheet, 'moves', `m${index}`, {
      from: from ? `i0-${from - 1}` : '',
      to: to ? `i0-${to - 1}` : '',
      who,
    }),
  );
// The map called "Mine", with these rows and moves.
const startMap = (page, rows, ...moves) =>
  tool.start(page, [{ title: 'Mine', rows, moves: movesOf(...moves) }]);

const type = async (page, name, text) => {
  await field(page, name).fill(text);
  await field(page, name).press('Tab');
};
const choose = (page, name, label) =>
  choice(page, name).selectOption({ label });
// What a dropdown says now.
const expectChosen = (page, name, words) =>
  expect(choice(page, name).locator('option:checked')).toHaveText(words);
// The statuses that a dropdown offers, without its words for none.
const expectOffered = (page, name, words) =>
  expect(
    choice(page, name).locator('option').filter({ hasText: /^\d/ }),
  ).toHaveText(words);
const expectCallout = (page, message) =>
  expect(callout(page).getByText(message, { exact: true })).toBeVisible();
const pressCallout = (page, name) =>
  callout(page).getByRole('button', { name, exact: true }).click();
// The one under the table. The callout can have one too, above it.
const addMove = (page) =>
  page.getByRole('button', { name: 'Add a move', exact: true }).last();
const expectCounts = (page, words) =>
  expect(
    page.getByRole('list', { name: 'Counts' }).getByRole('listitem'),
  ).toHaveText(words);
async function expectStatus(page, status) {
  await tool.showList(page);
  await expect(tool.entries(page)).toHaveText([`Mine${status}`]);
  await tool.open(page, 'Mine');
}

const diagram = (page) =>
  page.getByRole('region', { name: 'Diagram', exact: true });
const picture = (page, title) =>
  diagram(page).getByRole('img', {
    name: `Diagram of ${title}. The tables above say the same in words.`,
    exact: true,
  });
const box = (page, number) =>
  diagram(page).locator(`g[data-status="i0-${number - 1}"]`);
async function expectDrawn(page, { boxes, dots, arrows }) {
  await expect(diagram(page).locator('g[data-status]')).toHaveCount(boxes);
  await expect(diagram(page).locator('circle[data-start]')).toHaveCount(dots);
  await expect(diagram(page).locator('polyline[data-move]')).toHaveCount(
    arrows,
  );
}
const refusals = (page) =>
  page.getByRole('region', { name: 'What to refuse', exact: true });
// The table as it is on the screen: [[cell, ...], ...].
const expectRefusals = (page, lines) =>
  expect
    .poll(() =>
      refusals(page)
        .getByRole('table', { name: 'What to refuse', exact: true })
        .locator('tr')
        .evaluateAll((rows) =>
          rows.map((row) =>
            [...row.querySelectorAll('th, td')].map((cell) =>
              cell.textContent.trim().replace(/\s+/g, ' '),
            ),
          ),
        ),
    )
    .toEqual(lines);

test('AC-11: a move offers every status with its number, and follows a new name', async ({
  page,
}) => {
  await startMap(page, [DRAFT, 'Sent', PAID]);
  await addMove(page).click();
  const all = ['1. Draft', '2. Sent', '3. Paid'];
  await expectOffered(page, 'From, move 1', all);
  await expectOffered(page, 'To, move 1', all);
  await choose(page, 'From, move 1', '1. Draft');
  await choose(page, 'To, move 1', '2. Sent');

  await type(page, 'Status, status 2', 'Sent to the shop');
  await expectOffered(page, 'From, move 1', [
    '1. Draft',
    '2. Sent to the shop',
    '3. Paid',
  ]);
  await expectChosen(page, 'From, move 1', '1. Draft');
  await expectChosen(page, 'To, move 1', '2. Sent to the shop');
});

test('AC-12: moves point to a deleted status again after Undo', async ({
  page,
}) => {
  await startMap(page, [DRAFT, 'Sent', PAID, CANCELED], [1, 2], [2, 3], [1, 4]);
  // Saves the work once, so that there is something to compare with.
  await tool.rename(page, 'Same');
  const before = await tool.savedWork(page);
  await press(page, 'Delete status 2');
  await expect(tool.cell(page, 2)).toHaveValue('Paid');
  await expect(choice(page, 'To, move 1')).toHaveValue('');
  await expect(choice(page, 'From, move 2')).toHaveValue('');
  await expectChosen(page, 'To, move 2', '2. Paid');
  await expectChosen(page, 'To, move 3', '3. Canceled');
  await undo(page).click();
  await expect(tool.cell(page, 2)).toHaveValue('Sent');
  await expectChosen(page, 'To, move 1', '2. Sent');
  await expectChosen(page, 'From, move 2', '2. Sent');
  await expectChosen(page, 'To, move 3', '4. Canceled');
  expect(await tool.savedWork(page)).toEqual(before);
});

test('AC-13: a map needs a start and an end', async ({ page }) => {
  await startMap(page, ['Draft', 'Sent', 'Paid'], [1, 2], [2, 3]);
  await expectCallout(page, 'Which status does a new one get?');
  await expectStatus(page, 'Choose where it starts');
  await pressCallout(page, 'Go to status 1');
  await expect(choice(page, 'Kind, status 1')).toBeFocused();
  await expectChosen(page, 'Kind, status 1', 'In between');
  await choose(page, 'Kind, status 1', 'Start');

  await expectCallout(page, 'Which status means it is finished?');
  await expectStatus(page, 'Choose where it ends');
  await pressCallout(page, 'Go to the last status');
  await expect(choice(page, 'Kind, status 3')).toBeFocused();
  await choose(page, 'Kind, status 3', 'End');
  await expect(callout(page)).toHaveCount(0);
  await expectStatus(page, 'Ready');
});

test('AC-14: a name that is there twice is named with both numbers', async ({
  page,
}) => {
  await startMap(page, [DRAFT, 'Sent', { name: 'Draft', kind: 'end' }]);
  await expectCallout(
    page,
    'Statuses 1 and 3 are both called "Draft". What is the difference?',
  );
  await expectStatus(page, 'Say it once');
  await pressCallout(page, 'Go to status 3');
  await expect(tool.cell(page, 3)).toBeFocused();
  await type(page, 'Status, status 3', 'Paid');
  await expectCallout(page, 'What can happen after "Draft"?');
  await expectStatus(page, 'Add a move');
});

test('AC-15: a move that goes nowhere, leaves an end or is there twice is named', async ({
  page,
}) => {
  await startMap(page, [DRAFT, 'Sent', PAID], [1, 2], [2, 3], [1, 1]);
  await expectCallout(
    page,
    'Move 3 goes from "Draft" to "Draft". Where should it go?',
  );
  await expectStatus(page, 'Fix a move');
  await pressCallout(page, 'Go to move 3');
  await expect(choice(page, 'To, move 3')).toBeFocused();

  await choose(page, 'From, move 3', '3. Paid');
  await expectCallout(
    page,
    '"Paid" is an end, but move 3 leaves it. Is it really the end?',
  );
  await expectStatus(page, 'Fix a move');

  await choose(page, 'From, move 3', '1. Draft');
  await choose(page, 'To, move 3', '2. Sent');
  await expectCallout(
    page,
    'Moves 1 and 3 are the same. Is one of them meant to be something else?',
  );
  await expectStatus(page, 'Fix a move');

  await press(page, 'Delete move 3');
  await expect(callout(page)).toHaveCount(0);
  await expectStatus(page, 'Ready');
});

test('AC-16: two people may make the same move', async ({ page }) => {
  await startMap(page, [DRAFT, PAID], [1, 2, 'Customer'], [1, 2, 'Shop owner']);
  await expect(field(page, 'Who can do it, move 2')).toHaveValue('Shop owner');
  await expect(callout(page)).toHaveCount(0);
  await expectCounts(page, ['2 statuses', '2 moves', '1 move to refuse']);
  await expectDrawn(page, { boxes: 2, dots: 1, arrows: 1 });
  await expectStatus(page, 'Ready');
});

test('AC-17: a status that nothing leads to gets a move that goes to it', async ({
  page,
}) => {
  await startMap(page, [DRAFT, 'Sent', PAID], [1, 2]);
  await expectCallout(page, 'Nothing leads to "Paid". How does it get there?');
  await expectStatus(page, 'Reach every status');
  await pressCallout(page, 'Add a move');
  await expectChosen(page, 'To, move 2', '3. Paid');
  await expect(choice(page, 'From, move 2')).toHaveValue('');
  await expectCallout(page, 'Move 2 has no status to leave.');
});

test('AC-18: a dead end gets a move that leaves it', async ({ page }) => {
  await startMap(page, [DRAFT, 'On hold', PAID], [1, 2], [1, 3]);
  await expectCallout(
    page,
    '"On hold" is a dead end. What can happen after it?',
  );
  await expectStatus(page, 'Find a way out');
  await pressCallout(page, 'Add a move');
  await expectChosen(page, 'From, move 3', '2. On hold');
  await expect(choice(page, 'To, move 3')).toHaveValue('');
  await expectCallout(page, 'Move 3 leaves "On hold". Where does it go?');
});

test('AC-19: two statuses that only lead to each other never reach an end', async ({
  page,
}) => {
  await startMap(
    page,
    [DRAFT, PAID, 'On hold', 'Waiting'],
    [1, 2],
    [1, 3],
    [3, 4],
    [4, 3],
  );
  await expectCallout(
    page,
    'You can never reach an end from "On hold". What is the way out?',
  );
  await expectStatus(page, 'Find a way out');
  await pressCallout(page, 'Add a move');
  await expectChosen(page, 'From, move 5', '3. On hold');
  await choose(page, 'To, move 5', '2. Paid');
  await type(page, 'Who can do it, move 5', 'Shop owner');
  await expect(callout(page)).toHaveCount(0);
});

test('AC-20: a move that nobody may make is named', async ({ page }) => {
  await startMap(page, [DRAFT, 'Sent', PAID], [1, 2, '  '], [2, 3]);
  await expectCallout(page, 'Who can move it from "Draft" to "Sent"?');
  await expectStatus(page, 'Say who');
  await pressCallout(page, 'Go to move 1');
  await expect(field(page, 'Who can do it, move 1')).toBeFocused();
});

test('AC-21: with nothing missing the map is ready, without a callout', async ({
  page,
}) => {
  await startMap(page, [DRAFT, 'Sent', PAID], [1, 2, ''], [2, 3]);
  await expect(callout(page)).toBeVisible();
  await type(page, 'Who can do it, move 1', 'Customer');
  await expect(callout(page)).toHaveCount(0);
  await expectStatus(page, 'Ready');
  await expect(callout(page)).toHaveCount(0);
});

test('AC-22: the diagram has every status, start and move, and follows the tables', async ({
  page,
}) => {
  await tool.start(page, [{ title: 'Order' }]);
  await expect(diagram(page).getByRole('img')).toHaveCount(0);
  await tool.addRow(page).click();
  await expect(tool.cell(page, 1)).toBeFocused();
  await expect(diagram(page).getByRole('img')).toHaveCount(0);
  await type(page, 'Status, status 1', 'Draft');
  await expect(picture(page, 'Order')).toBeVisible();
  await expectDrawn(page, { boxes: 1, dots: 0, arrows: 0 });
  // On a phone, the next map starts from the list.
  await tool.showList(page);

  await startMap(
    page,
    [DRAFT, 'Sent', PAID, CANCELED],
    [1, 2],
    [1, 4],
    [2, 3],
    [2, 4],
  );
  await expect(picture(page, 'Mine')).toBeVisible();
  await expectDrawn(page, { boxes: 4, dots: 1, arrows: 4 });
  for (const [index, name] of ['Draft', 'Sent', 'Paid', 'Canceled'].entries()) {
    await expect(box(page, index + 1)).toContainText(name);
  }

  await type(page, 'Status, status 2', 'Packed');
  await expect(box(page, 2)).toContainText('Packed');
  await choose(page, 'Kind, status 2', 'Start');
  await expectDrawn(page, { boxes: 4, dots: 2, arrows: 4 });
  await addMove(page).click();
  await choose(page, 'From, move 5', '2. Packed');
  await choose(page, 'To, move 5', '1. Draft');
  await expectDrawn(page, { boxes: 4, dots: 2, arrows: 5 });
  // Moves 2 and 4 went there.
  await press(page, 'Delete status 4');
  await expectDrawn(page, { boxes: 3, dots: 2, arrows: 3 });
  await tool.rename(page, 'Basket');
  await expect(picture(page, 'Basket')).toBeVisible();
});

test('AC-23: a move without a "to" is not drawn, and the rest is', async ({
  page,
}) => {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await startMap(page, [DRAFT, 'Sent', PAID], [1, 2], [2, 0], [0, 3]);
  await expectDrawn(page, { boxes: 3, dots: 1, arrows: 1 });
  await expectCallout(page, 'Move 2 leaves "Sent". Where does it go?');
  await expectStatus(page, 'Finish the moves');
  await expectRefusals(page, [
    ['From', 'Can go to', 'Must be refused'],
    ['Draft', 'Sent', 'Paid'],
    ['Sent', 'Nothing yet', 'Draft, Paid'],
    ['Paid', 'Nothing, it is an end', 'Draft, Sent'],
  ]);
  await pressCallout(page, 'Go to move 2');
  await expect(choice(page, 'To, move 2')).toBeFocused();
  await choose(page, 'To, move 2', '3. Paid');
  await expectDrawn(page, { boxes: 3, dots: 1, arrows: 2 });
  expect(errors).toEqual([]);
});

test('AC-24: the table says where each status may go, and what must be refused', async ({
  page,
}) => {
  await startMap(page, [DRAFT, 'Sent', PAID, CANCELED]);
  // Without a move it is not there.
  await expect(diagram(page)).toBeVisible();
  await expect(refusals(page)).toHaveCount(0);
  // On a phone, the next map starts from the list.
  await tool.showList(page);

  await startMap(
    page,
    [DRAFT, 'Sent', PAID, CANCELED],
    [1, 4],
    [1, 2],
    [2, 3],
    [2, 4],
  );
  const lines = [
    ['From', 'Can go to', 'Must be refused'],
    ['Draft', 'Sent, Canceled', 'Paid'],
    ['Sent', 'Paid, Canceled', 'Draft'],
    ['Paid', 'Nothing, it is an end', 'Draft, Sent, Canceled'],
    ['Canceled', 'Nothing, it is an end', 'Draft, Sent, Paid'],
  ];
  await expectRefusals(page, lines);
  // 1 + 1 + 3 + 3 = 8
  await expectCounts(page, ['4 statuses', '4 moves', '8 moves to refuse']);
  await expect(
    refusals(page).getByText(
      'Test the ones to refuse too. They are the moves nobody tries until a customer does.',
      { exact: true },
    ),
  ).toBeVisible();

  await choose(page, 'Kind, status 4', 'In between');
  await expectRefusals(page, [
    ...lines.slice(0, 4),
    ['Canceled', 'Nothing yet', 'Draft, Sent, Paid'],
  ]);
});

test('AC-25: the moves to refuse are copied as Markdown', async ({ page }) => {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await startMap(page, [DRAFT, 'Sent | seen', PAID], [1, 2], [1, 3], [2, 3]);
  const text = await copied(page, 'Copy table');
  expect(text.trimEnd().split('\n')).toEqual([
    '| From | Can go to | Must be refused |',
    '| --- | --- | --- |',
    '| Draft | Sent \\| seen, Paid | Nothing |',
    '| Sent \\| seen | Paid | Draft |',
    '| Paid | Nothing, it is an end | Draft, Sent \\| seen |',
  ]);
});

// What a PNG file says about itself, and how much dark ink is in parts of it.
// parts: [[left, top, right, bottom]], as shares of the width and the height.
async function readPicture(page, bytes, parts) {
  const chunks = [];
  for (let at = 8; at < bytes.length; at += 12 + bytes.readUInt32BE(at)) {
    chunks.push(bytes.toString('latin1', at + 4, at + 8));
  }
  // In a page of its own, because the site's own pages refuse images from data.
  const blank = await page.context().newPage();
  const ink = await blank.evaluate(
    async ([base64, areas]) => {
      const image = new Image();
      image.src = `data:image/png;base64,${base64}`;
      await image.decode();
      const canvas = document.createElement('canvas');
      canvas.width = image.width;
      canvas.height = image.height;
      const context = canvas.getContext('2d');
      context.drawImage(image, 0, 0);
      return areas.map(([left, top, right, bottom]) => {
        const { data } = context.getImageData(
          Math.floor(left * image.width),
          Math.floor(top * image.height),
          Math.ceil((right - left) * image.width),
          Math.ceil((bottom - top) * image.height),
        );
        let dark = 0;
        for (let at = 0; at < data.length; at += 4) {
          if (data[at] < 100) dark += 1;
        }
        return dark;
      });
    },
    [bytes.toString('base64'), parts],
  );
  await blank.close();
  return { chunks: [...new Set(chunks)], ink };
}

test('AC-26: the picture is named after the map, and says nothing about me', async ({
  page,
  browserName,
}) => {
  await startMap(page, [DRAFT, 'Sent', PAID], [1, 2], [2, 3], [1, 3]);
  await tool.rename(page, 'Orders: in/out');
  const [file] = await Promise.all([
    page.waitForEvent('download'),
    press(page, 'Download picture'),
  ]);
  const name = file.suggestedFilename();
  // WebKit on Linux saves a space as an underscore.
  expect(browserName === 'webkit' ? name.replaceAll('_', ' ') : name).toBe(
    'Orders in out.png',
  );
  const bytes = await readFile(await file.path());
  // The title on top, and the name of the last status, inside its box.
  const { chunks, ink } = await readPicture(page, bytes, [
    [0, 0, 1, 0.15],
    [0.35, 0.79, 0.6, 0.86],
  ]);
  for (const dark of ink) expect(dark).toBeGreaterThan(100);
  // The image itself. Text would be in tEXt, iTXt, zTXt or eXIf.
  for (const chunk of chunks) {
    // Firefox adds deBG, which holds a background color. WebKit can add sBIT,
    // the number of bits in a color.
    expect('IHDR sRGB gAMA pHYs deBG sBIT IDAT IEND'.split(' ')).toContain(
      chunk,
    );
  }
});

test('AC-27: the largest map is drawn within a second, and fits the page', async ({
  page,
}) => {
  const rows = Array.from({ length: 30 }, (_, i) => `Status ${i + 1}`);
  // From each of the first 25 to the 4 after it, 25 x 4 = 100.
  const pairs = Array.from({ length: 100 }, (_, i) => {
    const from = Math.floor(i / 4) + 1;
    return [from, from + 1 + (i % 4)];
  });
  await tool.start(page, [
    {
      title: 'Large',
      rows: [DRAFT, ...rows.slice(1)],
      moves: movesOf(...pairs),
    },
    { title: 'Small', rows: ['One'] },
  ]);
  await expectDrawn(page, { boxes: 30, dots: 1, arrows: 100 });
  // 30 x 29 - 100 = 770
  await expectCounts(page, ['30 statuses', '100 moves', '770 moves to refuse']);
  await expect(
    page.getByText('This is full. The limit is 100 moves.', { exact: true }),
  ).toBeVisible();
  expect(await extraWidth(page)).toBeLessThanOrEqual(0);

  const times = [];
  for (let turn = 0; turn < 3; turn += 1) {
    await tool.open(page, 'Small');
    await expect(diagram(page).locator('g[data-status]')).toHaveCount(1);
    await tool.showList(page);
    // Counts from the click until everything is drawn.
    await page.evaluate(() => {
      window.drawnIn = new Promise((resolve) => {
        const handleClick = () => {
          const start = performance.now();
          const count = (what) => document.querySelectorAll(what).length;
          const look = () => {
            const isThere =
              count('g[data-status]') === 30 &&
              count('polyline[data-move]') === 100;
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

test('AC-28: a refresh keeps the work and the open map', ({ page }) =>
  check.refresh(page));

test('AC-29: a failed save says so and keeps the work', ({ page }) =>
  check.failedSave(page));

test('AC-30: in two tabs, either version can be kept', ({ page }) =>
  check.twoTabs(page));

test('AC-31: work that cannot be read is kept until "Start again"', ({
  page,
}) => check.damaged(page));

test('AC-32: a ready map is copied as Markdown', ({ page }) =>
  check.markdown(page));

test('AC-33: the CSV has a row for each status', ({ page }) => check.csv(page));

test('AC-34: a comma, a quote and a formula stay text in the CSV', ({ page }) =>
  check.csvCell(page));

test('AC-35: a restore asks first, and cancelling changes nothing', ({
  page,
}) => check.restore(page));

test('AC-36: a file that is not a backup changes nothing', ({ page }) =>
  check.badBackup(page));

test('AC-37: an exported CSV comes back with nothing lost', ({ page }) =>
  check.csvBack(page));

test('AC-38: copied Markdown can be pasted in', ({ page }) =>
  check.markdownBack(page));

test('AC-39: an import adds to the end, and Undo takes it all back', ({
  page,
}) => check.importAdds(page));

test('AC-40: cancelling adds nothing', ({ page }) => check.cancelImport(page));

test('AC-41: a file that cannot be used says why and adds nothing', ({
  page,
}) => check.wrongFile(page));

test('AC-42: one with a problem is named, and the good one is offered', ({
  page,
}) => check.oneBad(page));

test('AC-43: a file saved by Excel, in another order, is read correctly', ({
  page,
}) => check.excelFile(page));

test('AC-44: text with no column of its own is not lost silently', ({ page }) =>
  check.strayText(page));

test('AC-45: a note in pasted text is named', ({ page }) =>
  check.strayNote(page));

test('AC-46: Undo of an import goes away once an imported map is changed', ({
  page,
}) => check.undoGone(page));

test('AC-47: the copy and the skill hold the same text', ({ page }) =>
  check.copySkill(page));

test('AC-48: none of my text is in the instructions', ({ page }) =>
  check.noWorkInSkill(page));

test('AC-49: the instructions pasted into Import give one ready map', ({
  page,
}) => check.skillExample(page));

test('AC-50: the instructions say what the agent must not do', ({ page }) =>
  check.skillRules(page));

test('AC-51: a blocked copy says so and selects the text', ({ page }) =>
  check.blockedCopy(page));

test('AC-52: the zip holds one folder with a skill agents accept', ({ page }) =>
  check.zip(page));

test('AC-53: Tab reaches everything in the editor, in order, with a full ring', ({
  page,
}) => check.tabOrder(page));

test('AC-54: a map is made, copied and deleted by keyboard alone', ({ page }) =>
  check.keyboard(page));

test('AC-55: the page does not scroll sideways, also with long words', ({
  page,
}) => check.narrow(page));

test('AC-56: the samples show every status', ({ page }) => check.samples(page));

test('AC-57: changing a sample leaves my own maps alone', ({ page }) =>
  check.ownApart(page));

test('the message with Undo does not lie over what the callout goes to', async ({
  page,
}) => {
  await page.setViewportSize({ ...page.viewportSize(), height: 768 });
  const names = ['Draft', 'Sent', 'Checked', 'Approved', 'Packed', 'Paid'];
  await tool.start(page, [
    {
      title: 'Mine',
      statuses: names.map((name, index) => ({
        id: `s${index}`,
        name,
        kind: ['start', 'middle', 'middle', 'middle', 'middle', 'end'][index],
      })),
      moves: names.slice(1).map((_, index) => ({
        id: `m${index}`,
        from: `s${index}`,
        to: `s${index + 1}`,
        who: 'Customer',
        when: '',
      })),
    },
  ]);
  await press(page, 'Delete status 2');
  await expect(undo(page)).toBeVisible();
  await press(page, 'Go to move 1');
  const field = choice(page, 'To, move 1');
  await expect(field).toBeFocused();
  const isCovered = () =>
    field.evaluate((element) => {
      const { left, right, top, bottom } = element.getBoundingClientRect();
      const over = document
        .querySelector('[data-over-page]')
        .getBoundingClientRect();
      return (
        over.top < bottom &&
        over.bottom > top &&
        over.left < right &&
        over.right > left
      );
    });
  expect(await isCovered()).toBe(false);
});
