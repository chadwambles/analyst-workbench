import { sheet } from '../src/tools/story-splitter/logic.js';
import { unfoldAll } from './reveal.js';
import { callout, choice, copied, field, press, toolFor } from './sheet.js';
import { expect, test } from './test.js';

// Every criterion in specs/story-splitter.md has a test here. What works the same
// in every tool of this kind is checked by sheet.js.

const GOOD = `## Order online

- **Who:** customer
- **What:** order online
- **Why:** I don't have to call

| Slice | Cut by | What it gives | For | Why it can stay | As a story |
| --- | --- | --- | --- | --- | --- |
| order one cake and pay at the bakery | Path | I can order at night |  |  | As a customer, I want to order one cake and pay at the bakery, so that I can order at night. |
| pay by card | Step | I don't need cash |  |  | As a customer, I want to pay by card, so that I don't need cash. |
`;

const tool = toolFor(sheet, {
  id: 'story-splitter',
  titleLabel: 'Name of the story',
  status: 'Finish the story',
  statuses: [
    'Finish the story',
    'Add a slice',
    'Name every slice',
    'Say it once',
    'Cut it another way',
    'Say what each one gives',
    'Say how you cut it',
    'Cut it again',
    'Ready',
  ],
  table: 'slices',
  label: 'Slice',
  other: { part: 'by', value: 'rule' },
  good: { title: 'Order online', text: GOOD },
  csv: {
    name: 'split-stories.csv',
    header:
      'title,who,what,why,row,slice,cut by,what it gives,for,why it can stay,as a story,missing,story number',
    items: [
      {
        title: 'Shop',
        who: 'customer',
        what: 'buy, online',
        why: 'I save time',
        rows: [
          { text: 'pay by card', by: 'step', gives: "I don't need cash" },
          { text: '=1+1' },
        ],
      },
    ],
    lines: [
      'Nothing in it,,,,,,,,,,,Finish the story,1',
      'Shop,customer,"buy, online",I save time,1,pay by card,Step,I don\'t need cash,,,"As a customer, I want to pay by card, so that I don\'t need cash.",Say what each one gives,2',
      'Shop,customer,"buy, online",I save time,2,\'=1+1,,,,,"As a customer, I want to =1+1, so that ...",Say what each one gives,2',
    ],
  },
  skill: 'split-story',
  mustSay: [
    'Never give me a slice that is only a layer.',
    'Say what each slice gives if it is the only one I build.',
    'Ask me which slice comes first.',
  ],
  example: { title: 'Book a repair', detail: '4 slices.' },
  stops: [
    'Who',
    'What',
    'Why',
    ...[1, 2].flatMap((slice) => [
      `Place, slice ${slice}`,
      `Slice, slice ${slice}`,
      `Cut by, slice ${slice}`,
      `What it gives, slice ${slice}`,
      `For, slice ${slice}`,
      `Why it can stay, slice ${slice}`,
      `Delete slice ${slice}`,
    ]),
    'Add a slice',
    'Add several at once',
    'Five ways to cut',
    'Five ways to cut, scrolls',
    'As stories',
    'Copy stories',
  ],
  absent: ['Why it can stay, slice 1', 'Why it can stay, slice 2'],
  heading: 'Cut a story that is too big',
  text: 'Write the big story, then cut it into slices that each do something for someone. The tool turns away slices that are only a layer, such as "build the database".',
  samples: 13,
});
const { check } = tool;

test('AC-1: the first story is made, open, and ready for its title', ({
  page,
}) => check.first(page));

test('AC-2: a new story goes to the top', ({ page }) => check.newOnTop(page));

test('AC-3: a deleted story comes back in its place', ({ page }) =>
  check.deleteItem(page));

test('AC-4: a copy is on top, and changes on its own', ({ page }) =>
  check.duplicate(page));

test('AC-5: a title stops at 80 characters, and is never empty', ({ page }) =>
  check.title(page));

test('AC-6: a new slice is at the end, ready to type in', ({ page }) =>
  check.addRow(page));

test('AC-7: a deleted slice comes back in its place', ({ page }) =>
  check.deleteRow(page));

test('AC-8: rows from a spreadsheet are added at once, and Undo takes them away', ({
  page,
}) => check.addSeveral(page));

test('AC-9: a pasted row that does not fit is named, and nothing is added', ({
  page,
}) => check.badSeveral(page));

test('AC-10: a story with 30 slices is full, and says so', ({ page }) =>
  check.full(page));

const CAKE = {
  text: 'order one cake and pay at the bakery',
  by: 'path',
  gives: 'I can order at night',
};
const CARD = { text: 'pay by card', by: 'step', gives: "I don't need cash" };
const CAKE_STORY =
  'As a customer, I want to order one cake and pay at the bakery, so that I can order at night.';
const CARD_STORY =
  "As a customer, I want to pay by card, so that I don't need cash.";

// The story called "Mine", with these slices. fields: who, what and why.
const startStory = (page, rows, fields = {}) =>
  tool.start(page, [
    {
      title: 'Mine',
      who: 'customer',
      what: 'order online',
      why: "I don't have to call",
      ...fields,
      rows,
    },
  ]);
const type = async (page, name, text) => {
  await field(page, name).fill(text);
  await field(page, name).press('Tab');
};
const expectCallout = (page, message) =>
  expect(callout(page).getByText(message, { exact: true })).toBeVisible();
const pressCallout = (page, name) =>
  callout(page).getByRole('button', { name, exact: true }).click();
async function expectStatus(page, status) {
  await tool.showList(page);
  await expect(tool.entries(page)).toHaveText([`Mine${status}`]);
  await tool.open(page, 'Mine');
}
async function expectReady(page) {
  await expect(callout(page)).toHaveCount(0);
  await expectStatus(page, 'Ready');
  await expect(callout(page)).toHaveCount(0);
}
const expectCounts = (page, words) =>
  expect(
    page.getByRole('list', { name: 'Counts' }).getByRole('listitem'),
  ).toHaveText(words);
const layer = (number, text) =>
  `Slice ${number}, "${text}", is a layer. Nobody can do anything with it yet. What could someone do first?`;

const QUESTIONS = [
  ['Path', 'What is the simplest way through, when nothing goes wrong?'],
  ['Rule', 'Which rule can wait, or be done by hand at first?'],
  ['Data', 'Which kind of thing comes first, and which kinds can wait?'],
  ['Role', 'Who is it worth the most to?'],
  ['Step', 'Which step already helps if the others stay as they are?'],
];
// found: for each way, the numbers of its slices, or "None yet". The spec
// doesn't say what is between two numbers.
const expectWays = (page, found) =>
  expect
    .poll(() =>
      page
        .getByRole('region', { name: 'Five ways to cut', exact: true })
        .getByRole('table', { name: 'Five ways to cut', exact: true })
        .locator('tbody tr')
        .evaluateAll((rows) =>
          rows.map((row) => {
            const [name, question, slices] = [
              ...row.querySelectorAll('th, td'),
            ].map((cell) => cell.textContent.trim());
            const numbers = slices.match(/\d+/g)?.map(Number);
            return [name, question, numbers ?? slices];
          }),
        ),
    )
    .toEqual(QUESTIONS.map((words, index) => [...words, found[index]]));

const asStories = (page) =>
  page.getByRole('region', { name: 'As stories', exact: true });
// The list as [[number, sentence]]. The number can be text or the list's own.
const expectStories = (page, stories) =>
  expect
    .poll(() =>
      asStories(page)
        .getByRole('listitem')
        .evaluateAll((items) =>
          items.map((item, index) => {
            const words = item.textContent.trim().replace(/\s+/g, ' ');
            const [, typed, sentence] = words.match(/^(?:(\d+)\. ?)?(.*)$/);
            return [Number(typed ?? (item.value || index + 1)), sentence];
          }),
        ),
    )
    .toEqual(stories);

test('AC-11: the callout goes to the first part of the story that is empty', async ({
  page,
}) => {
  await startStory(page, [CAKE, CARD], { who: '', what: '', why: '  ' });
  for (const [name, message, button, text] of [
    ['Who', 'Who is this story for?', 'Go to who', 'customer'],
    ['What', 'What do they want to do?', 'Go to what', 'order online'],
    [
      'Why',
      'Why do they want it? A slice can only be judged by that.',
      'Go to why',
      "I don't have to call",
    ],
  ]) {
    await expectCallout(page, message);
    await expectStatus(page, 'Finish the story');
    await pressCallout(page, button);
    await expect(field(page, name)).toBeFocused();
    await type(page, name, text);
  }
  await expectReady(page);
});

test('AC-12: without slices, the callout adds one', async ({ page }) => {
  await startStory(page, []);
  await expectCallout(
    page,
    'What is the smallest part that would already help someone?',
  );
  await expectStatus(page, 'Add a slice');
  await pressCallout(page, 'Add a slice');
  await expect(field(page, 'Slice, slice 1')).toBeFocused();
  await expect(field(page, 'Slice, slice 2')).toHaveCount(0);
  await expectCallout(
    page,
    'Slice 1 has no text. What can someone do with it?',
  );
  await expectStatus(page, 'Name every slice');
});

test('AC-13: a new slice says "Choose", and offers the five ways', async ({
  page,
}) => {
  await startStory(page, []);
  await tool.addRow(page).click();
  const by = choice(page, 'Cut by, slice 1');
  await expect(by.locator('option:checked')).toHaveText('Choose');
  await expect(by.locator('option')).toHaveText([
    'Choose',
    'Path',
    'Rule',
    'Data',
    'Role',
    'Step',
  ]);
  for (const label of ['Path', 'Rule', 'Data', 'Role', 'Step']) {
    await by.selectOption({ label });
    await expect(by.locator('option:checked')).toHaveText(label);
  }
});

test('AC-14: a slice that is only a layer is named', async ({ page }) => {
  await startStory(page, [CAKE, { ...CARD, text: 'build the database' }]);
  await expectCallout(page, layer(2, 'build the database'));
  await expectStatus(page, 'Cut it another way');
  await expect(
    page.getByText(
      'The tool finds layers with a list of words, not with AI. It can miss one or be wrong. To keep a slice anyway, say why it can stay.',
      { exact: true },
    ),
  ).toBeVisible();
  await pressCallout(page, 'Go to slice 2');
  await expect(field(page, 'Slice, slice 2')).toBeFocused();
  await type(page, 'Slice, slice 2', 'The API');
  await expectCallout(page, layer(2, 'The API'));
  await expectStatus(page, 'Cut it another way');
  await type(page, 'Slice, slice 2', 'pay by card');
  await expectReady(page);
});

test('AC-55: a layer with a reason counts as a story', async ({ page }) => {
  await startStory(page, [CAKE, { ...CARD, text: 'build the database' }]);
  await expectStories(page, [[1, CAKE_STORY]]);
  await type(page, 'Why it can stay, slice 2', '   ');
  await expectCallout(page, layer(2, 'build the database'));
  await type(page, 'Why it can stay, slice 2', 'Two teams wait for it');
  await expectReady(page);
  await expectStories(page, [
    [1, CAKE_STORY],
    [2, CARD_STORY.replace('pay by card', 'build the database')],
  ]);
  await page.reload();
  await expect(field(page, 'Why it can stay, slice 2')).toHaveValue(
    'Two teams wait for it',
  );
  await expectReady(page);
});

test('AC-56: work saved before a layer could stay opens with everything in it', async ({
  page,
}) => {
  await startStory(page, [CAKE, CARD]);
  await expectReady(page);
  const saveOld = () =>
    page.evaluate(() => {
      const key = 'aw:story-splitter:v1';
      const data = JSON.parse(localStorage.getItem(key));
      for (const { slices } of data.stories) {
        slices.forEach((slice) => delete slice.keep);
      }
      localStorage.setItem(key, JSON.stringify(data));
      return localStorage.getItem(key);
    });
  expect(await saveOld()).not.toContain('keep');
  await page.reload();
  await expectReady(page);
  await expectStories(page, [
    [1, CAKE_STORY],
    [2, CARD_STORY],
  ]);
  await expect(field(page, 'Why it can stay, slice 1')).toHaveCount(0);
  await expect(page.getByRole('alert')).toHaveCount(0);
});

test('AC-15: a slice that only sounds like a layer is fine', async ({
  page,
}) => {
  await startStory(page, [
    { ...CARD, text: 'make a table reservation' },
    { ...CARD, text: 'add a page to my album' },
    { ...CARD, text: 'see the status of the server' },
  ]);
  await expect(field(page, 'Slice, slice 3')).toHaveValue(
    'see the status of the server',
  );
  await expectReady(page);
});

test('AC-16: a slice has to say what it gives, and how it was cut', async ({
  page,
}) => {
  await startStory(page, [CAKE, { text: 'pay by card', gives: '  ' }]);
  await expectCallout(
    page,
    'What does someone get from slice 2 if it is the only one you build?',
  );
  await expectStatus(page, 'Say what each one gives');
  await pressCallout(page, 'Go to slice 2');
  await expect(field(page, 'What it gives, slice 2')).toBeFocused();
  await type(page, 'What it gives, slice 2', "I don't need cash");

  await expectCallout(
    page,
    'How did you cut slice 2: by path, rule, data, role or step?',
  );
  await expectStatus(page, 'Say how you cut it');
  await pressCallout(page, 'Go to slice 2');
  await expect(choice(page, 'Cut by, slice 2')).toBeFocused();
  await choice(page, 'Cut by, slice 2').selectOption({ label: 'Step' });
  await expectReady(page);
});

test('AC-17: two slices with the same text are named', async ({ page }) => {
  await startStory(page, [CARD, CAKE, { ...CARD, text: 'PAY by Card' }]);
  await expectCallout(
    page,
    'Slices 1 and 3 are the same. What is the difference?',
  );
  await expectStatus(page, 'Say it once');
  await pressCallout(page, 'Go to slice 3');
  await expect(field(page, 'Slice, slice 3')).toBeFocused();
  await type(page, 'Slice, slice 3', 'pay by phone');
  await expectReady(page);
});

test('AC-18: one slice is not a split, and two are', async ({ page }) => {
  await startStory(page, [CAKE]);
  await expectCallout(
    page,
    'One slice is not a split. What did you leave out of it? That is the next one.',
  );
  await expectStatus(page, 'Cut it again');
  await pressCallout(page, 'Add a slice');
  await expect(field(page, 'Slice, slice 2')).toBeFocused();
  await type(page, 'Slice, slice 2', 'pay by card');
  await choice(page, 'Cut by, slice 2').selectOption({ label: 'Step' });
  await type(page, 'What it gives, slice 2', "I don't need cash");
  await expectReady(page);
});

test('AC-19: a slice moves to the place I choose, and stays there', async ({
  page,
}) => {
  await startStory(page, [CAKE, CARD, { ...CARD, text: 'pay by phone' }]);
  const places = choice(page, 'Place, slice 3');
  await expect(places.locator('option')).toHaveText(['1', '2', '3']);
  await expect(places).toHaveValue('3');
  await places.selectOption('1');
  const expectOrder = async () => {
    for (const [index, text] of [
      'pay by phone',
      CAKE.text,
      CARD.text,
    ].entries()) {
      await expect(field(page, `Slice, slice ${index + 1}`)).toHaveValue(text);
      await expect(choice(page, `Place, slice ${index + 1}`)).toHaveValue(
        `${index + 1}`,
      );
    }
  };
  await expectOrder();
  await expect
    .poll(async () =>
      JSON.parse(await tool.savedText(page)).stories[0].slices.map(
        ({ text }) => text,
      ),
    )
    .toEqual(['pay by phone', CAKE.text, CARD.text]);
  await page.reload();
  await expectOrder();
});

test('AC-20: a new story shows the five questions, each with "None yet"', async ({
  page,
}) => {
  await page.goto(tool.path);
  await press(page, 'Start your first story');
  await expectWays(page, Array(5).fill('None yet'));
  await expectCounts(page, ['0 slices', '0 of 5 ways', '0 give nothing yet']);
});

test('AC-21: the table shows which slices were cut each way', async ({
  page,
}) => {
  await startStory(page, [CAKE, { ...CARD, by: 'role' }, { ...CARD, by: '' }]);
  await expectWays(page, [[1], 'None yet', 'None yet', [2], 'None yet']);
  await expectCounts(page, ['3 slices', '2 of 5 ways', '0 give nothing yet']);
  await choice(page, 'Cut by, slice 3').selectOption({ label: 'Path' });
  await expectWays(page, [[1, 3], 'None yet', 'None yet', [2], 'None yet']);
  await expectCounts(page, ['3 slices', '2 of 5 ways', '0 give nothing yet']);
  await type(page, 'What it gives, slice 3', '');
  await expectCounts(page, ['3 slices', '2 of 5 ways', '1 gives nothing yet']);
});

test('AC-22: a slice reads as a story', async ({ page }) => {
  await startStory(page, ['']);
  await expect(field(page, 'Slice, slice 1')).toHaveValue('');
  // Not there until a slice has text.
  await expect(asStories(page)).toHaveCount(0);
  await type(page, 'Slice, slice 1', 'pay by card');
  await expectStories(page, [
    [1, 'As a customer, I want to pay by card, so that ...'],
  ]);
  await type(page, 'What it gives, slice 1', "I don't need cash");
  await expectStories(page, [[1, CARD_STORY]]);
});

test('AC-23: no word or period is there twice', async ({ page }) => {
  await startStory(
    page,
    [CARD, '', { text: 'to see my hours.', gives: 'so that I can plan' }],
    { who: 'an employee' },
  );
  // A slice without text is left out, and the numbers are the places.
  await expectStories(page, [
    [1, "As an employee, I want to pay by card, so that I don't need cash."],
    [3, 'As an employee, I want to see my hours, so that I can plan.'],
  ]);
});

test('AC-24: the stories are copied as a numbered list', async ({ page }) => {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await startStory(page, [CAKE, CARD]);
  await expect(
    asStories(page).getByRole('button', { name: 'Copy stories', exact: true }),
  ).toBeVisible();
  const text = await copied(page, 'Copy stories');
  expect(text.trimEnd().split('\n')).toEqual([
    `1. ${CAKE_STORY}`,
    `2. ${CARD_STORY}`,
  ]);
});

test('AC-25: a refresh keeps the work and the open story', ({ page }) =>
  check.refresh(page));

test('AC-26: a failed save says so and keeps the work', ({ page }) =>
  check.failedSave(page));

test('AC-27: in two tabs, either version can be kept', ({ page }) =>
  check.twoTabs(page));

test('AC-28: work that cannot be read is kept until "Start again"', ({
  page,
}) => check.damaged(page));

test('AC-29: a ready story is copied as Markdown', ({ page }) =>
  check.markdown(page));

test('AC-30: the CSV has a row for each slice', ({ page }) => check.csv(page));

test('AC-31: a comma, a quote and a formula stay text in the CSV', ({ page }) =>
  check.csvCell(page));

test('AC-32: a restore asks first, and cancelling changes nothing', ({
  page,
}) => check.restore(page));

test('AC-33: a file that is not a backup changes nothing', ({ page }) =>
  check.badBackup(page));

test('AC-34: an exported CSV comes back with nothing lost', ({ page }) =>
  check.csvBack(page));

test('AC-35: copied Markdown can be pasted in', ({ page }) =>
  check.markdownBack(page));

test('AC-36: an import adds to the end, and Undo takes it all back', ({
  page,
}) => check.importAdds(page));

test('AC-37: cancelling adds nothing', ({ page }) => check.cancelImport(page));

test('AC-38: a file that cannot be used says why and adds nothing', ({
  page,
}) => check.wrongFile(page));

test('AC-39: one with a problem is named, and the good one is offered', ({
  page,
}) => check.oneBad(page));

test('AC-40: a file saved by Excel, in another order, is read correctly', ({
  page,
}) => check.excelFile(page));

test('AC-41: text with no column of its own is not lost silently', ({ page }) =>
  check.strayText(page));

test('AC-42: a note in pasted text is named', ({ page }) =>
  check.strayNote(page));

test('AC-43: Undo of an import goes away once an imported story is changed', ({
  page,
}) => check.undoGone(page));

test('AC-44: the copy and the skill hold the same text', ({ page }) =>
  check.copySkill(page));

test('AC-45: none of my text is in the instructions', ({ page }) =>
  check.noWorkInSkill(page));

test('AC-46: the instructions pasted into Import give one ready story', ({
  page,
}) => check.skillExample(page));

test('AC-47: the instructions say what the agent must not do', ({ page }) =>
  check.skillRules(page));

test('AC-48: a blocked copy says so and selects the text', ({ page }) =>
  check.blockedCopy(page));

test('AC-49: the zip holds one folder with a skill agents accept', ({ page }) =>
  check.zip(page));

test('AC-50: Tab reaches everything in the editor, in order, with a full ring', ({
  page,
}) => check.tabOrder(page));

test('AC-51: a story is made, copied and deleted by keyboard alone', ({
  page,
}) => check.keyboard(page));

test('AC-52: the page does not scroll sideways, also with long words', ({
  page,
}) => check.narrow(page));

test('AC-53: the samples show every status', ({ page }) => check.samples(page));

test('AC-54: changing a sample leaves my own stories alone', ({ page }) =>
  check.ownApart(page));

async function orderOf(page) {
  await unfoldAll(page);
  return page
    .getByRole('textbox', { name: /^Slice, slice/ })
    .evaluateAll((all) => all.map(({ value }) => value));
}

test('a place that was typed is kept when the page is refreshed at once', async ({
  page,
}) => {
  await startStory(page, [CAKE, CARD, { ...CARD, text: 'pay by phone' }]);
  await choice(page, 'Place, slice 3').focus();
  await page.keyboard.press('1');
  await expect(choice(page, 'Place, slice 3')).toHaveValue('1');
  await page.reload();
  await expect
    .poll(() => orderOf(page))
    .toEqual(['pay by phone', CAKE.text, CARD.text]);
});

test('a slice that moves far away stays in view', async ({ page }) => {
  await startStory(
    page,
    Array.from({ length: 30 }, (_, index) => ({
      ...CARD,
      text: `pay in way ${index + 1}`,
    })),
  );
  await choice(page, 'Place, slice 3').selectOption('30');
  await expect(field(page, 'Slice, slice 30')).toHaveValue('pay in way 3');
  await expect(choice(page, 'Place, slice 30')).toBeFocused();
  await expect(choice(page, 'Place, slice 30')).toBeInViewport({ ratio: 1 });
});

test('Delete works right after a place was typed', async ({ page }) => {
  await startStory(page, [CAKE, CARD, { ...CARD, text: 'pay by phone' }]);
  await choice(page, 'Place, slice 3').focus();
  await page.keyboard.press('1');
  await page
    .getByRole('button', { name: 'Delete slice 3' })
    .click({ delay: 100 });
  await expect.poll(() => orderOf(page)).toEqual([CAKE.text, CARD.text]);
});
