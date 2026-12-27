import { sheet } from '../src/tools/definition-of-done/logic.js';
import { callout, copied, field, press, toolFor } from './sheet.js';
import { expect, test } from './test.js';

// Every criterion in specs/definition-of-done.md has a test here. What works the same
// in every tool of this kind is checked by sheet.js.

// The example under "Exports" in the spec.
const GOOD = `## Online store team

| What has to be true | Who checks it | How you can tell | Keep it because | Found |
| --- | --- | --- | --- | --- |
| Someone else read the code | Reviewer | Approved in the pull request |  |  |
| All tests pass | Developer | The build is green |  |  |
| It works with the keyboard alone | Tester |  |  |  |
| The help page says what changed | Product owner |  |  |  |
`;

const tool = toolFor(sheet, {
  id: 'definition-of-done',
  titleLabel: 'Name of the checklist',
  status: 'Add a check',
  statuses: [
    'Add a check',
    'Write every check',
    'Make it a yes or no',
    'Move it to its story',
    'Say who checks it',
    'Choose one role',
    'Shorten the list',
    'Ready',
  ],
  table: 'checks',
  label: 'What has to be true',
  other: { part: 'who', value: 'Reviewer' },
  good: { title: 'Online store team', text: GOOD },
  csv: {
    name: 'checklists.csv',
    header:
      "checklist,why it's this long,row,what has to be true,who checks it,how you can tell,keep it because,found,missing,checklist number",
    items: [
      {
        title: 'Shop',
        long: 'The law, and the bank',
        rows: [
          {
            check: 'The text is clear, and live',
            who: 'Everyone',
            keep: 'We agreed, twice',
          },
          { check: 'SHOP-12 is live', tell: '007' },
        ],
      },
    ],
    lines: [
      'Nothing in it,,,,,,,,Add a check,1',
      'Shop,"The law, and the bank",1,"The text is clear, and live",Everyone,,"We agreed, twice",Not a yes or no; Nobody in particular,Move it to its story,2',
      `Shop,"The law, and the bank",2,SHOP-12 is live,,'007,,For one story,Move it to its story,2`,
    ],
  },
  skill: 'write-definition-of-done',
  // The spec has the rules, not the exact words. SKILL.md has to use these.
  mustSay: [
    'yes or no',
    'Ask me who checks each one',
    'true for one story only',
    '10 checks at most',
    "Never make up a check that I didn't agree to",
  ],
  // The example under "Exports" in the spec.
  example: { title: 'Online store team', detail: '4 checks.' },
  stops: [
    ...[1, 2, 3, 4].flatMap((number) => [
      `What has to be true, check ${number}`,
      `Who checks it, check ${number}`,
      `How you can tell, check ${number}`,
      `Keep it because, check ${number}`,
      `Delete check ${number}`,
    ]),
    'Add a check',
    'Add several at once',
    'What was found',
    'The checklist',
    'Copy checklist',
    'Copy as plain text',
  ],
  heading: 'When is it really done?',
  text: "Make one checklist that every piece of work has to pass, and say who checks each thing. The tool flags a check you can't answer with yes or no, a check with nobody named to do it, a check for a single story, and a list that's too long to use.",
  samples: 16,
});
const { check } = tool;

test('AC-1: the first checklist is made, open, and ready for its title', ({
  page,
}) => check.first(page));

test('AC-2: a new checklist goes to the top', ({ page }) =>
  check.newOnTop(page));

test('AC-3: a deleted checklist comes back in its place', ({ page }) =>
  check.deleteItem(page));

test('AC-4: a copy is on top, and changes on its own', ({ page }) =>
  check.duplicate(page));

test('AC-5: a title stops at 80 characters, and is never empty', ({ page }) =>
  check.title(page));

test('AC-6: a new check is at the end, ready to type in', ({ page }) =>
  check.addRow(page));

test('AC-7: a deleted check comes back in its place', ({ page }) =>
  check.deleteRow(page));

test('AC-8: rows from a spreadsheet are added at once, and Undo takes them away', ({
  page,
}) => check.addSeveral(page));

test('AC-9: a pasted row that does not fit is named, and nothing is added', ({
  page,
}) => check.badSeveral(page));

test('AC-10: a checklist with 50 checks is full, and says so', ({ page }) =>
  check.full(page));

const REASON = 'The law uses this word';
const LONG = "Why it's this long";
const CODE = {
  check: 'Someone else read the code',
  who: 'Reviewer',
  tell: 'Approved in the pull request',
};
const BUILD = { check: 'All tests pass', who: 'Developer' };
const SHORTEN = `You have 11 checks. A list of more than 10 tends to get skipped. Which ones can go? Which ones could a computer check? If you need them all, say why under "Why it's this long".`;
const disagree = (word) =>
  `Two people can disagree about "${word}". What would you both look at? Write it under "How you can tell".`;
const oneStory = (word) =>
  `"${word}" sounds like it's about one story. Does this check apply to every piece of work? If not, move it to that story.`;
const goodChecks = (number) =>
  Array.from({ length: number }, (_, index) => ({
    check: `Rule ${index + 1} is met`,
    who: 'Tester',
  }));

const startChecks = (page, rows, fields = {}) =>
  tool.start(page, [{ title: 'Mine', ...fields, rows }]);
async function settle(box, text) {
  await box.fill(text);
  await box.press('Tab');
}
const type = (page, number, label, text) =>
  settle(tool.cell(page, number, label), text);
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
const theChecklist = (page) => region(page, 'The checklist');
// All that the list says: [[number, the check, ...lines]]. How the parts are set
// apart is not in the spec, so spaces do not count.
const expectFound = (page, all) =>
  expect
    .poll(async () => {
      const texts = await whatWasFound(page)
        .getByRole('listitem')
        .allTextContents();
      return texts.map((text) =>
        text.replace(/\s+/g, '').replace(/^(?:Check)?(\d+)[.:]?/, '$1'),
      );
    })
    .toEqual(all.map((parts) => parts.join('').replace(/\s+/g, '')));

test('AC-11: a check needs text, also when the rest is filled in', async ({
  page,
}) => {
  await startChecks(page, [BUILD, { ...CODE, check: '   ', keep: REASON }]);
  await expectCallout(page, 'Check 2 has no text. What has to be true?');
  await expectStatus(page, 'Write every check');
  await pressCallout(page, 'Go to check 2');
  await expect(tool.cell(page, 2)).toBeFocused();
  await type(page, 2, 'What has to be true', CODE.check);
  await expectReady(page);
});

test('AC-12: a word that everyone reads differently needs a place to look', async ({
  page,
}) => {
  await startChecks(page, [
    BUILD,
    { check: 'The code is of good quality', who: 'Reviewer' },
  ]);
  await expectStatus(page, 'Make it a yes or no');
  await pressCallout(page, 'Go to check 2');
  await expect(tool.cell(page, 2, 'How you can tell')).toBeFocused();
  await type(page, 2, 'How you can tell', 'The linter has no warnings');
  await expectReady(page);

  await type(page, 1, 'What has to be true', 'It is properly tested');
  await expectCallout(page, disagree('properly'));
});

test('AC-13: with such a word in both fields, the second is named', async ({
  page,
}) => {
  await startChecks(page, [
    {
      check: 'It is properly tested',
      who: 'Tester',
      tell: 'The report is clear',
    },
  ]);
  await expectCallout(page, disagree('clear'));
  await expectStatus(page, 'Make it a yes or no');
});

test('AC-14: only whole words count', async ({ page }) => {
  await startChecks(
    page,
    [
      'Goodwill is booked',
      'The clearance is signed',
      'Nobody found a new bug',
    ].map((text) => ({ check: text, who: 'Tester' })),
  );
  await expectReady(page);
  await expectFound(page, []);
});

test('AC-15: what sounds like one story is named', async ({ page }) => {
  await startChecks(page, [BUILD, CODE]);
  for (const [text, word] of [
    ['SHOP-12 is live', 'SHOP-12'],
    ['Fixes #42', '#42'],
    ['This story is tested', 'This story'],
    ['The Save button is green', 'The Save button'],
  ]) {
    await type(page, 2, 'What has to be true', text);
    await expectCallout(page, oneStory(word));
  }
  await type(
    page,
    2,
    'What has to be true',
    'As a customer, I can pay by card',
  );
  // The spec does not say how much of this one is named.
  await expect(callout(page)).toContainText('"As a');
  await expect(callout(page)).toContainText(
    "sounds like it's about one story.",
  );
  await expectStatus(page, 'Move it to its story');
  await pressCallout(page, 'Go to check 2');
  await expect(tool.cell(page, 2)).toBeFocused();
});

test('AC-16: names of standards and other buttons are fine', async ({
  page,
}) => {
  await startChecks(
    page,
    [
      'Files are saved as UTF-8',
      'It meets WCAG-2',
      'Every button has a label',
    ].map((text) => ({ check: text, who: 'Tester' })),
  );
  await expectReady(page);
  await expectFound(page, []);
});

test('AC-17: a reason closes a finding, and its line stays', async ({
  page,
}) => {
  await startChecks(page, [CODE, { check: 'SHOP-12 is live', who: 'Tester' }]);
  const line = '"SHOP-12" sounds like it\'s about one story.';
  await expectFound(page, [[2, 'SHOP-12 is live', line]]);
  await type(page, 2, 'Keep it because', '   ');
  await expectStatus(page, 'Move it to its story');
  await type(page, 2, 'Keep it because', REASON);
  await expectFound(page, [[2, 'SHOP-12 is live', line, `Kept: ${REASON}`]]);
  await expectCounts(page, ['2 checks', '2 roles', '0 to change']);
  await expectReady(page);
});

test('AC-18: somebody has to check it, also with a reason', async ({
  page,
}) => {
  await startChecks(page, [BUILD, { ...CODE, who: '  ', keep: REASON }]);
  await expectCallout(page, 'Who checks "Someone else read the code"?');
  await expectStatus(page, 'Say who checks it');
  await pressCallout(page, 'Go to check 2');
  await expect(tool.cell(page, 2, 'Who checks it')).toBeFocused();
  await type(page, 2, 'Who checks it', 'Reviewer');
  await expectReady(page);
});

test('AC-19: everyone is no role, and a team lead is', async ({ page }) => {
  await startChecks(page, [CODE, BUILD]);
  for (const who of ['Everyone', 'the team', 'TBD']) {
    await type(page, 2, 'Who checks it', who);
    await expectCallout(
      page,
      `If it's up to "${who}", often nobody checks. Which one role should check it?`,
    );
  }
  await expectFound(page, [[2, BUILD.check, '"TBD" doesn\'t name one role.']]);
  await expectStatus(page, 'Choose one role');
  await pressCallout(page, 'Go to check 2');
  await expect(tool.cell(page, 2, 'Who checks it')).toBeFocused();
  await type(page, 2, 'Who checks it', 'The team lead');
  await expectReady(page);
});

test('AC-20: 10 checks are fine, and one more is too many', async ({
  page,
}) => {
  await startChecks(page, goodChecks(10));
  await expect(
    page.getByText("Aim for 10 checks at most. That's a rule of thumb.", {
      exact: true,
    }),
  ).toBeVisible();
  await expectReady(page);
  await tool.addRow(page).click();
  await type(page, 11, 'What has to be true', 'Rule 11 is met');
  await type(page, 11, 'Who checks it', 'Tester');
  await expectCallout(page, SHORTEN);
  await expectStatus(page, 'Shorten the list');
  await pressCallout(page, `Go to "${LONG}"`);
  await expect(field(page, LONG)).toBeFocused();
});

test('AC-21: with 11 checks there is a field for the reason', async ({
  page,
}) => {
  await startChecks(page, goodChecks(10));
  await expect(tool.cell(page, 10)).toBeVisible();
  await expect(field(page, LONG)).toHaveCount(0);
  // A check without text counts too.
  await tool.addRow(page).click();
  await expect(field(page, LONG)).toBeVisible();
  await type(page, 11, 'What has to be true', 'Rule 11 is met');
  await type(page, 11, 'Who checks it', 'Tester');
  await settle(field(page, LONG), '   ');
  await expectStatus(page, 'Shorten the list');
  await settle(field(page, LONG), REASON);
  await expectReady(page);
});

test('AC-22: a reason stays when the list is short again, until it is emptied', async ({
  page,
}) => {
  await startChecks(page, goodChecks(11), { long: REASON });
  await press(page, 'Delete check 11');
  await expect(tool.cell(page, 11)).toHaveCount(0);
  await expect(field(page, LONG)).toHaveValue(REASON);
  await expectReady(page);
  await field(page, LONG).fill('');
  await expect(field(page, LONG)).toBeFocused();
  // It goes at the next change, so that nothing moves under a press.
  await field(page, LONG).press('Tab');
  await type(page, 1, 'Keep it because', REASON);
  await expect(field(page, LONG)).toHaveCount(0);
  await expectReady(page);
});

test('AC-23: a check can have two findings, and one reason closes both', async ({
  page,
}) => {
  const text = 'SHOP-12 is properly tested';
  const lines = [
    '"properly" means something different to everyone.',
    '"SHOP-12" sounds like it\'s about one story.',
  ];
  await startChecks(page, [CODE, { check: text, who: 'Tester' }]);
  await expectFound(page, [[2, text, ...lines]]);
  await expectCounts(page, ['2 checks', '2 roles', '1 to change']);
  await type(page, 2, 'Keep it because', REASON);
  await expectFound(page, [[2, text, ...lines, `Kept: ${REASON}`]]);
  await expectReady(page);
});

test('AC-24: when nothing is found it says so, and that it is not AI', async ({
  page,
}) => {
  const nothing = whatWasFound(page).getByText(
    'No wording was flagged. Try the list on the last thing you finished.',
    { exact: true },
  );
  // The spec has what it says, not the exact words.
  const expectNote = async () => {
    for (const words of [
      'certain words',
      "isn't AI",
      'can miss things',
      'can be wrong',
      '"Keep it because"',
    ]) {
      await expect(whatWasFound(page)).toContainText(words);
    }
  };
  await startChecks(page, [{ ...CODE, check: '  ' }]);
  await expect(tool.cell(page, 1)).toBeVisible();
  await expect(whatWasFound(page)).toHaveCount(0);
  await type(page, 1, 'What has to be true', CODE.check);
  await expect(nothing).toBeVisible();
  await expectNote();
  await type(page, 1, 'What has to be true', 'SHOP-12 is live');
  await expect(nothing).toHaveCount(0);
  await expectNote();
});

const CODE_POINT =
  'Someone else read the code. Checked by: Reviewer. How you can tell: Approved in the pull request.';

test('AC-25: the checklist has a point for each check with text', async ({
  page,
}) => {
  await startChecks(page, [
    CODE,
    { who: 'Tester' },
    { check: 'SHOP-12 is live?', keep: REASON },
    BUILD,
  ]);
  const points = theChecklist(page).getByRole('listitem');
  await expect(points).toHaveText([
    CODE_POINT,
    'SHOP-12 is live?',
    'All tests pass. Checked by: Developer.',
  ]);
  await expect(theChecklist(page)).toContainText(
    /Mine.*Every piece of work has to pass these checks\..*Someone else/s,
  );
  await expect(theChecklist(page)).not.toContainText(REASON);
  for (const number of [1, 3, 4]) {
    await type(page, number, 'What has to be true', ' ');
  }
  await expect(theChecklist(page)).toHaveCount(0);
});

test('AC-26: the checklist is copied in two ways', async ({ page }) => {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await startChecks(page, [CODE, BUILD]);
  // The spec does not say which mark the title has, or where empty lines go.
  const linesOf = (text) =>
    text
      .replace(/^#+ /, '')
      .split(/\r?\n/)
      .filter((line) => line.trim());
  const expected = (mark) => [
    'Mine',
    'Every piece of work has to pass these checks.',
    `${mark}${CODE_POINT}`,
    `${mark}All tests pass. Checked by: Developer.`,
  ];
  expect(linesOf(await copied(page, 'Copy checklist'))).toEqual(
    expected('- [ ] '),
  );
  // "Copied." can still be there from the first, so this waits for the text.
  await press(page, 'Copy as plain text');
  await expect
    .poll(async () =>
      linesOf(await page.evaluate(() => navigator.clipboard.readText())),
    )
    .toEqual(expected('- '));
});

test('AC-27: a complete checklist is ready, with nothing to change', async ({
  page,
}) => {
  await startChecks(page, [CODE, { ...BUILD, who: '' }]);
  await expectCounts(page, ['2 checks', '1 role', '1 to change']);
  await type(page, 2, 'Who checks it', BUILD.who);
  await expectCounts(page, ['2 checks', '2 roles', '0 to change']);
  await expectReady(page);
});

test('AC-28: a refresh keeps the work and the open checklist', ({ page }) =>
  check.refresh(page));

test('AC-29: a failed save says so and keeps the work', ({ page }) =>
  check.failedSave(page));

test('AC-30: in two tabs, either version can be kept', ({ page }) =>
  check.twoTabs(page));

test('AC-31: work that cannot be read is kept until "Start again"', ({
  page,
}) => check.damaged(page));

test('AC-32: a ready checklist is copied as Markdown', ({ page }) =>
  check.markdown(page));

test('AC-33: the CSV has a row for each check', ({ page }) => check.csv(page));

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

test('AC-46: Undo of an import goes away once an imported checklist is changed', ({
  page,
}) => check.undoGone(page));

test('AC-47: the copy and the skill hold the same text', ({ page }) =>
  check.copySkill(page));

test('AC-48: none of my text is in the instructions', ({ page }) =>
  check.noWorkInSkill(page));

test('AC-49: the instructions pasted into Import give one ready checklist', ({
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

test('AC-54: a checklist is made, copied and deleted by keyboard alone', ({
  page,
}) => check.keyboard(page));

test('AC-55: the page does not scroll sideways, also with long words', ({
  page,
}) => check.narrow(page));

test('AC-56: the samples show every status', ({ page }) => check.samples(page));

test('AC-57: changing a sample leaves my own checklists alone', ({ page }) =>
  check.ownApart(page));
