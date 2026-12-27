import { sheet } from '../src/tools/quality-requirements/logic.js';
import { typeChoice } from './keyboard.js';
import {
  alert,
  callout,
  choice,
  copied,
  extraWidth,
  press,
  status,
  toolFor,
  undo,
} from './sheet.js';
import { expect, test } from './test.js';

// Every criterion in specs/quality-requirements.md has a test here. What works the
// same in every tool of this kind is checked by sheet.js.

// The example under "Exports" in the spec.
const GOOD = `## Library search

| Topic | Is it needed? | What is needed | How to measure it | Who asked for it | Reason | Found |
| --- | --- | --- | --- | --- | --- | --- |
| Speed | Yes | The search shows results in 2 seconds | A test every week | Head librarian |  |  |
| Load | Yes | 300 people search at the same time in exam week | A test with 300 made-up users | Head librarian |  |  |
| Uptime | Yes | Down for 4 hours a month at most, never on a weekday | The hosting company's monthly report | Head librarian |  |  |
| Recovery | Yes | It's working again within 1 day, with last night's data | A practice run twice a year | IT manager |  |  |
| Security | Yes | Only staff can change a book | A tester tries it without staff rights | IT manager |  |  |
| Privacy | Yes | Search history is deleted after 30 days | Someone checks the database once a month | Privacy officer |  |  |
| Access for everyone | Yes | Every page works with only a keyboard | A tester goes through 10 pages | Student council |  |  |
| Ease of use | Yes | 8 of 10 new students find a book in 3 minutes | A test with 10 students | Head librarian |  |  |
| Devices | Yes | Phones and laptops from the last 5 years | A test on 6 devices | Student council |  |  |
| Upkeep | No |  |  |  | The company we buy it from does that |  |
`;

// The first column is a dropdown, and sheet.js types in the first one. So it gets
// the table with "What is needed" in front. Its checks that depend on the order of
// the columns are written out below: AC-6 to AC-9 and AC-54.
const { need: needShape, ...otherShapes } = sheet.tables.topics.parts;
const typedFirst = {
  ...sheet,
  tables: {
    topics: {
      ...sheet.tables.topics,
      parts: { need: needShape, ...otherShapes },
    },
  },
};

const tool = toolFor(typedFirst, {
  id: 'quality-requirements',
  titleLabel: 'Name of the product',
  status: 'Add the topics',
  statuses: [
    'Add the topics',
    'Choose every topic',
    'Decide what is needed',
    "Say why it isn't needed",
    'Say what is needed',
    'Add a number',
    'Check the number',
    'Say how to measure it',
    'Say who asked for it',
    'Look at every topic',
    'Ready',
  ],
  table: 'topics',
  label: 'What is needed',
  other: { part: 'who', value: 'Head librarian' },
  good: { title: 'Library search', text: GOOD },
  csv: {
    name: 'quality-requirements.csv',
    header:
      'product,row,topic,is it needed?,what is needed,how to measure it,who asked for it,reason,found,missing,product number',
    items: [
      {
        title: 'Shop',
        rows: [
          {
            topic: 'speed',
            needed: 'yes',
            need: 'Fast, also at night',
            measure: 'A test',
            who: 'Sales',
          },
          {
            topic: 'uptime',
            needed: 'yes',
            need: 'Zero downtime',
            why: 'It runs a hospital',
          },
        ],
      },
    ],
    lines: [
      'Nothing in it,,,,,,,,,Add the topics,1',
      'Shop,1,Speed,Yes,"Fast, also at night",A test,Sales,,No number,Add a number,2',
      'Shop,2,Uptime,Yes,Zero downtime,,,It runs a hospital,Very hard to reach,Add a number,2',
    ],
  },
  skill: 'write-quality-requirements',
  // The spec has the rules, not the exact words. SKILL.md has to use these.
  mustSay: [
    'all ten topics',
    'Never make up a number',
    'who asked for',
    '"Not needed" is a good answer',
    'how it will be measured',
  ],
  // The example under "Exports" in the spec.
  example: { title: 'Library search', detail: '10 topics.' },
  stops: [
    ...[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].flatMap((number) => [
      `Topic, topic ${number}`,
      `Is it needed?, topic ${number}`,
      `What is needed, topic ${number}`,
      `How to measure it, topic ${number}`,
      `Who asked for it, topic ${number}`,
      `Reason, topic ${number}`,
      `Delete topic ${number}`,
    ]),
    'Add a topic',
    'Add several at once',
    'What was found',
    'The requirements',
    'Copy requirements',
    'Copy as plain text',
  ],
  absent: [
    'What is needed, topic 10',
    'How to measure it, topic 10',
    'Who asked for it, topic 10',
  ],
  heading: 'What has nobody asked for yet?',
  text: "Write down how good your product has to be. Go through speed, uptime, security, privacy and six more topics. For each one, write what is needed, or why nothing is. The tool flags a need with no number, a number that's very hard to reach, and a topic nobody has looked at.",
  samples: 18,
});
const { check } = tool;

const QUESTIONS = [
  ['Speed', "How long can someone wait for a page before it's a problem?"],
  ['Load', 'How many people use it at the same time, on the busiest day?'],
  [
    'Uptime',
    'How long can it be down in a month, and when must it never be down?',
  ],
  [
    'Recovery',
    'When something breaks, how much work can you afford to lose, and how soon must it be working again?',
  ],
  [
    'Security',
    'Who is allowed to see or change what, and what happens after too many wrong passwords?',
  ],
  [
    'Privacy',
    'Which personal details do you keep, and when do you delete them?',
  ],
  [
    'Access for everyone',
    'Can people use it with a screen reader, with only a keyboard, or with large text?',
  ],
  [
    'Ease of use',
    'How quickly should someone new get the main thing done without help?',
  ],
  [
    'Devices',
    'Which phones, browsers and screen sizes does it have to work on?',
  ],
  [
    'Upkeep',
    'How soon must a bug be fixed, and who does it after the project ends?',
  ],
];
const IDS = [
  'speed',
  'load',
  'uptime',
  'recovery',
  'security',
  'privacy',
  'access',
  'ease',
  'devices',
  'upkeep',
];
const NEED = 'The page opens in 2 seconds';
const REASON = 'The board asked for it';
// Nothing is missing in it.
const good = (topic, parts = {}) => ({
  topic,
  needed: 'yes',
  need: NEED,
  measure: 'A test every week',
  who: 'Head librarian',
  ...parts,
});
// This row first, and after it a good one for each other topic.
const withRow = (row) => [
  row,
  ...IDS.filter((id) => id !== row.topic).map((id) => good(id)),
];

const startRows = (page, rows) => tool.start(page, [{ title: 'Mine', rows }]);
const topic = (page, number) => choice(page, `Topic, topic ${number}`);
const needed = (page, number) => choice(page, `Is it needed?, topic ${number}`);
async function type(page, number, label, text) {
  const box = tool.cell(page, number, label);
  await box.fill(text);
  await box.press('Tab');
}
const expectCallout = (page, message) =>
  expect(callout(page).getByText(message, { exact: true })).toBeVisible();
const pressCallout = (page, name) =>
  callout(page).getByRole('button', { name, exact: true }).click();
async function expectStatus(page, words) {
  await tool.showList(page);
  await expect(tool.entries(page)).toHaveText([`Mine${words}`]);
  await tool.open(page, 'Mine');
}
async function expectReady(page) {
  await expect(callout(page)).toHaveCount(0);
  await expectStatus(page, 'Ready');
}
const expectCounts = (page, words) =>
  expect(
    page.getByRole('list', { name: 'Counts' }).getByRole('listitem'),
  ).toHaveText(words);
const region = (page, name) => page.getByRole('region', { name, exact: true });
const toGoThrough = (page) => region(page, 'Go through the topics');
const found = (page) => region(page, 'What was found');
const requirements = (page) => region(page, 'The requirements');
const headings = (page) =>
  requirements(page).getByRole('heading', { level: 4 });
async function expectTopics(page, ids) {
  await expect(topic(page, ids.length + 1)).toHaveCount(0);
  for (const [index, id] of ids.entries()) {
    await expect(topic(page, index + 1)).toHaveValue(id);
  }
}

// How the parts are set apart is not in the spec, so spaces do not count.
const withoutSpaces = (text) => text.replace(/\s+/g, '');
// All that the list says: [[number, need, ...lines]].
const expectFound = (page, all) =>
  expect
    .poll(async () =>
      (await found(page).getByRole('listitem').allTextContents()).map(
        withoutSpaces,
      ),
    )
    .toEqual(all.map((parts) => withoutSpaces(parts.join(''))));

test('AC-1: the first product is made, open, and ready for its title', ({
  page,
}) => check.first(page));

test('AC-2: a new product goes to the top', ({ page }) => check.newOnTop(page));

test('AC-3: a deleted product comes back in its place', ({ page }) =>
  check.deleteItem(page));

test('AC-4: a copy is on top, and changes on its own', ({ page }) =>
  check.duplicate(page));

test('AC-5: a title stops at 80 characters, and is never empty', ({ page }) =>
  check.title(page));

test('AC-6: a new topic is at the end, ready to type in', async ({ page }) => {
  await startRows(page, [good('speed')]);
  await tool.addRow(page).click();
  await expect(topic(page, 2)).toBeFocused();
  await expect(topic(page, 2)).toHaveValue('');
  await expect(needed(page, 2)).toHaveValue('');
  await expect(topic(page, 1)).toHaveValue('speed');
  await expect(topic(page, 2).locator('option')).toHaveText([
    'Choose',
    ...QUESTIONS.map(([name]) => name),
    'Something else',
  ]);
  await expect(needed(page, 2).locator('option')).toHaveText([
    'Choose',
    'Yes',
    'No',
  ]);
  await topic(page, 2).selectOption({ label: 'Load' });
  await tool.expectSaved(page, '"topic":"load"');
});

test('AC-7: a deleted topic comes back in its place', async ({ page }) => {
  await startRows(page, [
    good('speed'),
    good('load', { need: '300 people', why: REASON }),
    good('uptime'),
  ]);
  await tool.rename(page, 'Same');
  const before = await tool.savedWork(page);
  await press(page, 'Delete topic 2');
  await expectTopics(page, ['speed', 'uptime']);
  await expect(status(page)).toContainText('Deleted.');
  await undo(page).click();
  await expectTopics(page, ['speed', 'load', 'uptime']);
  await expect(tool.cell(page, 2)).toHaveValue('300 people');
  expect(await tool.savedWork(page)).toEqual(before);
});

test('AC-8: rows from a spreadsheet are added at once, and Undo takes them away', async ({
  page,
}) => {
  await startRows(page, [good('speed')]);
  await press(page, 'Add several at once');
  await page
    .locator('[data-paste]')
    .fill(
      `Load\tYes\t300 people\tA test\tSales\t\nUpkeep\tNo\t\t\t\t${REASON}\n`,
    );
  await press(page, 'Add these topics');
  await expect(status(page)).toContainText('Added 2 topics.');
  await expectTopics(page, ['speed', 'load', 'upkeep']);
  await expect(needed(page, 2)).toHaveValue('yes');
  await expect(tool.cell(page, 2)).toHaveValue('300 people');
  await expect(tool.cell(page, 2, 'How to measure it')).toHaveValue('A test');
  await expect(tool.cell(page, 2, 'Who asked for it')).toHaveValue('Sales');
  await expect(needed(page, 3)).toHaveValue('no');
  await expect(tool.cell(page, 3, 'Reason')).toHaveValue(REASON);
  await undo(page).click();
  await expectTopics(page, ['speed']);
  await expect(tool.cell(page, 1)).toHaveValue(NEED);
});

test('AC-9: a pasted row that does not fit is named, and nothing is added', async ({
  page,
}) => {
  await startRows(page, []);
  await press(page, 'Add several at once');
  const text = `Speed\nLoad\tYes\t${'x'.repeat(201)}`;
  const box = page.locator('[data-paste]');
  await box.fill(text);
  await press(page, 'Add these topics');
  await expect(alert(page)).toContainText(
    'Line 2: "What is needed" is 201 characters. The limit is 200. Nothing was added.',
  );
  await expect(topic(page, 1)).toHaveCount(0);
  await expect(box).toHaveValue(text);
  await press(page, 'Cancel');
  await expect(box).toHaveCount(0);
});

test('AC-10: a product with 40 topics is full, and says so', ({ page }) =>
  check.full(page));

test('R8: without room for the topics, it says what to do', async ({
  page,
}) => {
  await startRows(
    page,
    Array.from({ length: 40 }, () => good('speed')),
  );
  await expect(toGoThrough(page)).toContainText('delete a few rows first');
  // Only the heading, which folds it.
  await expect(toGoThrough(page).getByRole('button')).toHaveText([
    'Go through the topics',
  ]);
});

test('R12: a need without a topic is counted', async ({ page }) => {
  await startRows(page, [good('speed'), good('')]);
  await expect(requirements(page)).toContainText('1 need has no topic yet');
});

test('AC-11: the ten topics are added at once, in order', async ({ page }) => {
  // The callout has a button with the same words, and does the same.
  for (const place of [toGoThrough, callout]) {
    await startRows(page, []);
    await expectCallout(
      page,
      'Go through ten topics that people often forget. For each one, say what is needed, or why nothing is.',
    );
    await place(page)
      .getByRole('button', { name: 'Add the 10 topics', exact: true })
      .click();
    await expect(needed(page, 1)).toBeFocused();
    await expectTopics(page, IDS);
    await expect(needed(page, 1)).toHaveValue('');
    await expect(tool.cell(page, 1)).toHaveValue('');
    await expectStatus(page, 'Decide what is needed');
  }
});

test('AC-12: the topics that are not there are shown, and added by one button', async ({
  page,
}) => {
  const there = IDS.filter((id) => !['load', 'access', 'upkeep'].includes(id));
  await startRows(
    page,
    there.map((id) => good(id)),
  );
  for (const [index, [name, question]] of QUESTIONS.entries()) {
    const words = toGoThrough(page).getByText(question);
    if (there.includes(IDS[index])) await expect(words).toHaveCount(0);
    else {
      await expect(words).toBeVisible();
      await expect(toGoThrough(page)).toContainText(name);
    }
  }
  await toGoThrough(page)
    .getByRole('button', { name: 'Add the other 3 topics', exact: true })
    .click();
  await expect(needed(page, 8)).toBeFocused();
  await expectTopics(page, [...there, 'load', 'access', 'upkeep']);
  await expect(toGoThrough(page)).toHaveCount(0);
});

test('AC-13: a topic that nobody looked at is asked for', async ({ page }) => {
  const there = IDS.filter((id) => id !== 'recovery');
  const rows = there.map((id) => good(id));
  for (const place of [callout, toGoThrough]) {
    await startRows(page, rows);
    await expectCallout(
      page,
      'Nobody has looked at recovery yet. When something breaks, how much work can you afford to lose, and how soon must it be working again?',
    );
    await expectStatus(page, 'Look at every topic');
    await place(page)
      .getByRole('button', { name: 'Add recovery', exact: true })
      .click();
    await expect(needed(page, 10)).toBeFocused();
    await expectTopics(page, [...there, 'recovery']);
    await expectStatus(page, 'Decide what is needed');
  }
});

test('AC-14: a row needs a topic, and then a choice', async ({ page }) => {
  await startRows(page, [good('speed'), {}]);
  await expectCallout(page, 'Row 2 has no topic. What is it about?');
  await expectStatus(page, 'Choose every topic');
  await pressCallout(page, 'Go to topic 2');
  await expect(topic(page, 2)).toBeFocused();
  for (const [name, message] of [
    [
      'Load',
      'Load: how many people use it at the same time, on the busiest day? If it doesn\'t matter here, choose "No" and say why.',
    ],
    [
      'Something else',
      'What does this product have to be good at? If it doesn\'t matter here, choose "No" and say why.',
    ],
  ]) {
    await topic(page, 2).selectOption({ label: name });
    await expectCallout(page, message);
    await expectStatus(page, 'Decide what is needed');
  }
  await pressCallout(page, 'Go to topic 2');
  await expect(needed(page, 2)).toBeFocused();
  // Both can go back to no choice.
  await needed(page, 2).selectOption({ label: 'Yes' });
  await expectStatus(page, 'Say what is needed');
  await needed(page, 2).selectOption({ label: 'Choose' });
  await expectStatus(page, 'Decide what is needed');
});

test('AC-15: a topic can be there twice, under one heading', async ({
  page,
}) => {
  await startRows(page, [
    ...withRow(good('speed')),
    good('speed', { need: 'The search takes 1 second', measure: '', why: '' }),
  ]);
  await type(page, 11, 'How to measure it', 'A stopwatch');
  await expectReady(page);
  await expectFound(page, []);
  await expect(headings(page).filter({ hasText: 'Speed' })).toHaveCount(1);
  await expect(requirements(page).getByRole('listitem').nth(1)).toHaveText(
    'The search takes 1 second. How to measure it: A stopwatch. Who asked for it: Head librarian.',
  );
});

test('AC-16: not needed is fine with a reason', async ({ page }) => {
  await startRows(page, withRow({ topic: 'speed' }));
  await needed(page, 1).selectOption({ label: 'No' });
  await expectCallout(page, "Why doesn't speed matter here? Someone will ask.");
  await expectStatus(page, "Say why it isn't needed");
  await pressCallout(page, 'Go to topic 1');
  await expect(tool.cell(page, 1, 'Reason')).toBeFocused();
  await type(page, 1, 'Reason', '   ');
  await expectStatus(page, "Say why it isn't needed");
  await type(page, 1, 'Reason', 'Only eight people use it');
  await expectReady(page);
});

test('AC-17: what is needed, how to measure it and who asked, one by one', async ({
  page,
}) => {
  await startRows(page, withRow({ topic: 'speed' }));
  await needed(page, 1).selectOption({ label: 'Yes' });
  for (const [label, words, message, text] of [
    [
      'What is needed',
      'Say what is needed',
      "Speed: how long can someone wait for a page before it's a problem?",
      NEED,
    ],
    [
      'How to measure it',
      'Say how to measure it',
      'How will you find out whether "The page opens in 2 seconds" is true?',
      'A test every week',
    ],
    [
      'Who asked for it',
      'Say who asked for it',
      'Who asked for "The page opens in 2 seconds"? If it was your own idea, check it with someone who needs it.',
      'Head librarian',
    ],
  ]) {
    await expectCallout(page, message);
    await expectStatus(page, words);
    await pressCallout(page, 'Go to topic 1');
    await expect(tool.cell(page, 1, label)).toBeFocused();
    await type(page, 1, label, text);
  }
  await expectReady(page);
});

test('AC-18: a need stays when it is no longer needed, but is not sent', async ({
  page,
}) => {
  await startRows(page, [good('speed'), good('load', { need: '300 people' })]);
  await expect(requirements(page)).toContainText(NEED);
  await needed(page, 1).selectOption({ label: 'No' });
  await expect(requirements(page)).not.toContainText(NEED);
  await expect(tool.cell(page, 1)).toHaveValue(NEED);
  await expect(tool.cell(page, 1, 'Who asked for it')).toHaveValue(
    'Head librarian',
  );
  await needed(page, 1).selectOption({ label: 'Yes' });
  await expect(requirements(page)).toContainText(NEED);
});

test('AC-19: a need has a number, or a word that can be tested', async ({
  page,
}) => {
  await startRows(page, withRow(good('speed', { need: '' })));
  for (const text of [
    'The page opens in two seconds',
    'Only managers see salaries',
  ]) {
    await type(page, 1, 'What is needed', 'The page opens fast');
    await expectCallout(
      page,
      '"The page opens fast" has no number, so it\'s hard to test. How much, how long or how many? If it doesn\'t need one, say why under "Reason".',
    );
    await expectStatus(page, 'Add a number');
    await type(page, 1, 'What is needed', text);
    await expectReady(page);
  }
  await type(page, 1, 'What is needed', 'The page opens fast');
  await pressCallout(page, 'Go to topic 1');
  await expect(tool.cell(page, 1)).toBeFocused();
});

test('AC-20: a number that is very hard to reach is named', async ({
  page,
}) => {
  for (const [id, text, words] of [
    ['uptime', '100 percent uptime', '100 percent'],
    ['uptime', 'It is up 99.999% of the year', '99.999%'],
    ['uptime', 'There is zero downtime', 'zero downtime'],
    ['speed', 'Results come instantly', 'instantly'],
  ]) {
    await startRows(page, withRow(good(id, { need: text })));
    await expectCallout(
      page,
      `"${words}" is very hard to reach, and it costs a lot. Does someone really need it? If so, say why under "Reason".`,
    );
    await expectFound(page, [[1, text, `"${words}" is very hard to reach.`]]);
    await expectStatus(page, 'Check the number');
  }
  await pressCallout(page, 'Go to topic 1');
  await expect(tool.cell(page, 1)).toBeFocused();
});

test('AC-21: what can be reached is not flagged', async ({ page }) => {
  for (const [id, need] of [
    ['access', '100 percent of the pages work with a keyboard'],
    ['uptime', 'It is up 99.9 percent of the month'],
  ]) {
    await startRows(page, withRow(good(id, { need })));
    await expectReady(page);
    await expectFound(page, []);
  }
});

const NONE = 'Every need can be tested, and no number looks out of reach.';

test('AC-22: a reason closes a finding, and its line stays', async ({
  page,
}) => {
  await startRows(page, [
    ...withRow(good('speed', { need: 'The page opens fast' })),
    good('uptime', { need: '100 percent uptime' }),
  ]);
  await expectCounts(page, ['11 topics', '11 needed', '2 to change']);
  await type(page, 1, 'Reason', '   ');
  await expectStatus(page, 'Add a number');
  await type(page, 1, 'Reason', REASON);
  await expectStatus(page, 'Check the number');
  await type(page, 11, 'Reason', 'It runs a hospital');
  await expectReady(page);
  await expectCounts(page, ['11 topics', '11 needed', '0 to change']);
  await expectFound(page, [
    [1, 'The page opens fast', "There's no number in it.", `Kept: ${REASON}`],
    [
      11,
      '100 percent uptime',
      '"100 percent" is very hard to reach.',
      'Kept: It runs a hospital',
    ],
  ]);
  await expect(found(page).getByText(NONE, { exact: true })).toHaveCount(0);
});

test('AC-23: what was found is under the table', async ({ page }) => {
  await startRows(page, [
    good('speed', { need: ' ' }),
    good('load', { need: 'It copes', needed: 'no' }),
    good('security', { need: 'It is safe' }),
  ]);
  await expectFound(page, [[3, 'It is safe', "There's no number in it."]]);
  // The spec has what the note says, not its exact words.
  for (const words of ['certain words', "isn't AI", 'can miss things']) {
    await expect(found(page)).toContainText(words);
  }
  await expect(found(page)).toContainText('can be wrong');
  await expect(found(page)).toContainText('"Reason"');
  await expect(found(page).getByText(NONE, { exact: true })).toHaveCount(0);

  await type(page, 3, 'What is needed', 'Only staff can change a book');
  await expect(found(page).getByText(NONE, { exact: true })).toBeVisible();
  await expect(found(page)).toContainText("isn't AI");
  await expectFound(page, []);

  // Now no topic that is needed has a need.
  await type(page, 3, 'What is needed', '  ');
  await expect(found(page)).toHaveCount(0);
});

test('AC-24: the requirements have needs, what is not needed and what nobody looked at', async ({
  page,
}) => {
  await startRows(page, [
    good('access', { need: 'Every page works with a keyboard' }),
    { topic: 'load', needed: 'no', why: 'Only eight people use it' },
    good('speed'),
    { topic: 'uptime' },
    good('other', { need: 'Nobody gets hurt in 10 years' }),
  ]);
  await expect(requirements(page)).toContainText('Mine');
  await expect(headings(page)).toHaveText([
    'Access for everyone',
    'Speed',
    'Something else',
    'Not needed',
    'Not looked at yet',
  ]);
  const rest =
    'How to measure it: A test every week. Who asked for it: Head librarian.';
  await expect(requirements(page).getByRole('listitem')).toHaveText([
    `Every page works with a keyboard. ${rest}`,
    `The page opens in 2 seconds. ${rest}`,
    `Nobody gets hurt in 10 years. ${rest}`,
    'Load: Only eight people use it.',
    // The spec doesn't say whether a "." comes after these.
    /^Uptime\.?$/,
    /^Recovery\.?$/,
    /^Security\.?$/,
    /^Privacy\.?$/,
    /^Ease of use\.?$/,
    /^Devices\.?$/,
    /^Upkeep\.?$/,
  ]);
});

test('AC-25: what is empty is not in the requirements, and neither are its words', async ({
  page,
}) => {
  await startRows(
    page,
    withRow(good('speed', { measure: ' ', who: '' })).map((row) =>
      row.topic === 'load' ? { topic: 'load', needed: 'yes' } : row,
    ),
  );
  const points = requirements(page).getByRole('listitem');
  await expect(points.first()).toHaveText('The page opens in 2 seconds.');
  // Load has no need, so it has no heading of its own.
  await expect(points).toHaveCount(10);
  await expect(headings(page).filter({ hasText: 'Load' })).toHaveCount(0);
  await expect(headings(page).last()).toHaveText('Still to write');
  await expect(points.last()).toHaveText('Load');
  for (const name of ['Not needed', 'Not looked at yet']) {
    await expect(requirements(page)).not.toContainText(name);
  }
  await type(page, 1, 'Who asked for it', 'Head librarian');
  await expect(points.first()).toHaveText(
    'The page opens in 2 seconds. Who asked for it: Head librarian.',
  );

  await startRows(page, [
    { topic: 'speed', needed: 'yes' },
    { topic: 'load', needed: 'no' },
  ]);
  await expect(topic(page, 2)).toBeVisible();
  await expect(requirements(page)).toHaveCount(0);
});

test('AC-26: the requirements are copied in two ways', async ({ page }) => {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  // Each topic is in the table, so nobody has to look at one yet.
  await startRows(page, [
    good('speed'),
    ...IDS.slice(1).map((id) => ({ topic: id, needed: 'no', why: 'Not ours' })),
  ]);
  const point =
    '- The page opens in 2 seconds. How to measure it: A test every week. Who asked for it: Head librarian.';
  const others = `- Load: Not ours.
- Uptime: Not ours.
- Recovery: Not ours.
- Security: Not ours.
- Privacy: Not ours.
- Access for everyone: Not ours.
- Ease of use: Not ours.
- Devices: Not ours.
- Upkeep: Not ours.`;
  expect(await copied(page, 'Copy requirements')).toBe(`# Mine

## Speed

${point}

## Not needed

${others}
`);
  // "Copied." can still be there from the first, so this waits for the text.
  await press(page, 'Copy as plain text');
  await expect.poll(async () => {
    const text = await page.evaluate(() => navigator.clipboard.readText());
    return text.replaceAll('\r\n', '\n').trimEnd();
  }).toBe(`Mine

Speed
${point}

Not needed
${others}`);
});

test('AC-27: a complete product is ready, with nothing to change', async ({
  page,
}) => {
  await startRows(page, withRow(good('speed', { who: '' })));
  await expectCounts(page, ['10 topics', '10 needed', '1 to change']);
  await type(page, 1, 'Who asked for it', 'Head librarian');
  await expectCounts(page, ['10 topics', '10 needed', '0 to change']);
  await expectReady(page);
});

test('AC-28: a refresh keeps the work and the open product', ({ page }) =>
  check.refresh(page));

test('AC-29: a failed save says so and keeps the work', ({ page }) =>
  check.failedSave(page));

test('AC-30: in two tabs, either version can be kept', ({ page }) =>
  check.twoTabs(page));

test('AC-31: work that cannot be read is kept until "Start again"', ({
  page,
}) => check.damaged(page));

test('AC-32: a ready product is copied as Markdown', ({ page }) =>
  check.markdown(page));

test('AC-33: the CSV has a row for each topic', ({ page }) => check.csv(page));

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

test('AC-46: Undo of an import goes away once an imported product is changed', ({
  page,
}) => check.undoGone(page));

test('AC-47: the copy and the skill hold the same text', ({ page }) =>
  check.copySkill(page));

test('AC-48: none of my text is in the instructions', ({ page }) =>
  check.noWorkInSkill(page));

test('AC-49: the instructions pasted into Import give one ready product', ({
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

test('AC-54: a product is made, copied and deleted by keyboard alone', async ({
  page,
}) => {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  const { keyboard } = page;
  const go = async (name) => {
    await page.getByRole('button', { name, exact: true }).focus();
    await keyboard.press('Enter');
  };
  await page.goto(tool.path);
  await go('Start your first product');
  await tool.title(page).focus();
  await keyboard.press('ControlOrMeta+a');
  await keyboard.type('Typed');
  await tool.addRow(page).focus();
  await keyboard.press('Enter');
  await expect(topic(page, 1)).toBeFocused();
  await typeChoice(page, 'Speed');
  await expect(topic(page, 1)).toHaveValue('speed');
  await go('Copy as Markdown');
  await expect(status(page)).toContainText('Copied.');
  await go('Delete topic 1');
  await expect(topic(page, 1)).toHaveCount(0);
  await page.waitForTimeout(200); // Nobody presses the next key sooner.
  await keyboard.press('ControlOrMeta+z');
  await expect(topic(page, 1)).toHaveValue('speed');
  await go('Delete product');
  await expect(
    page.getByRole('button', { name: 'Start your first product' }),
  ).toBeVisible();
  await page.waitForTimeout(200);
  await keyboard.press('Tab');
  await expect(undo(page)).toBeFocused();
  await keyboard.press('Enter');
  await expect(tool.title(page)).toHaveValue('Typed');
  await expect(topic(page, 1)).toHaveValue('speed');
});

test('AC-55: the page does not scroll sideways, also with long words', ({
  page,
}) => check.narrow(page));

test('AC-55: long words in what was found and the requirements do not widen the page', async ({
  page,
}) => {
  const long = 'x'.repeat(200);
  const row = { need: long, measure: long, who: 'x'.repeat(80), why: long };
  await startRows(page, [
    good('speed', row),
    { topic: 'load', needed: 'no', ...row },
  ]);
  await expect(found(page)).toContainText(`Kept: ${long}`);
  await expect(requirements(page)).toContainText(`Load: ${long}`);
  expect(await extraWidth(page)).toBeLessThanOrEqual(0);
});

test('AC-56: the samples show every status', ({ page }) => check.samples(page));

test('AC-57: changing a sample leaves my own products alone', ({ page }) =>
  check.ownApart(page));

test('a double click on "Delete" takes one topic away and adds none', async ({
  page,
}) => {
  await startRows(
    page,
    IDS.map((id) => good(id)),
  );
  const rows = page
    .getByRole('region', { name: 'Editor' })
    .locator('[data-row]');
  for (const place of [0, 4, 9]) {
    await expect(rows).toHaveCount(10);
    await page
      .getByRole('button', { name: `Delete topic ${place + 1}`, exact: true })
      .dblclick();
    await expect(rows).toHaveCount(9);
    await press(page, 'Undo');
  }
});
