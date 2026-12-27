import { sheet } from '../src/tools/use-case-writer/logic.js';
import {
  caseOf,
  GIFT,
  GIFT_COPY,
  GIFT_PLAIN,
  GIFT_TEXT,
  DECLINED,
} from '../src/tools/use-case-writer/testCase.js';
import {
  callout,
  choice,
  copied,
  field,
  press,
  toolFor,
  undo,
} from './sheet.js';
import { expect, test } from './test.js';

// Every criterion in specs/use-case-writer.md has a test here. What works the same
// in every tool of this kind is checked by sheet.js.

const tool = toolFor(sheet, {
  id: 'use-case-writer',
  titleLabel: 'Name of the use case',
  status: 'Say who it is for',
  statuses: [
    'Say who it is for',
    'Name the goal',
    'Add a step',
    'Write every step',
    'Say who does it',
    'Leave the screen out',
    'Add a path',
    'Say what else can happen',
    'Say at which step',
    'Say what happens then',
    'Say where it goes',
    'Say what is true after',
    'Ready',
  ],
  table: 'steps',
  label: 'What happens',
  other: { part: 'who', value: 'Customer' },
  good: { title: GIFT.title, text: GIFT_TEXT },
  csv: {
    name: 'use-cases.csv',
    header:
      'use case,who,what they want,what has to be true first,what is true after,why nothing else can happen,row,what happens,who does it,keep it because,what else can happen,at step,what happens then,after that,back to step,found,missing,use case number',
    items: [
      caseOf(
        { title: 'Shop', goal: 'Buy, and go home', after: 'It is paid' },
        ['Presses "Pay"', { text: '007', who: 'Shop' }],
        [{ ...DECLINED, step: 1, then: 'Asks again, once' }],
      ),
    ],
    lines: [
      'Nothing in it,,,,,,,,,,,,,,,,Say who it is for,1',
      'Shop,Customer,"Buy, and go home",,It is paid,,step 1,"Presses ""Pay""",Customer,,,,,,,"Screen detail: ""Presses""",Leave the screen out,2',
      // The apostrophe keeps Excel from reading a number.
      `Shop,Customer,"Buy, and go home",,It is paid,,step 2,'007,Shop,,,,,,,,Leave the screen out,2`,
      `Shop,Customer,"Buy, and go home",,It is paid,,path 1,,,,The card is declined,"'1. Presses ""Pay""","Asks again, once",Goes back to a step,'2. 007,,Leave the screen out,2`,
    ],
  },
  skill: 'write-use-case',
  // The spec has the rules, not the exact words. SKILL.md has to use these.
  mustSay: [
    'Never make up a step or a rule',
    'what else can happen',
    'buttons and screens',
  ],
  // The example under "Exports" in the spec.
  example: { title: GIFT.title, detail: '4 steps, 2 paths.' },
  stops: [
    'Who',
    'What they want',
    'What has to be true first',
    'What is true after',
    'Why nothing else can happen',
    ...[1, 2, 3, 4].flatMap((number) => [
      `Place, step ${number}`,
      `What happens, step ${number}`,
      `Who does it, step ${number}`,
      `Keep it because, step ${number}`,
      `Delete step ${number}`,
    ]),
    'Add a step',
    'Add several at once, steps',
    ...[1, 2].flatMap((number) => [
      `What else can happen, path ${number}`,
      `At step, path ${number}`,
      `What happens then, path ${number}`,
      `After that, path ${number}`,
      `Back to step, path ${number}`,
      `Delete path ${number}`,
    ]),
    'Add a path',
    'Add several at once, paths',
    'What was found',
    'The use case',
    'Copy use case',
    'Copy as plain text',
  ],
  absent: ['Why nothing else can happen', 'Back to step, path 2'],
  heading: 'How does someone get it done, and what else can happen?',
  text: "Write how one person gets one thing done, step by step. Then go back over the steps and write what else can happen. The tool flags steps that don't say who does them, screen details, and paths that go nowhere.",
  samples: 16,
});
const { check } = tool;

test('AC-1: the first use case is made, open, and ready for its title', ({
  page,
}) => check.first(page));

test('AC-2: a new use case goes to the top', ({ page }) =>
  check.newOnTop(page));

test('AC-3: a deleted use case comes back in its place', ({ page }) =>
  check.deleteItem(page));

test('AC-4: a copy is on top, and changes on its own', ({ page }) =>
  check.duplicate(page));

test('AC-5: a title stops at 80 characters, and is never empty', ({ page }) =>
  check.title(page));

test('AC-6: a new step is at the end, ready to type in', ({ page }) =>
  check.addRow(page));

test('AC-7: a deleted step comes back in its place', ({ page }) =>
  check.deleteRow(page));

test('AC-8: rows from a spreadsheet are added at once, and Undo takes them away', ({
  page,
}) => check.addSeveral(page));

test('AC-9: a pasted row that does not fit is named, and nothing is added', ({
  page,
}) => check.badSeveral(page));

test('AC-10: a use case with 50 steps is full, and says so', ({ page }) =>
  check.full(page));

const FINE = 'Chooses a gift';
const REASON = 'The scanner has only this one button';
const NOTHING = 'No screen details found.';
const NOT_AI =
  'This check looks for certain words. It isn\'t AI. It can miss things, and it can be wrong. If a finding is wrong, write why under "Keep it because".';
const ADD_PATH =
  'What else can happen along the way? Go through the steps and ask of each: what could happen instead?';

// Opens a use case called "Mine". See caseOf in testCase.js.
const startCase = (page, ...parts) => tool.start(page, [caseOf(...parts)]);
async function type(page, name, text) {
  await field(page, name).fill(text);
  await field(page, name).press('Tab');
}
const choose = (page, name, label) =>
  choice(page, name).selectOption({ label });
// What a dropdown says now.
const expectChosen = (page, name, words) =>
  expect(choice(page, name).locator('option:checked')).toHaveText(words);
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
}
const expectCounts = (page, words) =>
  expect(
    page.getByRole('list', { name: 'Counts' }).getByRole('listitem'),
  ).toHaveText(words);

const region = (page, name) => page.getByRole('region', { name, exact: true });
const whatWasFound = (page) => region(page, 'What was found');
// All that the list says: [[number, step, ...lines]]. How the parts are set apart
// is not in the spec, so spaces do not count.
const expectFound = (page, all) =>
  expect
    .poll(async () => {
      const texts = await whatWasFound(page)
        .getByRole('listitem')
        .allTextContents();
      return texts.map((text) => text.replace(/\s+/g, ''));
    })
    .toEqual(all.map((parts) => parts.join('').replace(/\s+/g, '')));
const detail = (words) =>
  `Screen detail: "${words}". What does this step get done?`;

test('AC-11: without somebody and then a goal, the callout goes to it', async ({
  page,
}) => {
  await startCase(page, { who: '   ', goal: '' });
  await expectCallout(page, 'Who wants to get something done?');
  await expectStatus(page, 'Say who it is for');
  await pressCallout(page, 'Go to who');
  await expect(field(page, 'Who')).toBeFocused();
  await type(page, 'Who', 'Customer');

  await expectCallout(page, 'What does this person want to get done?');
  await expectStatus(page, 'Name the goal');
  await pressCallout(page, 'Go to the goal');
  await expect(field(page, 'What they want')).toBeFocused();
  await type(page, 'What they want', 'Send a gift');
  await expectReady(page);
});

test('AC-12: a step needs text, and then somebody who does it', async ({
  page,
}) => {
  await startCase(page, {}, [FINE, { text: '   ', who: '' }]);
  await expectCallout(page, 'Step 2 has no text. What happens?');
  await expectStatus(page, 'Write every step');
  await pressCallout(page, 'Go to step 2');
  await expect(tool.cell(page, 2)).toBeFocused();
  await type(page, 'What happens, step 2', 'Pays');

  await expectCallout(page, 'Who does step 2: a person, or the system?');
  await expectStatus(page, 'Say who does it');
  await pressCallout(page, 'Go to step 2');
  await expect(field(page, 'Who does it, step 2')).toBeFocused();
  await type(page, 'Who does it, step 2', 'Customer');
  await expectReady(page);
});

test('AC-13: the callout names the first screen detail', async ({ page }) => {
  await startCase(page, {}, [FINE, 'Clicks the blue button']);
  await expectCallout(
    page,
    'Step 2 says "Clicks". What does this step get done, no matter what the screen looks like?',
  );
  await expectStatus(page, 'Leave the screen out');
  await pressCallout(page, 'Go to step 2');
  await expect(tool.cell(page, 2)).toBeFocused();
});

test('AC-14: only whole words are screen details', async ({ page }) => {
  await startCase(page, {}, [FINE, 'Reads the homepage']);
  await expect(whatWasFound(page)).toContainText(NOTHING);
  await expectReady(page);
});

test('AC-15: with a reason a screen detail no longer counts, and still shows', async ({
  page,
}) => {
  await startCase(page, {}, ['Finds the button', 'Pays']);
  await expectCounts(page, ['2 steps', '1 other path', '1 to change']);
  await type(page, 'Keep it because, step 1', REASON);
  await expectCounts(page, ['2 steps', '1 other path', '0 to change']);
  await expectFound(page, [
    [1, 'Finds the button', detail('button'), `Kept: ${REASON}`],
  ]);
  await expectReady(page);
});

test('AC-16: without other paths, the callout adds one', async ({ page }) => {
  await startCase(page, {}, [FINE, 'Pays'], []);
  await expectCallout(page, ADD_PATH);
  await expectStatus(page, 'Add a path');
  await pressCallout(page, 'Add a path');
  await expect(field(page, 'What else can happen, path 1')).toBeFocused();
  await expect(field(page, 'What else can happen, path 2')).toHaveCount(0);
  await expectCallout(page, "Path 1 doesn't say what else can happen.");
  await expectStatus(page, 'Say what else can happen');
});

test('AC-17: a reason why nothing else can happen is enough', async ({
  page,
}) => {
  await startCase(page, {}, [FINE], []);
  await expectCallout(page, ADD_PATH);
  await type(page, 'Why nothing else can happen', '   ');
  await expectCallout(page, ADD_PATH);
  await type(page, 'Why nothing else can happen', 'It always works');
  await expectReady(page);
});

test('AC-18: a path needs a step, and then what happens', async ({ page }) => {
  await startCase(page, {}, undefined, [{ ...DECLINED, step: 0, then: '' }]);
  await expectCallout(
    page,
    'At which step does this happen: "The card is declined"?',
  );
  await expectStatus(page, 'Say at which step');
  await pressCallout(page, 'Go to path 1');
  await expect(choice(page, 'At step, path 1')).toBeFocused();
  await choose(page, 'At step, path 1', '2. Pays');

  await expectCallout(page, 'What happens after this: "The card is declined"?');
  await expectStatus(page, 'Say what happens then');
  await pressCallout(page, 'Go to path 1');
  await expect(field(page, 'What happens then, path 1')).toBeFocused();
  await type(page, 'What happens then, path 1', 'The shop waits');
  await expectReady(page);
});

test('AC-19: a path goes back to a step, or ends there', async ({ page }) => {
  await startCase(page, {}, undefined, [{ ...DECLINED, ends: '', back: 0 }]);
  const afterThat = choice(page, 'After that, path 1');
  const backTo = choice(page, 'Back to step, path 1');
  await expectCallout(
    page,
    'Where does path 1 go after that? Back to a step, or does it end there?',
  );
  await pressCallout(page, 'Go to path 1');
  await expect(afterThat).toBeFocused();
  await choose(page, 'After that, path 1', 'Goes back to a step');

  await expectCallout(page, 'Path 1 goes back. To which step?');
  await expectStatus(page, 'Say where it goes');
  await pressCallout(page, 'Go to path 1');
  await expect(backTo).toBeFocused();
  await expect(backTo.locator('option')).toHaveText([
    'Choose',
    `1. ${FINE}`,
    '2. Pays',
  ]);
  await choose(page, 'After that, path 1', 'It ends there');
  await afterThat.focus();
  await expect(backTo).toHaveCount(0);
  await expectReady(page);
  await choose(page, 'After that, path 1', 'Goes back to a step');
  await expectStatus(page, 'Say where it goes');
  await choose(page, 'Back to step, path 1', '2. Pays');
  await expectReady(page);
});

test('AC-20: a deleted step empties its path, and Undo brings back both', async ({
  page,
}) => {
  await startCase(page);
  await press(page, 'Delete step 2');
  await expect(tool.cell(page, 2)).toHaveCount(0);
  await expect(choice(page, 'At step, path 1')).toHaveValue('');
  await expect(choice(page, 'Back to step, path 1')).toHaveValue('');
  await expectCallout(
    page,
    'At which step does this happen: "The card is declined"?',
  );
  await undo(page).click();
  await expect(tool.cell(page, 2)).toHaveValue('Pays');
  await expectChosen(page, 'At step, path 1', '2. Pays');
  await expectChosen(page, 'Back to step, path 1', '2. Pays');
  await expect(callout(page)).toHaveCount(0);
});

test('AC-21: each step with a screen detail shows with its number', async ({
  page,
}) => {
  await startCase(page, {}, ['Opens the MENU', 'Pays', 'Finds the button']);
  await expectFound(page, [
    [1, 'Opens the MENU', detail('MENU')],
    [3, 'Finds the button', detail('button')],
  ]);
  await expect(whatWasFound(page)).not.toContainText(NOTHING);
});

test('AC-22: one line names the steps where nothing else can happen yet', async ({
  page,
}) => {
  const found = whatWasFound(page);
  await startCase(page, {}, [FINE, 'Pays', 'Signs the card', 'Goes home']);
  await expect(found).toContainText(
    "You haven't said what else can happen at these steps: 1, 3 and 4.",
  );
  await expectCounts(page, ['4 steps', '1 other path', '0 to change']);
  await press(page, 'Delete step 4');
  await expect(found).toContainText(
    "You haven't said what else can happen at these steps: 1 and 3.",
  );
  await press(page, 'Delete step 1');
  await expect(found).toContainText(
    "You haven't said what else can happen at this step: 2.",
  );
  await press(page, 'Delete step 2');
  await expect(found).toContainText(NOTHING);
  await expect(found).not.toContainText("You haven't said");
});

test('AC-23: when nothing is found it says so, and always that it is not AI', async ({
  page,
}) => {
  const found = whatWasFound(page);
  await startCase(
    page,
    {},
    [{ text: '   ' }],
    [{ ...DECLINED, step: 1, back: 1 }],
  );
  await expect(tool.cell(page, 1)).toBeVisible();
  await expect(found).toHaveCount(0);

  await type(page, 'What happens, step 1', FINE);
  await expect(found).toContainText(NOTHING);
  await expect(found.getByText(NOT_AI, { exact: true })).toBeVisible();

  await type(page, 'What happens, step 1', 'Finds the button');
  await expectFound(page, [[1, 'Finds the button', detail('button')]]);
  await expect(found).not.toContainText(NOTHING);
  await expect(found.getByText(NOT_AI, { exact: true })).toBeVisible();
});

test('R7: a step moves in the main path, and the other paths stay with it', async ({
  page,
}) => {
  await startCase(page);
  await choice(page, 'Place, step 2').selectOption('1');
  await expect(field(page, 'What happens, step 1')).toHaveValue('Pays');
  await expectChosen(page, 'At step, path 1', '1. Pays');
  await expectChosen(page, 'Back to step, path 1', '1. Pays');
});

test('AC-24: the use case has the main path in numbers, and then what else can happen', async ({
  page,
}) => {
  const theCase = region(page, 'The use case');
  await tool.start(page, [GIFT]);
  await expect(theCase).toContainText(
    /Send a gift.*Who: Customer.*What they want: Send a gift to a friend.*What is true after: The gift is paid for, and the friend gets a message.*Main path.*What else can happen/s,
  );
  await expect(theCase.locator('ol > li')).toHaveText([
    'Customer: Chooses a gift',
    "Customer: Gives the friend's address",
    'Customer: Pays',
    'Shop: Sends the friend a message',
  ]);
  await expect(theCase.locator('ul > li')).toHaveText([
    'At step 3: The card is declined. The shop asks for another card. Back to step 3.',
    "At step 2: We don't deliver to that country. The shop says so, and keeps the gift in the cart. It ends there.",
  ]);
});

test('AC-25: the use case is copied in two ways', async ({ page }) => {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await tool.start(page, [GIFT]);
  expect((await copied(page, 'Copy use case')).trimEnd()).toBe(GIFT_COPY);
  // "Copied." can still be there from the first, so this waits for the text.
  await press(page, 'Copy as plain text');
  await expect
    .poll(async () => {
      const text = await page.evaluate(() => navigator.clipboard.readText());
      return text.replaceAll('\r\n', '\n').trimEnd();
    })
    .toBe(GIFT_PLAIN);
});

test('AC-26: a complete use case is ready, with nothing to change', async ({
  page,
}) => {
  await startCase(page, { after: '' });
  await expectCallout(page, 'What is true once it has worked?');
  await expectStatus(page, 'Say what is true after');
  await pressCallout(page, 'Go to "What is true after"');
  await expect(field(page, 'What is true after')).toBeFocused();
  await type(page, 'What is true after', 'The gift is paid for');
  await expectCounts(page, ['2 steps', '1 other path', '0 to change']);
  await expectReady(page);
});

test('AC-27: a refresh keeps the work and the open use case', ({ page }) =>
  check.refresh(page));

test('AC-28: a failed save says so and keeps the work', ({ page }) =>
  check.failedSave(page));

test('AC-29: in two tabs, either version can be kept', ({ page }) =>
  check.twoTabs(page));

test('AC-30: work that cannot be read is kept until "Start again"', ({
  page,
}) => check.damaged(page));

test('AC-31: a ready use case is copied as Markdown', ({ page }) =>
  check.markdown(page));

test('AC-32: the CSV has a row for each step', ({ page }) => check.csv(page));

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

test('AC-45: Undo of an import goes away once an imported use case is changed', ({
  page,
}) => check.undoGone(page));

test('AC-46: the copy and the skill hold the same text', ({ page }) =>
  check.copySkill(page));

test('AC-47: none of my text is in the instructions', ({ page }) =>
  check.noWorkInSkill(page));

test('AC-48: the instructions pasted into Import give one ready use case', ({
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

test('AC-53: a use case is made, copied and deleted by keyboard alone', ({
  page,
}) => check.keyboard(page));

test('AC-54: the page does not scroll sideways, also with long words', ({
  page,
}) => check.narrow(page));

test('AC-55: the samples show every status', ({ page }) => check.samples(page));

test('AC-56: changing a sample leaves my own use cases alone', ({ page }) =>
  check.ownApart(page));
