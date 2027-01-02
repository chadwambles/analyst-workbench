import { readFileSync } from 'node:fs';
import { sheet, STATUS } from '../src/tools/ai-fit/logic.js';
import { QUESTIONS } from '../src/tools/ai-fit/questions.js';
import { callout, choice, extraWidth, field, toolFor, undo } from './sheet.js';
import { expectOpen, LIVE } from './live.js';
import { expect, test } from './test.js';

// Every criterion in specs/ai-fit.md has a test here or in the tool's own folder. What
// works the same in every tool of this kind is checked by sheet.js.

// The example under "Exports" in the spec.
const GOOD = readFileSync('src/tools/ai-fit/SKILL.md', 'utf8').match(
  /```\n(## [\s\S]*?\n)```/,
)[1];
const TITLE = 'Sort incoming support emails';
const askOf = (part) => QUESTIONS.find((one) => one.part === part).ask;

const tool = toolFor(sheet, {
  id: 'ai-fit',
  titleLabel: 'Name of the job',
  status: STATUS.describe,
  statuses: Object.values(STATUS),
  main: 'goesIn',
  cell: (page) => field(page, 'What goes in'),
  heading: 'Is AI right for this job?',
  good: { title: TITLE, text: GOOD },
  csv: {
    name: 'ai-fit.csv',
    header:
      'job,what goes in,what comes out,how often,how it is done now,can you write the rule down,same answer each time,seen before it does harm,what a mistake costs,who pays for it,may the data go there,can you tell right from wrong,do you have examples,decides about a person,notes,who checks it,first step,decision,because,who decided,look again on,missing,job number',
    items: [
      {
        title: 'Emails, all',
        rows: ['=Two kinds'],
        comesOut: 'The "right" team',
        often: '007',
        rule: 'partly',
        data: 'unknown',
        decision: 'try',
      },
    ],
    lines: [
      `Nothing in it,,,,,,,,,,,,,,,,,,,,,${STATUS.describe},1`,
      `"Emails, all",'=Two kinds,"The ""right"" team",'007,,Partly,,,,,I don't know,,,,,,,Try it small first,,,,${STATUS.answer},2`,
    ],
  },
  skill: 'check-ai-fit',
  mustSay: [
    'Never decide for me',
    'Never give a score',
    'what a mistake costs, before anything else',
    'say that laws can apply',
    "Don't say which laws",
    'Write "I don\'t know" in place of a guess',
  ],
  example: { title: TITLE, detail: '8 of 8 answered.' },
  stops: [
    'What goes in',
    'What comes out',
    'How often',
    'How it is done now',
    askOf('rule'),
    askOf('same'),
    askOf('noticed'),
    askOf('cost'),
    'Who pays for it?',
    askOf('data'),
    askOf('tell'),
    askOf('examples'),
    askOf('people'),
    'Notes',
    'What speaks for and against',
    'First step',
    'Use this: Ask whoever looks after data first. Until then, try it only with made-up cases. That shows how it works, and not how good it is on your real work.',
    'The decision',
    'Because',
    'Who decided',
    'Look at it again on',
  ],
  text: "Describe one job and answer eight questions. You see what speaks for AI, what speaks for a rule or a person, and what you don't know yet. The decision is yours. These are written rules, not AI. Nothing here is sent anywhere.",
  samples: 10,
});
const { check, start } = tool;

// The best answer to every question, and a decision.
const BEST = {
  rule: 'no',
  same: 'no',
  noticed: 'yes',
  cost: 'small',
  data: 'yes',
  tell: 'yes',
  examples: 'yes',
  people: 'no',
};
const DONE = {
  title: 'Mine',
  goesIn: 'Emails',
  comesOut: 'A team',
  ...BEST,
  decision: 'try',
  because: 'We can see it',
  who: 'Head of support',
  again: '2027-06-30',
};
const mine = (page, more) => start(page, [{ ...DONE, ...more }]);
const weigh = (page) =>
  page.getByRole('region', { name: 'What speaks for and against' });
const list = (page, name) =>
  weigh(page).getByRole('region', { name, exact: true });
const LAWS = 'Laws can apply to a decision about a person';
const suggested = (page) =>
  page
    .getByRole('list', { name: 'Suggested first steps' })
    .getByRole('listitem');

test('AC-1: the first job is made, open, and ready for its title', ({ page }) =>
  check.first(page));
test('AC-2: a new job goes to the top', ({ page }) => check.newOnTop(page));
test('AC-3: a deleted job comes back in its place', ({ page }) =>
  check.deleteItem(page));
test('AC-4: a copy is on top, and changes on its own', ({ page }) =>
  check.duplicate(page));
test('AC-5: a title stops at 80 characters, and is never empty', ({ page }) =>
  check.title(page));

test('AC-6, AC-7: each answer has its line, and nothing counts them', async ({
  page,
}) => {
  await mine(page, { ...BEST, cost: 'money', pays: 'the shop', data: 'no' });
  await expect(list(page, 'Speaks for AI').getByRole('listitem')).toHaveText([
    /^The rule can't be written down\..*Can you write the rule down\?$/,
    /^More than one answer can be right\./,
    /^Somebody sees a mistake before it does harm\./,
    /^You can tell a right answer from a wrong one\./,
    /^You have examples to test it with\./,
  ]);
  await expect(
    list(page, 'Speaks for a rule or a person').getByRole('listitem'),
  ).toHaveText([
    /^The rule can't be written down\./,
    /^A mistake costs money or trust\. Who pays for it: the shop\./,
    /^This data may not go to an AI service\./,
  ]);
  await expect(list(page, 'Not known yet')).toContainText(
    "There is nothing that you said you don't know.",
  );
  await expect(weigh(page)).toContainText("These lists don't decide.");
  await expect(weigh(page)).not.toContainText(
    /\d ?%|score|total|you should|recommend/i,
  );
  await choice(page, askOf('data')).selectOption('Yes');
  await expect(
    list(page, 'Speaks for a rule or a person').getByRole('listitem'),
  ).toHaveCount(2);
});

test('AC-8: "I don\'t know" is an answer, with a way to find out', async ({
  page,
}) => {
  await mine(page, { tell: '' });
  await expect(callout(page)).toContainText(
    `${askOf('tell')} "I don't know" is an answer too.`,
  );
  await callout(page).getByRole('button').click();
  const question = choice(page, askOf('tell'));
  await expect(question).toBeFocused();
  await question.selectOption("I don't know");
  await expect(callout(page)).toHaveCount(0);
  await expect(list(page, 'Not known yet').getByRole('listitem')).toHaveText([
    `${askOf('tell')} Let two people judge the same five answers.`,
  ]);
  await expect(
    page.getByRole('list', { name: 'Counts' }).getByRole('listitem'),
  ).toHaveText(['8 of 8 answered', '1 not known']);
});

test('AC-9: what speaks for AI can speak for a rule just as much', async ({
  page,
}) => {
  await mine(page, { rule: 'yes' });
  await expect(
    list(page, 'Speaks for AI').getByRole('listitem').first(),
  ).toContainText('most of this list also holds for a rule');
});

test('AC-10: a decision about a person always has the line about laws', async ({
  page,
}) => {
  await mine(page);
  const laws = page.getByText(LAWS);
  await expect(laws).toHaveCount(0);
  for (const answer of ['Yes', "I don't know"]) {
    await choice(page, askOf('people')).selectOption(answer);
    await expect(laws).toBeVisible();
  }
  // It stays when the lists are folded.
  await weigh(page).getByRole('button').click();
  await expect(weigh(page).getByText("These lists don't decide.")).toBeHidden();
  await expect(laws).toBeVisible();
  await expect(laws).not.toContainText(/\bAct\b|GDPR|regulation/);
});

test('AC-11: a suggested step goes in the field, and Undo takes it back', async ({
  page,
}) => {
  await mine(page, { cost: 'harm', checker: 'The nurse', first: 'My own' });
  await expect(suggested(page)).toHaveCount(1);
  await suggested(page).getByRole('button').click();
  const first = field(page, 'First step');
  await expect(first).toBeFocused();
  await expect(first).toHaveValue(
    'The AI only suggests, and a person decides each time.',
  );
  await expect(suggested(page).getByRole('button')).toHaveCount(0);
  await undo(page).click();
  await expect(first).toHaveValue('My own');
  await suggested(page).getByRole('button').click();
  await page.keyboard.type(' Always.');
  await expect(first).toHaveValue(
    'The AI only suggests, and a person decides each time. Always.',
  );
});

test('pressing twice takes one suggestion, and Undo gives my own words back', async ({
  page,
}) => {
  const own = 'MY OWN WORDS '.repeat(28).trim();
  await mine(page, {
    rule: 'yes',
    same: 'no',
    noticed: 'no',
    cost: 'harm',
    data: 'unknown',
    examples: 'no',
    people: 'yes',
    checker: 'The nurse',
    first: own,
  });
  const first = field(page, 'First step');
  const use = suggested(page).first().getByRole('button');
  await use.scrollIntoViewIfNeeded();
  const { x, y, width, height } = await use.boundingBox();
  await page.mouse.dblclick(x + width / 2, y + height / 2);
  await expect(first).toHaveValue(/^Ask whoever looks after data first\./);
  // On purpose, one after the other.
  await page.waitForTimeout(600);
  await suggested(page).nth(1).getByRole('button').click();
  await expect(first).toHaveValue(/^Ask somebody who knows the laws/);
  await undo(page).click();
  await expect(first).toHaveValue(own);
});

test('AC-12: without an OK for the data, nothing needs real data', async ({
  page,
}) => {
  await mine(page, {
    data: 'unknown',
    rule: 'partly',
    cost: 'money',
    examples: 'no',
  });
  await expect(suggested(page)).toHaveText([
    /^Ask whoever looks after data first\./,
    /^Collect 20 finished cases first/,
  ]);
  const line = page.getByText("You don't know yet if this data may go");
  await expect(line).toBeVisible();
  await choice(page, 'The decision').selectOption('Use a rule');
  await expect(line).toHaveCount(0);
});

test('AC-13: a mistake that can hurt somebody needs a person who checks', async ({
  page,
}) => {
  await mine(page, { cost: 'harm' });
  const who = field(page, 'Who checks it');
  await callout(page)
    .getByRole('button', { name: 'Go to "Who checks it"' })
    .click();
  await expect(who).toBeFocused();
  await page.keyboard.type('The AI');
  await page.keyboard.press('Tab');
  await expect(
    page.getByText('Name a person or a role who looks before the answer'),
  ).toBeVisible();
  await expect(callout(page)).toContainText(
    'A mistake here can hurt somebody.',
  );
  await who.fill('The nurse who uses it');
  await expect(callout(page)).toHaveCount(0);
  await who.fill('');
  await choice(page, 'The decision').selectOption('A person does it');
  // The field that was typed in goes at the next change, so nothing moves under the hands.
  await field(page, 'Because').fill('Too risky');
  await expect(who).toHaveCount(0);
  await expect(callout(page)).toHaveCount(0);
});

test('nothing asks for a person who checks when nobody has to', async ({
  page,
}) => {
  await mine(page, { cost: 'harm', checker: 'The AI' });
  const ask = page.getByText('Name a person or a role who looks before');
  await expect(ask).toBeVisible();
  await choice(page, 'The decision').selectOption('A person does it');
  await expect(ask).toHaveCount(0);
  await expect(field(page, 'Who checks it')).toHaveValue('The AI');
});

test('AC-14: every decision can be ready', async ({ page }) => {
  await mine(page, { data: 'no', rule: 'yes' });
  for (const decision of Object.values(sheet.fields.decision.choices)) {
    await choice(page, 'The decision').selectOption(decision);
    await expect(callout(page)).toHaveCount(0);
  }
});

test('AC-15: a day that has passed says "Look again" in the list', async ({
  page,
}) => {
  await mine(page, { again: '2020-02-29' });
  await page.goto(tool.path);
  const back = page.getByRole('button', { name: 'Back to your jobs' });
  if (await back.isVisible()) await back.click();
  await expect(tool.entries(page).first()).toHaveText(
    /^Mine Look again\s*Ready$/,
  );
});

test('a day that is no day is explained, and never guessed', async ({
  page,
}) => {
  await mine(page, { again: '' });
  const again = field(page, 'Look at it again on');
  await again.fill('June');
  await again.press('Tab');
  await expect(
    page.getByRole('alert').filter({ hasText: '"June" is not a date.' }),
  ).toBeVisible();
  await expect(again).toHaveValue('June');
  await expect(callout(page)).toContainText('"June" is not a date.');
});

test('AC-16: each status has its words, and its button goes there', async ({
  page,
}) => {
  await start(page, [{ title: 'Mine' }]);
  const go = () => callout(page).getByRole('button').click();
  await expect(callout(page)).toContainText(
    'What goes in, and what has to come out? Take one job, not a department.',
  );
  await go();
  await page.keyboard.type('Emails');
  await go();
  await expect(field(page, 'What comes out')).toBeFocused();
  await page.keyboard.type('A team');
  for (const { part, ask } of QUESTIONS) {
    await expect(callout(page)).toContainText(ask);
    await go();
    await expect(choice(page, ask)).toBeFocused();
    await choice(page, ask).selectOption({ index: part === 'people' ? 2 : 1 });
  }
  await expect(callout(page)).toContainText(
    "What do you do, and why? The tool doesn't decide for you.",
  );
  await go();
  await expect(choice(page, 'The decision')).toBeFocused();
  await choice(page, 'The decision').selectOption('Decide later');
  await go();
  await expect(field(page, 'Because')).toBeFocused();
  await page.keyboard.type('We have to ask');
  await expect(callout(page)).toContainText('Who made this decision?');
  await go();
  await page.keyboard.type('Me');
  await expect(callout(page)).toContainText('AI and your work both change.');
  await go();
  await page.keyboard.type('2027-06-30');
  await expect(callout(page)).toHaveCount(0);
});
test('AC-17: with everything there, no callout shows', async ({ page }) => {
  await tool.startGood(page);
  await expect(callout(page)).toHaveCount(0);
});

test('AC-18: a refresh keeps the work and the open job', ({ page }) =>
  check.refresh(page));
test('AC-19: when saving fails, a message says so', ({ page }) =>
  check.failedSave(page));
test('AC-20: a change in another tab is never saved over', ({ page }) =>
  check.twoTabs(page));
test('AC-21: saved work that cannot be read is left alone', ({ page }) =>
  check.damaged(page));
test('AC-22: Copy as Markdown gives the layout of the spec', ({ page }) =>
  check.markdown(page));
test('AC-23: the CSV has its columns in order', ({ page }) => check.csv(page));
test('AC-24: a cell with a comma, quotes and "=" stays one cell', ({ page }) =>
  check.csvCell(page));
test('AC-25: a backup asks before it replaces anything', ({ page }) =>
  check.restore(page));
test('AC-26: a file that is no backup changes nothing', ({ page }) =>
  check.badBackup(page));
test('AC-27: a downloaded CSV comes back whole', ({ page }) =>
  check.csvBack(page));
test('AC-28: copied Markdown comes back whole', ({ page }) =>
  check.markdownBack(page));
test('AC-29: import adds, and Undo takes only that back', ({ page }) =>
  check.importAdds(page));
test('AC-30: cancelling an import adds nothing', ({ page }) =>
  check.cancelImport(page));
test('AC-31: a file without the column is refused', ({ page }) =>
  check.wrongFile(page));
test('AC-32: one bad job leaves the good one', ({ page }) =>
  check.oneBad(page));
test('AC-33: a file saved by Excel imports', ({ page }) =>
  check.excelFile(page));
test('AC-34: text outside the columns is named', ({ page }) =>
  check.strayText(page));
test('AC-35: a note under the job is named', ({ page }) =>
  check.strayNote(page));
test('AC-36: after a change, Undo of an import is gone', ({ page }) =>
  check.undoGone(page));

test('AC-37: the instructions are the skill without its settings', ({ page }) =>
  check.copySkill(page));
test('AC-38: none of my work is in the skill', ({ page }) =>
  check.noWorkInSkill(page));
test('AC-39: the example in the skill imports', ({ page }) =>
  check.skillExample(page));
test('AC-40: the skill says what the tool does', ({ page }) =>
  check.skillRules(page));
test('AC-41: when copying is blocked, the text is selected', ({ page }) =>
  check.blockedCopy(page));
test('AC-42: the skill is one file in a zip', ({ page }) => check.zip(page));
test('AC-43: Tab reaches everything', ({ page }) => check.tabOrder(page));
test('AC-44: everything works with only a keyboard', ({ page }) =>
  check.keyboard(page));
test('AC-45: the longest texts never scroll the page sideways', ({ page }) =>
  check.narrow(page));
test('AC-47: the samples show every status', ({ page }) => check.samples(page));
test('AC-48: the samples leave my own jobs alone', ({ page }) =>
  check.ownApart(page));

test('AC-45: neither do long words in the lists', async ({ page }) => {
  await mine(page, { cost: 'harm', pays: 'x'.repeat(200), people: 'yes' });
  await expect(weigh(page)).toContainText('xxx');
  expect(await extraWidth(page)).toBeLessThanOrEqual(0);
});

// The same work on a build like the live one. What works the same everywhere is tested
// above, on a preview.
test.describe('the live site', () => {
  test.use({ baseURL: LIVE });
  test('AC-46: everything of this tool is there', ({ page }) =>
    expectOpen(page, {
      id: 'ai-fit',
      name: 'AI fit check',
      need: 'should we use AI',
    }));
  test('AC-46: the samples open', ({ page }) => check.samples(page));
  test('AC-46: a CSV comes back whole', ({ page }) => check.csvBack(page));
  test('AC-46: copied Markdown comes back whole', ({ page }) =>
    check.markdownBack(page));
  test('AC-46: import adds, and Undo takes only that back', ({ page }) =>
    check.importAdds(page));
  test('AC-46: the example in the skill imports', ({ page }) =>
    check.skillExample(page));
  test('AC-46: everything works with only a keyboard', ({ page }) =>
    check.keyboard(page));
  test('AC-46: the longest texts never scroll the page sideways', ({ page }) =>
    check.narrow(page));
});
