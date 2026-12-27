import { sheet } from '../src/tools/outcome-roadmap/logic.js';
import { typeChoice } from './keyboard.js';
import {
  callout,
  choice,
  copied,
  extraWidth,
  field,
  press,
  toolFor,
} from './sheet.js';
import { expect, test } from './test.js';

// Every criterion in specs/outcome-roadmap.md has a test here. What works the
// same in every tool of this kind is checked by sheet.js.

const GOOD = `## Bike store, this year

| What you will do | When | What it changes | How you will see it | Keep it because | Found |
| --- | --- | --- | --- | --- | --- |
| Send a message when a repair is ready | Now | People stop calling to ask | Calls about repairs go from 60 a week to 20 |  |  |
| Show open times online | Next | People pick their own time | Half of the repairs are booked online |  |  |
| Sell parts online | Later | People outside the city can buy from us | More orders from out of town | Too early for a number | No number |
`;

const tool = toolFor(sheet, {
  id: 'outcome-roadmap',
  titleLabel: 'Name of the roadmap',
  status: 'Add an item',
  statuses: [
    'Add an item',
    'Write every item',
    'Say when',
    'Say what it changes',
    'Say more than the feature',
    'Say how you will see it',
    'Add a number',
    'Take the date out',
    'Do less now',
    'Ready',
  ],
  table: 'items',
  label: 'What you will do',
  other: { part: 'result', value: 'People wait less' },
  good: { title: 'Bike store, this year', text: GOOD },
  csv: {
    name: 'roadmaps.csv',
    header:
      'roadmap,why so much now,row,what you will do,when,what it changes,how you will see it,keep it because,found,missing,roadmap number',
    items: [
      {
        title: 'Shop',
        much: 'We have two teams',
        rows: [
          {
            text: 'Order by phone, day and night',
            when: 'later',
            result: 'Launch it in June',
            seen: 'Happier customers',
          },
          {
            text: '007',
            when: 'now',
            result: 'People wait less',
            keep: '1.10',
          },
        ],
      },
    ],
    lines: [
      'Nothing in it,,,,,,,,,Add an item,1',
      'Shop,We have two teams,1,"Order by phone, day and night",Later,Launch it in June,Happier customers,,"Only a feature; No number; Date under later: ""June""",Say more than the feature,2',
      "Shop,We have two teams,2,'007,Now,People wait less,,'1.10,,Say more than the feature,2",
    ],
  },
  skill: 'write-outcome-roadmap',
  // The spec has the rules, not the exact words. SKILL.md has to use these.
  mustSay: [
    'Never make up a result or a number',
    'what changes for people',
    'Never put a date under later',
  ],
  // The example under "Exports" in the spec.
  example: { title: 'Bike store, this year', detail: '3 items.' },
  stops: [
    ...[1, 2, 3].flatMap((number) => [
      `What you will do, item ${number}`,
      `When, item ${number}`,
      `What it changes, item ${number}`,
      `How you will see it, item ${number}`,
      `Keep it because, item ${number}`,
      `Delete item ${number}`,
    ]),
    'Add an item',
    'Add several at once',
    'The roadmap',
    'Copy roadmap',
    'What was found',
  ],
  heading: 'What will be different for people?',
  text: 'List what you will do now, next and later, and what each item changes for people. The tool finds items that are only a feature, results without a number, and too much under "now".',
  samples: 13,
});
const { check } = tool;

test('AC-1: the first roadmap is made, open, and ready for its title', ({
  page,
}) => check.first(page));

test('AC-2: a new roadmap goes to the top', ({ page }) => check.newOnTop(page));

test('AC-3: a deleted roadmap comes back in its place', ({ page }) =>
  check.deleteItem(page));

test('AC-4: a copy is on top, and changes on its own', ({ page }) =>
  check.duplicate(page));

test('AC-5: a title stops at 80 characters, and is never empty', ({ page }) =>
  check.title(page));

test('AC-6: a new item is at the end, ready to type in', ({ page }) =>
  check.addRow(page));

test('AC-7: a deleted item comes back in its place', ({ page }) =>
  check.deleteRow(page));

test('AC-8: rows from a spreadsheet are added at once, and Undo takes them away', ({
  page,
}) => check.addSeveral(page));

test('AC-9: a pasted row that does not fit is named, and nothing is added', ({
  page,
}) => check.badSeveral(page));

test('AC-10: a roadmap with 50 items is full, and says so', ({ page }) =>
  check.full(page));

const NOT_AI = `This check looks for certain words. It isn't AI. It can miss things, and it can be wrong. If a finding is wrong, write why under "Keep it because".`;
const NOTHING =
  'No problems found. Ask the people it is for whether they want these results.';
const NO_NUMBER =
  'No number under "How you will see it". How many, or how much?';
const REASON = 'The board says so';
const PHONE = {
  text: 'Order by phone',
  when: 'now',
  result: 'People stop calling to ask',
  seen: 'Calls about late orders go from 40 a week to 10',
};
const ONLINE = {
  text: 'Show open times online',
  when: 'next',
  result: 'People pick their own time',
  seen: 'Half of the repairs are booked online',
};

const startItems = (page, ...rows) =>
  tool.start(page, [{ title: 'Mine', rows }]);
async function type(page, number, label, text) {
  await tool.cell(page, number, label).fill(text);
  await tool.cell(page, number, label).press('Tab');
}
const when = (page, number) => choice(page, `When, item ${number}`);
const why = (page) => field(page, 'Why so much now');
const expectCallout = (page, message) =>
  expect(callout(page).getByText(message, { exact: true })).toBeVisible();
async function expectStatus(page, status) {
  await tool.showList(page);
  await expect(tool.entries(page)).toHaveText([`Mine${status}`]);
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

const whatWasFound = (page) =>
  page.getByRole('region', { name: 'What was found', exact: true });
// All that the list says: [[number, what you will do, ...lines]]. How the parts
// are set apart is not in the spec, so spaces do not count.
const expectFound = (page, all) =>
  expect
    .poll(async () => {
      const texts = await whatWasFound(page)
        .getByRole('listitem')
        .allTextContents();
      return texts.map((text) =>
        text.replace(/\s+/g, '').replace(/^(?:Item)?(\d+)[.:]?/, '$1'),
      );
    })
    .toEqual(all.map((parts) => parts.join('').replace(/\s+/g, '')));
const date = (word) => `A date under later: "${word}". Can you promise it?`;

const theRoadmap = (page) =>
  page.getByRole('region', { name: 'The roadmap', exact: true });
const column = (page, name) =>
  theRoadmap(page).getByRole('group', { name, exact: true });

test('AC-11: an item needs a "When", and then what it changes', async ({
  page,
}) => {
  await startItems(page, ONLINE, { ...PHONE, when: '', result: '' });
  await expect(when(page, 2).locator('option')).toHaveText([
    'Choose',
    'Now',
    'Next',
    'Later',
  ]);
  await expectCallout(page, 'Is "Order by phone" for now, next or later?');
  await expectStatus(page, 'Say when');
  await press(page, 'Go to item 2');
  await expect(when(page, 2)).toBeFocused();
  await when(page, 2).selectOption({ label: 'Now' });

  await expectCallout(
    page,
    'What will be different for people once "Order by phone" is done?',
  );
  await expectStatus(page, 'Say what it changes');
  await press(page, 'Go to item 2');
  await expect(tool.cell(page, 2, 'What it changes')).toBeFocused();
  await type(page, 2, 'What it changes', PHONE.result);
  await expectReady(page);
});

test('AC-12: a result that is only a feature is named', async ({ page }) => {
  await startItems(page, { ...PHONE, result: 'Launch the app' });
  await expectCallout(
    page,
    'The result of "Order by phone" starts with "launch". That is the work, not the result. What changes for people when it is done?',
  );
  await expectStatus(page, 'Say more than the feature');
  await press(page, 'Go to item 1');
  await expect(tool.cell(page, 1, 'What it changes')).toBeFocused();
  await type(page, 1, 'What it changes', 'People stop calling to ask');
  await expectReady(page);
});

test('AC-13: the item again, or "is live", is only a feature', async ({
  page,
}) => {
  await startItems(page, { ...PHONE, result: 'order by phone.' });
  await expectCallout(
    page,
    'The result of "Order by phone" just repeats the item. What changes for people when it is done?',
  );
  await expectStatus(page, 'Say more than the feature');
  await expectFound(page, [
    [1, PHONE.text, 'Only a feature. It just repeats the item.'],
  ]);
  await type(page, 1, 'What it changes', 'The new app is live');
  await expect(callout(page)).toContainText('"is live"');
  await expectStatus(page, 'Say more than the feature');
});

test('AC-14: an item needs a way to see it', async ({ page }) => {
  await startItems(page, { ...PHONE, seen: '' });
  await expectCallout(page, 'How will you see that "Order by phone" worked?');
  await expectStatus(page, 'Say how you will see it');
  await press(page, 'Go to item 1');
  await expect(tool.cell(page, 1, 'How you will see it')).toBeFocused();
});

test('AC-15: a way to see it needs a number', async ({ page }) => {
  await startItems(page, { ...PHONE, seen: 'Happier customers' });
  await expectCallout(
    page,
    'To see if "Order by phone" worked, you wrote "Happier customers". How many, or how much?',
  );
  await expectStatus(page, 'Add a number');
  await press(page, 'Go to item 1');
  await expect(tool.cell(page, 1, 'How you will see it')).toBeFocused();
  await type(page, 1, 'How you will see it', 'Half of the customers come back');
  await expectReady(page);
});

test('AC-16: a date under "Later" is named, and under "Next" it is fine', async ({
  page,
}) => {
  await startItems(page, {
    ...PHONE,
    when: 'later',
    result: 'People can call us in June',
  });
  await expectCallout(
    page,
    '"Order by phone" is for later, and it says "June". Take it out, or say why it can stay under "Keep it because".',
  );
  await expectStatus(page, 'Take the date out');
  await press(page, 'Go to item 1');
  await expect(tool.cell(page, 1, 'What it changes')).toBeFocused();
  await when(page, 1).selectOption({ label: 'Next' });
  await expectReady(page);
});

test('AC-17: "may" is not always a month', async ({ page }) => {
  await startItems(page, {
    ...PHONE,
    when: 'later',
    result: 'People may pay later',
  });
  await expectReady(page);
});

test('AC-18: with a reason a finding no longer counts, and still shows', async ({
  page,
}) => {
  await startItems(
    page,
    { ...ONLINE, seen: 'Happier customers' },
    { ...PHONE, when: 'later', text: 'Order by phone in June' },
  );
  await expectCounts(page, ['0 now', '1 next', '1 later', '2 to change']);
  await type(page, 1, 'Keep it because', '   ');
  await expectCounts(page, ['0 now', '1 next', '1 later', '2 to change']);
  await type(page, 1, 'Keep it because', REASON);
  await expectCounts(page, ['0 now', '1 next', '1 later', '1 to change']);
  await type(page, 2, 'Keep it because', REASON);
  await expectCounts(page, ['0 now', '1 next', '1 later', '0 to change']);
  await expectReady(page);
  await expectFound(page, [
    [1, ONLINE.text, NO_NUMBER, `Kept: ${REASON}`],
    [2, 'Order by phone in June', date('June'), `Kept: ${REASON}`],
  ]);
});

test('AC-19: a reason does not stand in for the result', async ({ page }) => {
  await startItems(page, { ...PHONE, result: '', keep: REASON });
  await expectCallout(
    page,
    'What will be different for people once "Order by phone" is done?',
  );
  await expectStatus(page, 'Say what it changes');
});

const NOW = [1, 2, 3, 4].map((number) => ({
  ...PHONE,
  text: `Open shop ${number}`,
}));

test('AC-20, AC-21: four items under "Now" need a reason', async ({ page }) => {
  await startItems(page, ...NOW);
  await expectCallout(
    page,
    'You have 4 things under "Now". Move some to "Next", or say why there are so many.',
  );
  await expectStatus(page, 'Do less now');
  await expect(why(page)).toBeVisible();
  await press(page, 'Go to the reason');
  await expect(why(page)).toBeFocused();
  await why(page).fill('We have two teams');
  await why(page).press('Tab');
  await expectCounts(page, ['4 now', '0 next', '0 later', '0 to change']);
  await expectReady(page);
});

test('AC-21, AC-22: with three under "Now" no reason is asked for', async ({
  page,
}) => {
  await startItems(page, ...NOW);
  await expect(why(page)).toBeVisible();
  // Also after a look at the empty field.
  await press(page, 'Go to the reason');
  await expect(why(page)).toBeFocused();
  await when(page, 4).focus();
  await when(page, 4).selectOption({ label: 'Next' });
  await expect(why(page)).toHaveCount(0);
  await expectCounts(page, ['3 now', '1 next', '0 later', '0 to change']);
  await expectReady(page);
});

test('R11: a reason that is there still shows with three under "Now"', async ({
  page,
}) => {
  await tool.start(page, [
    { title: 'Mine', much: 'We have two teams', rows: NOW.slice(0, 3) },
  ]);
  await expect(why(page)).toHaveValue('We have two teams');
});

test('AC-23: each item is in its column, with its result and how you will see it', async ({
  page,
}) => {
  const later = { ...PHONE, when: 'later', text: 'Sell parts', seen: '' };
  await startItems(page, later, ONLINE, PHONE);
  for (const [name, own, others] of [
    ['Now', PHONE, [ONLINE, later]],
    ['Next', ONLINE, [PHONE, later]],
    ['Later', later, [PHONE, ONLINE]],
  ]) {
    const part = column(page, name);
    await expect(part.getByText(own.text, { exact: true })).toBeVisible();
    await expect(part.getByText(own.result, { exact: true })).toBeVisible();
    if (own.seen) await expect(part).toContainText(`You will see: ${own.seen}`);
    else await expect(part).not.toContainText('You will see:');
    for (const { text } of others) await expect(part).not.toContainText(text);
    await expect(part).not.toContainText('Nothing yet');
  }
  await when(page, 2).selectOption({ label: 'Now' });
  await expect(
    column(page, 'Next').getByText('Nothing yet', { exact: true }),
  ).toBeVisible();
  // In the order of the table.
  await expect(column(page, 'Now')).toContainText(
    /Show open times online.*Order by phone/s,
  );
});

test('R13: the columns are side by side from 700px, and below each other under that', async ({
  page,
}) => {
  const { height } = page.viewportSize();
  await page.setViewportSize({ width: 700, height });
  await startItems(page, PHONE, ONLINE);
  // Whether each column starts below the end of the one before it.
  const areBelow = async () => {
    const boxes = [];
    for (const name of ['Now', 'Next', 'Later']) {
      boxes.push(await column(page, name).boundingBox());
    }
    return boxes
      .slice(1)
      .map((box, index) => box.y >= boxes[index].y + boxes[index].height);
  };
  await expect(column(page, 'Later')).toBeVisible();
  await expect.poll(areBelow).toEqual([false, false]);
  await page.setViewportSize({ width: 699, height });
  await expect.poll(areBelow).toEqual([true, true]);
});

test('AC-24: an item without a "When" is named under the roadmap', async ({
  page,
}) => {
  await startItems(page, { ...PHONE, when: '' }, ONLINE, {
    ...PHONE,
    text: '',
  });
  const line = (words) => theRoadmap(page).getByText(words, { exact: true });
  await expect(
    line('Items not on it yet: 1, 3. Say what you will do and when.'),
  ).toBeVisible();
  await when(page, 1).selectOption({ label: 'Now' });
  await expect(
    line('Items not on it yet: 3. Say what you will do and when.'),
  ).toBeVisible();
  await type(page, 3, 'What you will do', 'Ring the bell');
  await expect(theRoadmap(page)).not.toContainText('Items not on it yet');
});

test('R13: the roadmap is there once an item has a text and a "When"', async ({
  page,
}) => {
  await startItems(page, { text: 'Order by phone' });
  await expect(tool.cell(page, 1)).toBeVisible();
  await expect(theRoadmap(page)).toHaveCount(0);
  await when(page, 1).selectOption({ label: 'Later' });
  await expect(column(page, 'Later')).toContainText('Order by phone');
});

test('AC-25: the roadmap is copied with a heading for each column that has items', async ({
  page,
}) => {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await startItems(page, { ...ONLINE, when: 'later' }, PHONE);
  const text = await copied(page, 'Copy roadmap');
  // Empty lines make no difference to what it says.
  const lines = text.split('\n').map((line) => line.trimEnd());
  expect(lines.filter(Boolean)).toEqual([
    '# Mine',
    '## Now',
    '- **Order by phone**',
    '  People stop calling to ask',
    '  You will see: Calls about late orders go from 40 a week to 10',
    '## Later',
    '- **Show open times online**',
    '  People pick their own time',
    '  You will see: Half of the repairs are booked online',
  ]);
});

test('AC-26: two kinds of finding have a line each, with its question', async ({
  page,
}) => {
  await startItems(page, PHONE, {
    ...ONLINE,
    result: 'Launch the app',
    seen: 'Happier customers',
  });
  await expectFound(page, [
    [
      2,
      ONLINE.text,
      'Only a feature: "launch". What changes for people?',
      NO_NUMBER,
    ],
  ]);
});

test('AC-27: when nothing is found it says so, and always that it is not AI', async ({
  page,
}) => {
  const part = whatWasFound(page);
  await startItems(page, { ...PHONE, result: ' ', seen: '' });
  await expect(tool.cell(page, 1)).toBeVisible();
  await expect(part).toHaveCount(0);

  await type(page, 1, 'How you will see it', PHONE.seen);
  await expect(part.getByText(NOTHING, { exact: true })).toBeVisible();
  await expect(part.getByText(NOT_AI, { exact: true })).toBeVisible();

  await type(page, 1, 'How you will see it', 'Happier customers');
  await expectFound(page, [[1, PHONE.text, NO_NUMBER]]);
  await expect(part.getByText(NOTHING, { exact: true })).toHaveCount(0);
  await expect(part.getByText(NOT_AI, { exact: true })).toBeVisible();
});

test('AC-28: a refresh keeps the work and the open roadmap', ({ page }) =>
  check.refresh(page));

test('AC-29: a failed save says so and keeps the work', ({ page }) =>
  check.failedSave(page));

test('AC-30: in two tabs, either version can be kept', ({ page }) =>
  check.twoTabs(page));

test('AC-31: work that cannot be read is kept until "Start again"', ({
  page,
}) => check.damaged(page));

test('AC-32: a ready roadmap is copied as Markdown', ({ page }) =>
  check.markdown(page));

test('AC-33: the CSV has a row for each item', ({ page }) => check.csv(page));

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

test('AC-46: Undo of an import goes away once an imported roadmap is changed', ({
  page,
}) => check.undoGone(page));

test('AC-47: the copy and the skill hold the same text', ({ page }) =>
  check.copySkill(page));

test('AC-48: none of my text is in the instructions', ({ page }) =>
  check.noWorkInSkill(page));

test('AC-49: the instructions pasted into Import give one ready roadmap', ({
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

test('AC-54: a roadmap is made, copied and deleted by keyboard alone', ({
  page,
}) => check.keyboard(page));

test('AC-55: the page does not scroll sideways, also with long words', ({
  page,
}) => check.narrow(page));

test('AC-56: the samples show every status', ({ page }) => check.samples(page));

test('AC-57: changing a sample leaves my own roadmaps alone', ({ page }) =>
  check.ownApart(page));

test('AC-53: "When" can be chosen by keyboard', async ({ page }) => {
  await startItems(page, { ...PHONE, when: '' });
  await when(page, 1).focus();
  await typeChoice(page, 'Later');
  await page.keyboard.press('Tab');
  await expect(when(page, 1).locator('option:checked')).toHaveText('Later');
  await expectReady(page);
});

test('AC-55: long words in the roadmap and what was found do not widen the page', async ({
  page,
}) => {
  const long = 'x'.repeat(200);
  const item = { text: long, result: long, seen: long, keep: long };
  await tool.start(page, [
    {
      title: 'Mine',
      much: long,
      rows: ['now', 'next', 'later'].map((name) => ({ ...item, when: name })),
    },
  ]);
  await expect(whatWasFound(page)).toContainText(`Kept: ${long}`);
  await expect(column(page, 'Later')).toContainText(`You will see: ${long}`);
  expect(await extraWidth(page)).toBeLessThanOrEqual(0);
});
