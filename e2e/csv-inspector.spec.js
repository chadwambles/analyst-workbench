import { newRow } from '../src/lib/sheet/work.js';
import { sheet } from '../src/tools/csv-inspector/logic.js';
import { unfoldAll } from './reveal.js';
import { alert, callout, copied, field, press, toolFor } from './sheet.js';
import { expect, test } from './test.js';

// Every criterion in specs/csv-inspector.md has a test here. What works the same
// in every tool of this kind is checked by sheet.js.

const GOOD = `## May orders

- **File:** orders.csv
- **Rows in it:** 340
- **One row is:** one order

### Questions

| About | Found | Question | Answer |
| --- | --- | --- | --- |
| Price | 3 of 340 values aren't numbers, such as "abc" in row 12. | What should they be? | They are gifts, so 0 |

### Columns

| Column | Kind | Empty | Different | Lowest | Highest |
| --- | --- | --- | --- | --- | --- |
| Order | Number | 0 | 340 | 1001 | 1340 |
| Price | Number | 0 | 88 | 2.50 | 180 |
`;

const tool = toolFor(sheet, {
  id: 'csv-inspector',
  titleLabel: 'Name of the inspection',
  status: 'Open a file',
  statuses: [
    'Open a file',
    'Say what one row is',
    'Write every question',
    'Ask the owner',
    'Ready',
  ],
  table: 'questions',
  label: 'About',
  other: { part: 'ask', value: 'Is that right?' },
  good: { title: 'May orders', text: GOOD },
  csv: {
    name: 'inspections.csv',
    header:
      'inspection,file,rows in it,one row is,row,about,found,question,answer,column,kind,empty,different,lowest,highest,missing,inspection number',
    items: [
      {
        title: 'May',
        file: 'may, new.csv',
        size: '340',
        one: 'one order',
        rows: [
          { about: 'Price', ask: 'Is 0, or less, right?' },
          { about: '=1+1' },
        ],
      },
    ],
    lines: [
      'Nothing in it,,,,,,,,,,,,,,,Open a file,1',
      'May,"may, new.csv",340,one order,question 1,Price,,"Is 0, or less, right?",,,,,,,,Open a file,2',
      'May,"may, new.csv",340,one order,question 2,\'=1+1,,,,,,,,,,Open a file,2',
    ],
  },
  skill: 'inspect-csv',
  mustSay: [
    'Never fix a value.',
    'Say which row each odd thing is in.',
    'Never guess what an empty cell means.',
  ],
  example: { title: 'May orders', detail: '3 questions, 4 columns.' },
  stops: [
    'One row is',
    ...['About', 'Found', 'Question', 'Answer', 'Delete'].map((name) =>
      name === 'Delete' ? 'Delete question 1' : `${name}, question 1`,
    ),
    'Add a question',
    'Add several at once, questions',
    'What is in it',
    'What is in it, scrolls',
  ],
  heading: 'What looks odd in this file?',
  text: 'Open a CSV and see blanks, duplicates, mixed types, odd dates and numbers that stand out. The tool turns each one into a question for the owner of the data. The file never leaves your browser.',
  samples: 13,
});
const { check } = tool;

test('AC-1: the first inspection is made, open, and ready for its title', ({
  page,
}) => check.first(page));

test('AC-2: a new inspection goes to the top', ({ page }) =>
  check.newOnTop(page));

test('AC-3: a deleted inspection comes back in its place', ({ page }) =>
  check.deleteItem(page));

test('AC-4: a copy is on top, and changes on its own', ({ page }) =>
  check.duplicate(page));

test('AC-5: a title stops at 80 characters, and is never empty', ({ page }) =>
  check.title(page));

test('AC-6: a new question is at the end, ready to type in', ({ page }) =>
  check.addRow(page));

test('AC-7: a deleted question comes back in its place', ({ page }) =>
  check.deleteRow(page));

test('AC-8: rows from a spreadsheet are added at once, and Undo takes them away', ({
  page,
}) => check.addSeveral(page));

test('AC-9: a pasted row that does not fit is named, and nothing is added', ({
  page,
}) => check.badSeveral(page));

test('AC-10: an inspection with 200 questions is full, and says so', ({
  page,
}) => check.full(page));

// An untitled inspection, as the first visit makes it.
async function startNew(page) {
  await page.goto(tool.path);
  await press(page, 'Start your first inspection');
  await expect(tool.title(page)).toHaveValue('Untitled inspection');
}

const region = (page, name) => page.getByRole('region', { name, exact: true });
const theFile = (page) => region(page, 'The file');
const inside = (page) => region(page, 'What is in it');
const toAsk = (page) => region(page, 'Questions for the owner');
const openButton = (page) =>
  theFile(page).getByRole('button', { name: 'Open a CSV file', exact: true });
// The input is hidden, so it is found by its place.
const openFile = (page, content, name = 'orders.csv') =>
  theFile(page)
    .locator('input[type="file"]')
    .setInputFiles({
      name,
      mimeType: 'text/csv',
      buffer: Buffer.from(content),
    });

// The table under "What is in it" as it is on the screen.
const expectColumns = (page, lines) =>
  expect
    .poll(() =>
      inside(page)
        .locator('tr')
        .evaluateAll((rows) =>
          rows.map((row) =>
            [...row.querySelectorAll('th, td')].map((cell) =>
              cell.textContent.trim(),
            ),
          ),
        ),
    )
    .toEqual([
      ['Column', 'Kind', 'Empty', 'Different', 'Lowest', 'Highest'],
      ...lines,
    ]);
const expectCounts = (page, words) =>
  expect(
    page.getByRole('list', { name: 'Counts' }).getByRole('listitem'),
  ).toHaveText(words);
const expectCallout = (page, message) =>
  expect(callout(page).getByText(message, { exact: true })).toBeVisible();
const pressCallout = (page, name) =>
  callout(page).getByRole('button', { name, exact: true }).click();
async function expectStatus(page, title, status) {
  await tool.showList(page);
  await expect(tool.entries(page).first()).toHaveText(`${title}${status}`);
  await tool.open(page, title);
}

const PARTS = ['About', 'Found', 'Question', 'Answer'];
// Every question on the screen, in order: [[about, found, question, answer]].
async function expectQuestions(page, questions) {
  await expect(page.locator('[data-row]')).toHaveCount(questions.length);
  await unfoldAll(page);
  await expect(
    page.getByRole('textbox', { name: /^About, question \d+$/ }),
  ).toHaveCount(questions.length);
  for (const [index, texts] of questions.entries()) {
    for (const [at, part] of PARTS.entries()) {
      await expect(field(page, `${part}, question ${index + 1}`)).toHaveValue(
        texts[at],
      );
    }
  }
}
// Nothing of a file is in the open inspection, and one can be opened.
async function expectNoFile(page) {
  await expect(openButton(page)).toBeVisible();
  await expect(inside(page)).toHaveCount(0);
  await expectCounts(page, ['0 columns', '0 questions', '0 not answered']);
}

// 25 rows with nothing odd in them.
const ORDERS = `Order,Price,Paid
${Array.from(
  { length: 25 },
  (_, i) => `${1001 + i},${((i % 5) + 1) * 10},${i % 2 ? 'no' : 'yes'}`,
).join('\n')}
`;
const ORDER_COLUMNS = [
  ['Order', 'Number', '0', '25', '1001', '1025'],
  ['Price', 'Number', '0', '5', '10', '50'],
  ['Paid', 'Yes or no', '0', '2', '', ''],
];
const EMPTY = 'What does empty mean here: unknown, none or forgotten?';
// One empty price, in row 3.
const ONE_EMPTY = 'Price,Note\n10,note a\n,note b\n20,note c\n';
const EMPTY_PRICE = [
  'Price',
  '1 of 3 rows is empty, such as row 3.',
  EMPTY,
  '',
];
// Long enough to be read in many steps.
const longFile = (rows) =>
  `Price,Note\n${Array.from({ length: rows }, (_, i) => `${i % 50},note ${i}\n`).join('')}`;

// Presses a button in the page itself as soon as "Stop" is there. A file is read
// so quickly that a press from here could come too late.
const pressDuringReading = (page, name) =>
  page.evaluate((wanted) => {
    window.pressed = 0;
    const find = (words) =>
      [...document.querySelectorAll('button')].find(
        (button) => button.textContent.trim() === words,
      );
    const observer = new MutationObserver(() => {
      if (!find('Stop')) return;
      observer.disconnect();
      window.pressed += 1;
      // It can be in a menu, which opens at once.
      if (!find(wanted))
        document.querySelectorAll('main [data-menu]')[1].click();
      find(wanted).click();
    });
    observer.observe(document.body, { childList: true, subtree: true });
  }, name);
const expectPressed = (page) =>
  expect.poll(() => page.evaluate(() => window.pressed)).toBe(1);

test('AC-11: a file gives the inspection its name, columns and counts', async ({
  page,
}) => {
  await startNew(page);
  await expect(
    theFile(page).getByText(
      'Any CSV file up to 10 MB and 100,000 rows. It is read on this device and never sent anywhere.',
      { exact: true },
    ),
  ).toBeVisible();
  await expectNoFile(page);
  await openFile(page, ORDERS);
  await expectColumns(page, ORDER_COLUMNS);
  await expect(tool.title(page)).toHaveValue('orders');
  await expect(inside(page)).toContainText('orders.csv');
  await expect(inside(page)).toContainText('25 rows');
  await expectCounts(page, ['3 columns', '0 questions', '0 not answered']);
});

test('R1: the callout opens a file too', async ({ page }) => {
  await startNew(page);
  await expectCallout(
    page,
    'Which file do you want to check? It stays on this device.',
  );
  const [chooser] = await Promise.all([
    page.waitForEvent('filechooser'),
    pressCallout(page, 'Open a CSV file'),
  ]);
  await chooser.setFiles({
    name: 'orders.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from(ORDERS),
  });
  await expectColumns(page, ORDER_COLUMNS);
});

test('AC-12: a refresh keeps what was found, and no row of the file is saved', async ({
  page,
}) => {
  const rows = Array.from({ length: 25 }, (_, i) => [
    `${1001 + i}`,
    i === 2 ? '' : `${((i % 5) + 1) * 10}`,
    `private note ${i}`,
  ]);
  const text = ['Order,Price,Note', ...rows.map((row) => row.join())].join(
    '\n',
  );
  const columns = [
    ['Order', 'Number', '0', '25', '1001', '1025'],
    ['Price', 'Number', '1', '5', '10', '50'],
    ['Note', 'Text', '0', '25', '', ''],
  ];
  const questions = [
    ['Price', '1 of 25 rows is empty, such as row 4.', EMPTY, ''],
  ];
  await startNew(page);
  await openFile(page, text);
  await expectColumns(page, columns);
  await expectQuestions(page, questions);
  await tool.expectSaved(page, 'orders.csv');
  await page.reload();
  await expect(tool.title(page)).toHaveValue('orders');
  await expectColumns(page, columns);
  await expectQuestions(page, questions);

  const kept = await page.evaluate(() =>
    JSON.stringify([{ ...localStorage }, { ...sessionStorage }]),
  );
  expect(kept).toContain('orders.csv');
  expect(kept).not.toContain('private note');
});

test('AC-13: a file that cannot be used says why, and adds nothing', async ({
  page,
}) => {
  await startNew(page);
  const wide = Array.from({ length: 101 }, (_, i) => `field ${i}`).join();
  const files = [
    [
      'big.csv',
      Buffer.alloc(10 * 1024 * 1024 + 1, 'a'),
      'This file is over 10 MB. Nothing was read.',
    ],
    [
      'orders.xlsx',
      Buffer.from([0x50, 0x4b, 3, 4, 20, 0, 6, 0, 8, 0, 0, 0, 0x21, 0]),
      'This is not a CSV file. In a spreadsheet, choose Save as, and then CSV.',
    ],
    [
      'headings.csv',
      'Order,Price,Paid\n',
      'This file has no rows under its headings.',
    ],
    ['empty.csv', '', 'This file has no rows under its headings.'],
    [
      'wide.csv',
      `${wide}\n${wide}\n`,
      'This file has more than 100 columns. Nothing was kept.',
    ],
  ];
  for (const [name, content, problem] of files) {
    await openFile(page, content, name);
    await expect(alert(page)).toHaveText(problem);
    await expectNoFile(page);
    await expect(tool.title(page)).toHaveValue('Untitled inspection');
    await press(page, 'Close');
    await expect(alert(page)).toHaveCount(0);
  }
  await openFile(page, ORDERS);
  await expectColumns(page, ORDER_COLUMNS);
});

test('R7: a file that the browser cannot read says so', async ({ page }) => {
  await startNew(page);
  await page.evaluate(() => {
    const refuse = () =>
      Promise.reject(new DOMException('no', 'NotReadableError'));
    Blob.prototype.arrayBuffer = refuse;
    Blob.prototype.text = refuse;
    Blob.prototype.stream = () => {
      throw new DOMException('no', 'NotReadableError');
    };
  });
  await openFile(page, ORDERS);
  await expect(alert(page)).toHaveText('This file could not be read.');
  await expectNoFile(page);
});

test('AC-14: the page stays usable while a file of 100,000 rows is read', async ({
  page,
}, testInfo) => {
  test.setTimeout(150_000);
  // The largest file goes through one browser. The others get a smaller one.
  const rows = testInfo.project.name === 'desktop' ? 100_000 : 10_000;
  await startNew(page);
  // What the visitor saw, and the longest time that the page did nothing else.
  await page.evaluate(() => {
    window.seen = [];
    window.longest = 0;
    let last = performance.now();
    window.ticks = setInterval(() => {
      const now = performance.now();
      window.longest = Math.max(window.longest, now - last);
      last = now;
    }, 20);
    new MutationObserver(() => {
      const [words] =
        document.body.textContent.match(/Reading row [\d,]+/) ?? [];
      if (words && window.seen.at(-1) !== words) window.seen.push(words);
    }).observe(document.body, {
      childList: true,
      subtree: true,
      characterData: true,
    });
  });
  await openFile(page, longFile(rows));
  // Typed while the file is read, or just after it. It has to stay.
  await field(page, 'One row is').fill('one order');
  await expect(inside(page)).toBeVisible({ timeout: 60_000 });
  await expect(inside(page)).toContainText(
    rows === 100_000 ? /100,?000 rows/ : /10,?000 rows/,
  );
  await expect(field(page, 'One row is')).toHaveValue('one order');
  await expect(page.getByText(/Reading row/)).toHaveCount(0);

  const { seen, longest } = await page.evaluate(() => {
    clearInterval(window.ticks);
    return { seen: window.seen, longest: window.longest };
  });
  expect(seen.length).toBeGreaterThan(0);
  for (const words of seen) {
    expect(words).toMatch(/^Reading row \d{1,3}(,\d{3})*$/);
  }
  expect(longest).toBeLessThan(1000);
});

test('AC-15: "Stop" ends the reading, and a file can be opened again', async ({
  page,
}) => {
  await startNew(page);
  await pressDuringReading(page, 'Stop');
  await openFile(page, longFile(60_000), 'long.csv');
  await expectPressed(page);
  await expect(
    page.getByRole('button', { name: 'Stop', exact: true }),
  ).toHaveCount(0);
  await expectNoFile(page);
  await expect(alert(page)).toHaveCount(0);
  await expect(tool.title(page)).toHaveValue('Untitled inspection');

  await openFile(page, ORDERS);
  await expectColumns(page, ORDER_COLUMNS);
  await expect(tool.title(page)).toHaveValue('orders');
  // The first file does not come after all.
  const [saved] = await tool.savedWork(page);
  expect(saved.file).toBe('orders.csv');
  expect(saved.columns).toHaveLength(3);
});

test('R7: opening another inspection stops the reading', async ({ page }) => {
  await tool.start(page, [{ title: 'Mine' }]);
  // It opens the copy it makes, and is there at every width.
  await pressDuringReading(page, 'Duplicate inspection');
  await openFile(page, longFile(60_000), 'long.csv');
  await expectPressed(page);
  await expect(tool.title(page)).toHaveValue('Copy of Mine');
  await expectNoFile(page);
  await openFile(page, ORDERS);
  await expectColumns(page, ORDER_COLUMNS);
  await tool.showList(page);
  await tool.entries(page).last().click();
  await expect(tool.title(page)).toHaveValue('Mine');
  await expectNoFile(page);
  const all = await tool.savedWork(page);
  expect(all.map(({ file }) => file)).toEqual(['orders.csv', '']);
});

test('AC-16: opening a file sends nothing', async ({ page }) => {
  await startNew(page);
  const { origin } = new URL(page.url());
  const sent = [];
  page.context().on('request', (request) => {
    const url = request.url();
    // A part of the site itself may still be loaded, without anything in it.
    const isOwnPart =
      /^(blob|data):/.test(url) ||
      (new URL(url).origin === origin &&
        request.method() === 'GET' &&
        !/[?]|secret/.test(url));
    if (!isOwnPart) sent.push(`${request.method()} ${url}`);
  });
  await openFile(page, 'Price,Note\nsecret,note a\n5,note b\n', 'secret.csv');
  await expect(tool.title(page)).toHaveValue('secret');
  await expectCounts(page, ['2 columns', '1 question', '1 not answered']);
  await tool.expectSaved(page, 'secret.csv');
  expect(sent).toEqual([]);
});

test('AC-17: my own questions stay, and the new ones come after them', async ({
  page,
}) => {
  const own = ['Order', 'Two are gone.', 'Who took them?', 'Nobody'];
  await tool.start(page, [
    {
      title: 'Mine',
      rows: [{ about: own[0], found: own[1], ask: own[2], answer: own[3] }],
    },
  ]);
  await openFile(page, ONE_EMPTY);
  await expectQuestions(page, [own, EMPTY_PRICE]);
  // A name that I gave it stays too.
  await expect(tool.title(page)).toHaveValue('Mine');
  await expectCounts(page, ['2 columns', '2 questions', '1 not answered']);
});

test('R7: only the first 200 questions are kept, and that is said', async ({
  page,
}) => {
  const rows = Array.from({ length: 199 }, (_, i) => `Mine ${i + 1}`);
  await tool.start(page, [{ title: 'Mine', rows }]);
  // Two findings: an empty price, and a column without a heading.
  await openFile(page, 'Price,,Note\n10,a b,note a\n,c d,note b\n');
  await expect(
    page.getByText('Only the first 200 questions were kept.', { exact: true }),
  ).toBeVisible();
  await expect(page.getByRole('alert').locator('..')).toBeFocused();
  await expect(tool.cell(page, 199)).toHaveValue('Mine 199');
  await expect(tool.cell(page, 200)).toHaveValue('Price');
  await expect(tool.cell(page, 201)).toHaveCount(0);
});

test('AC-18: with columns there is no button to open another file', async ({
  page,
}) => {
  await startNew(page);
  await expect(openButton(page)).toBeVisible();
  await openFile(page, ORDERS);
  await expectColumns(page, ORDER_COLUMNS);
  const anyButton = page.getByRole('button', { name: 'Open a CSV file' });
  await expect(anyButton).toHaveCount(0);
  await tool.expectSaved(page, 'orders.csv');
  await page.reload();
  await expectColumns(page, ORDER_COLUMNS);
  await expect(anyButton).toHaveCount(0);
});

test('AC-19: each odd thing is a question, with its row', async ({ page }) => {
  // Rows 2 to 26 have amounts from 10 to 19. Row 27 is row 3 again.
  const rows = Array.from({ length: 25 }, (_, i) => {
    const row = i + 2;
    const amount = { 8: 'abc', 11: '99999' }[row] ?? 10 + (i % 10);
    return `order ${row},${amount},${row === 5 ? '' : 'Utrecht'}`;
  });
  await startNew(page);
  await openFile(page, `Order,Amount,City\n${[...rows, rows[1]].join('\n')}\n`);
  await expectQuestions(page, [
    [
      'The whole file',
      '1 row is the same as an earlier one, such as rows 3 and 27.',
      'Are they real, or were they added twice?',
      '',
    ],
    [
      'Amount',
      '1 of 26 values isn\'t a number, such as "abc" in row 8.',
      'What should they be?',
      '',
    ],
    [
      'Amount',
      '1 of 25 numbers is far from the others, such as 99999 in row 11.',
      'Is that right?',
      '',
    ],
    ['City', '1 of 26 rows is empty, such as row 5.', EMPTY, ''],
  ]);
});

test('AC-20: dates that can be read two ways are asked about', async ({
  page,
}) => {
  await startNew(page);
  await openFile(
    page,
    'Day,Note\n3/4/2027,note a\n5/6/2027,note b\n7/8/2027,note c\n',
  );
  await expectColumns(page, [
    ['Day', 'Date', '0', '3', '', ''],
    ['Note', 'Text', '0', '3', '', ''],
  ]);
  await expectQuestions(page, [
    [
      'Day',
      '3/4/2027 in row 2 can be March 4 or April 3.',
      'Does the day or the month come first?',
      '',
    ],
  ]);
});

test('AC-21: semicolons, decimal commas and Windows accents are read', async ({
  page,
}) => {
  const text = 'Caf\u00e9;Prijs\r\nZo\u00eb;12,50\r\nzo\u00eb;2,5\r\n';
  const same =
    'Some values differ only in capital letters or spaces, such as "Zoë" and "zoë".';
  // As older versions of Excel save it, and as "Unicode text".
  for (const content of [
    Buffer.from(text, 'latin1'),
    Buffer.from(`\uFEFF${text}`, 'utf16le'),
  ]) {
    await page.goto(tool.path);
    await page.evaluate(() => localStorage.clear());
    await page.reload();
    await press(page, 'Start your first inspection');
    await openFile(page, content);
    await expectColumns(page, [
      ['Caf\u00e9', 'Text', '0', '2', '', ''],
      ['Prijs', 'Number', '0', '2', '2,5', '12,50'],
    ]);
    await expectQuestions(page, [
      ['Caf\u00e9', same, 'Are they the same?', ''],
    ]);
    // Everything is saved within half a second.
    await tool.expectSaved(page, 'orders.csv');
  }
});

test('AC-22: a clean file has no questions, and is ready with "One row is"', async ({
  page,
}) => {
  await startNew(page);
  await openFile(page, ORDERS);
  await expectColumns(page, ORDER_COLUMNS);
  await expectQuestions(page, []);
  await expectStatus(page, 'orders', 'Say what one row is');
  await field(page, 'One row is').fill('one order');
  await field(page, 'One row is').press('Tab');
  await expect(callout(page)).toHaveCount(0);
  await expectStatus(page, 'orders', 'Ready');
});

// An inspection in which a file was opened, with these questions.
const startOpened = (page, rows, parts = {}) =>
  tool.start(page, [
    {
      title: 'Mine',
      file: 'orders.csv',
      size: '340',
      one: 'one order',
      columns: [
        newRow(sheet, 'columns', 'c1', {
          name: 'Price',
          kind: 'number',
          empty: '0',
          different: '88',
          lowest: '2.50',
          highest: '180',
        }),
      ],
      rows,
      ...parts,
    },
  ]);
const ANSWERED = { about: 'Order', ask: 'Who made it?', answer: 'The shop' };

test('AC-23: a question needs text, and then an answer', async ({ page }) => {
  await startOpened(page, [ANSWERED, { about: 'Price', found: 'Some are 0.' }]);
  await expectCallout(
    page,
    'Question 2 has no text. What do you want to know?',
  );
  await expectStatus(page, 'Mine', 'Write every question');
  await pressCallout(page, 'Go to question 2');
  await expect(field(page, 'Question, question 2')).toBeFocused();
  await field(page, 'Question, question 2').fill('Is that right?');

  await expectCallout(
    page,
    'Question 2 has no answer yet. Who knows this data?',
  );
  await expectStatus(page, 'Mine', 'Ask the owner');
  await pressCallout(page, 'Go to question 2');
  await expect(field(page, 'Answer, question 2')).toBeFocused();
});

test('AC-24: the open questions are listed, and copied with numbers', async ({
  page,
}) => {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await startOpened(page, [
    {
      about: 'Price',
      found: '3 of 340 values aren\'t numbers, such as "abc" in row 12.',
      ask: 'What should they be?',
    },
    ANSWERED,
    { ask: 'Is it all there?' },
  ]);
  const lines = [
    'Price: 3 of 340 values aren\'t numbers, such as "abc" in row 12. What should they be?',
    'Is it all there?',
  ];
  for (const line of lines) {
    await expect(toAsk(page).getByText(line, { exact: true })).toBeVisible();
  }
  await expect(toAsk(page)).not.toContainText('Who made it?');

  const text = await copied(page, 'Copy questions');
  // An empty line under the first one is up to the tool.
  expect(text.split('\n').filter((line) => line !== '')).toEqual([
    'Questions about orders.csv',
    `1. ${lines[0]}`,
    `2. ${lines[1]}`,
  ]);
});

test('AC-25: with every question answered it is ready', async ({ page }) => {
  await startOpened(page, [ANSWERED, { about: 'Price', ask: 'Is 0 right?' }]);
  await expect(toAsk(page)).toBeVisible();
  await expect(callout(page)).toBeVisible();
  await field(page, 'Answer, question 2').fill('Yes, they are gifts');
  await field(page, 'Answer, question 2').press('Tab');
  await expect(toAsk(page)).toHaveCount(0);
  await expect(callout(page)).toHaveCount(0);
  await expectStatus(page, 'Mine', 'Ready');
});

test('AC-26: without "One row is" the callout goes to it', async ({ page }) => {
  await startOpened(page, [ANSWERED], { one: '' });
  await expect(
    page.getByText('Without it, nobody can tell if a row is a duplicate.', {
      exact: true,
    }),
  ).toBeVisible();
  await expectCallout(
    page,
    'What is one row in this file: an order, one line of an order, or something else?',
  );
  await expectStatus(page, 'Mine', 'Say what one row is');
  await pressCallout(page, 'Go to one row');
  await expect(field(page, 'One row is')).toBeFocused();
});

test('AC-27: a refresh keeps the work and the open inspection', ({ page }) =>
  check.refresh(page));

test('AC-28: a failed save says so and keeps the work', ({ page }) =>
  check.failedSave(page));

test('AC-29: in two tabs, either version can be kept', ({ page }) =>
  check.twoTabs(page));

test('AC-30: work that cannot be read is kept until "Start again"', ({
  page,
}) => check.damaged(page));

test('AC-31: a ready inspection is copied as Markdown', ({ page }) =>
  check.markdown(page));

test('AC-32: the CSV has a row for each question', ({ page }) =>
  check.csv(page));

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

test('AC-45: Undo of an import goes away once an imported inspection is changed', ({
  page,
}) => check.undoGone(page));

test('AC-46: the copy and the skill hold the same text', ({ page }) =>
  check.copySkill(page));

test('AC-47: none of my text is in the instructions', ({ page }) =>
  check.noWorkInSkill(page));

test('AC-48: the instructions pasted into Import give one ready inspection', ({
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

test('AC-53: an inspection is made, copied and deleted by keyboard alone', ({
  page,
}) => check.keyboard(page));

test('AC-54: the page does not scroll sideways, also with long words', ({
  page,
}) => check.narrow(page));

test('AC-55: the samples show every status', ({ page }) => check.samples(page));

test('AC-56: changing a sample leaves my own inspections alone', ({ page }) =>
  check.ownApart(page));
