import { readFileSync } from 'node:fs';
import { nextStep, sheet, STATUS } from '../src/tools/ai-requirements/logic.js';
import { OWASP } from '../src/tools/ai-requirements/owasp.js';
import samples from '../src/tools/ai-requirements/sample.json' with { type: 'json' };
import { TOPICS } from '../src/tools/ai-requirements/topics.js';
import { expectOpen, LIVE } from './live.js';
import {
  callout,
  canAdd,
  choice,
  chooseCsv,
  copied,
  download,
  extraWidth,
  field,
  press,
  toolFor,
  undo,
} from './sheet.js';
import { expect, test } from './test.js';

// Every criterion in specs/ai-requirements.md has a test here or in the tool's own folder.
// What works the same in every tool of this kind is checked by sheet.js.

// The example of the skill.
const GOOD = readFileSync('src/tools/ai-requirements/SKILL.md', 'utf8').match(
  /```\n(## [\s\S]*?\n)```/,
)[1];
const TITLE = 'Answers about returns';

// sheet.js types in the first column, and here that is a dropdown. So it gets the table
// with "What should happen?" in front, and a new topic is one of the visitor's own.
const { what, topic, ...others } = sheet.tables.topics.parts;
const typedFirst = {
  ...sheet,
  tables: {
    ...sheet.tables,
    topics: {
      ...sheet.tables.topics,
      parts: { what, topic: { ...topic, start: 'own' }, ...others },
    },
  },
};
const NUMBERS = TOPICS.map((_, index) => index + 1);
const isNo = (number) => number === 11;
const RISKS = OWASP.risks.map(({ code, name }) => `${code} ${name}`);

const tool = toolFor(typedFirst, {
  id: 'ai-requirements',
  titleLabel: 'Name of the feature',
  status: STATUS.describe,
  statuses: Object.values(STATUS),
  table: 'topics',
  label: 'What should happen?',
  addWords: 'Add a topic of your own',
  newLabel: 'Topic',
  heading: 'What happens when the AI is wrong?',
  other: { part: 'who', value: 'Support team', label: 'Who' },
  good: { title: TITLE, text: GOOD },
  csv: {
    name: 'ai-features.csv',
    header:
      'feature,what it does,for whom,where its material comes from,who owns it,row kind,row,topic or risk,is it needed,what should happen,how you measure it,how the number is tested,who,why,number,found,missing,feature number',
    items: [
      {
        title: 'Returns, all',
        does: 'The "new" helper',
        rows: [{ topic: 'down', needed: 'yes', what: '=The form' }],
      },
    ],
    lines: [
      `Nothing in it,,,,,,,,,,,,,,,,${STATUS.describe},1`,
      `"Returns, all","The ""new"" helper",,,,topic,1,It is down,Yes,'=The form,,,,,AI-1,,${STATUS.describe},2`,
    ],
  },
  skill: 'write-ai-requirements',
  mustSay: [
    'Ask who takes over when it goes wrong',
    'Never make up a number',
    'Never promise that the AI is never wrong',
    'Use this list, and not the one you remember',
    ...RISKS,
  ],
  example: { title: TITLE, detail: '13 topics, 10 risks.' },
  stops: [
    'What it does',
    'For whom',
    'Where its material comes from',
    'Who owns it',
    ...NUMBERS.flatMap((number) => [
      `Topic, topic ${number}`,
      `Is it needed?, topic ${number}`,
      ...(isNo(number)
        ? [`Why, topic ${number}`]
        : [
            `What should happen?, topic ${number}`,
            `How do you measure it?, topic ${number}`,
            `Who, topic ${number}`,
          ]),
      ...(number === 12 ? [`How is the number tested?, topic 12`] : []),
      `Delete topic ${number}`,
    ]),
    'Add a topic of your own',
    'Add several at once, topics',
    'What was found',
    'Known risks',
    'The requirements',
    'Copy the requirements',
    'Download',
  ],
  text: 'Describe one feature with AI, and go through 13 things that people forget and 10 known risks. You get a list of requirements. These are written rules, not AI. Nothing here is sent anywhere.',
  samples: 9,
  exports: ['Copy the requirements'],
});
const { check, start } = tool;

const allow = (page) =>
  page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
const DESCRIBED = { does: 'Answers questions', who: 'Customers' };
const YES = { needed: 'yes', what: 'The form shows' };
const row = (topic, parts) => ({ topic, name: '', ...YES, ...parts });
const PERSON = row('person', { who: 'Support' });
const risk = (number, parts) => ({
  id: `risk${number}`,
  risk: OWASP.risks[number - 1].code,
  applies: 'no',
  what: '',
  why: 'Not here',
  ...parts,
});
const allRisks = (more = {}) =>
  OWASP.risks.map((_, index) => risk(index + 1, more[index + 1]));
const mine = (page, rows, parts) =>
  start(page, [{ title: 'Mine', ...DESCRIBED, rows, ...parts }]);
const part = (page, name) => page.getByRole('region', { name, exact: true });
const saved = (page) =>
  page.evaluate(() => localStorage.getItem('aw:ai-requirements:v1'));
const go = (page) => callout(page).getByRole('button').click();
const openRisks = (page) => press(page, 'Known risks');
const riskRow = (page, number) =>
  page.locator(`[data-row="${OWASP.risks[number - 1].code}"]`);
// On a phone the fields of a risk are in its opened row.
async function riskField(page, number, name) {
  const own = riskRow(page, number);
  const button = own.locator('[data-number][aria-expanded="false"]');
  if (await button.isVisible()) await button.click();
  return own.getByLabel(`${name}, ${RISKS[number - 1]}`, { exact: true });
}

test('AC-1: the first feature is made, open, and ready for its title', ({
  page,
}) => check.first(page));
test('AC-2: a new feature goes to the top', ({ page }) => check.newOnTop(page));
test('AC-3: a deleted feature comes back in its place', ({ page }) =>
  check.deleteItem(page));
test('AC-4: a copy is on top, and changes on its own', ({ page }) =>
  check.duplicate(page));
test('AC-5: a title stops at 80 characters, and is never empty', ({ page }) =>
  check.title(page));

test('AC-6: the 13 topics come in order, and none is doubled', async ({
  page,
}) => {
  await mine(page, []);
  const list = part(page, 'The 13 topics');
  await expect(list).toContainText('After how many seconds does what show?');
  await list.getByRole('button', { name: 'Add the 13 topics' }).click();
  await expect(list).toHaveCount(0);
  await expect(choice(page, 'Is it needed?, topic 1')).toBeFocused();
  for (const [index, { id }] of TOPICS.entries()) {
    await expect
      .poll(async () => JSON.parse(await saved(page)).features[0].topics[index])
      .toMatchObject({ topic: id, needed: '' });
  }
  await undo(page).click();
  await expect(list).toBeVisible();
  await mine(page, [row('slow'), row('own', { name: 'Smell' })]);
  await page
    .getByRole('region', { name: 'Editor' })
    .getByRole('button', { name: 'Add the 12 that are missing' })
    .click();
  await expect(choice(page, 'Is it needed?, topic 3')).toBeFocused();
  await expect
    .poll(async () =>
      JSON.parse(await saved(page)).features[0].topics.map(
        ({ topic }) => topic,
      ),
    )
    .toEqual([
      'slow',
      'own',
      ...TOPICS.map(({ id }) => id).filter((id) => id !== 'slow'),
    ]);
  await expect(
    page.getByRole('button', { name: /^Add the .* missing$/ }),
  ).toHaveCount(0);
});

test('a topic that is there is no choice for another one', async ({ page }) => {
  await mine(page, [row('slow'), row('down'), PERSON]);
  // On a phone its row opens first.
  await choice(page, 'Topic, topic 1').focus();
  await choice(page, 'Is it needed?, topic 3').focus();
  const words = (
    await choice(page, 'Topic, topic 1')
      .getByRole('option', { includeHidden: true })
      .allTextContents()
  ).filter((one) => one !== 'Choose');
  expect(words).toContain('It is slow');
  // There is no way back from that, so one arrow key too many must not do it.
  expect(words).not.toContain('A topic of your own');
  expect(words).not.toContain('It is down');
  const needed = await choice(page, 'Is it needed?, topic 3')
    .getByRole('option', { includeHidden: true })
    .allTextContents();
  expect(needed).not.toContain('No');
});

test('the question of a topic stays while I answer it', async ({ page }) => {
  await mine(page, [
    row('slow', { needed: '', what: '' }),
    row('down'),
    PERSON,
  ]);
  const table = part(page, 'What should happen');
  const question = table.getByText('After how many seconds does what show?');
  await expect(question).toBeVisible();
  await expect(
    table.getByText('How does the work go on without it?'),
  ).toHaveCount(0);
  const answer = field(page, 'What should happen?, topic 1');
  await choice(page, 'Is it needed?, topic 1').selectOption('Yes');
  await answer.click();
  await page.keyboard.type('After 3 seconds a line shows');
  await expect(question).toBeVisible();
  await page.keyboard.press('Tab');
  await expect(question).toBeVisible();
  await title(page).click();
  const isOpen = await page
    .getByRole('button', { name: /^Topic 1\b/, expanded: true })
    .count();
  await expect(question).toHaveCount(isOpen);
});
const title = (page) => field(page, 'Name of the feature');

test('AC-7: what was found stands with its topic, and can be kept', async ({
  page,
}) => {
  await mine(page, [
    row('wrong', { what: 'People will notice' }),
    row('good', { what: 'The answers must be accurate' }),
    PERSON,
  ]);
  const found = part(page, 'What was found');
  const rows = found.getByRole('listitem');
  await expect(rows).toHaveCount(2);
  await expect(rows.nth(0)).toContainText(
    'What does the feature do to help them see it?',
  );
  await rows.nth(1).getByRole('button', { name: 'Go to it: 2' }).click();
  await expect(field(page, 'What should happen?, topic 2')).toBeFocused();
  await field(page, 'What should happen?, topic 2').fill(
    'Right on 95% of the questions',
  );
  await expect(rows.nth(1)).toContainText('How will you find out');
  await rows.nth(1).getByRole('button', { name: 'Go to it: 2' }).click();
  await expect(field(page, 'How is the number tested?, topic 2')).toBeFocused();
  await page.keyboard.type('200 questions');
  await expect(rows).toHaveCount(1);
  await field(page, 'Why, topic 1').fill('A colleague reads each one');
  await expect(rows.nth(0)).toContainText('Kept: A colleague reads each one');
  await field(page, 'What should happen?, topic 1').fill('A link is under it');
  await expect(found).toContainText(
    'These rules only know some words, and found nothing.',
  );
  await expect(found).toContainText('These are written rules, not AI.');
});

test('AC-8: somebody has to take over, and no reason closes that', async ({
  page,
}) => {
  await mine(page, [row('person', { who: 'the AI', why: 'We have nobody' })], {
    risks: allRisks(),
  });
  await expect(callout(page)).toContainText('Name a team or a role.');
  await go(page);
  await expect(field(page, 'Who, topic 1')).toBeFocused();
  await field(page, 'Who, topic 1').fill('Support');
  await expect(callout(page)).toHaveCount(0);
});

test('AC-9, AC-10: the risks name their list, its year and where it was found', async ({
  page,
}) => {
  await mine(page, [PERSON]);
  // Without these, nobody knows when to look for a newer list.
  for (const day of [OWASP.read, OWASP.lookAgain])
    expect(day).toMatch(/^\d{4}-\d\d-\d\d$/);
  expect(OWASP.year).toBe(2026);
  const risks = part(page, 'Known risks');
  await expect(risks).toContainText('0 of 10 answered');
  await openRisks(page);
  await expect(risks).toContainText(
    'From the OWASP Top 10 for LLM Applications 2026.',
  );
  for (const { code, name, question } of OWASP.risks) {
    await expect(risks).toContainText(`${code} ${name}`);
    await expect(risks).toContainText(question);
  }
  await expect(
    risks.getByRole('link', { name: 'OWASP Top 10 for LLM Applications 2026' }),
  ).toHaveAttribute('href', OWASP.address);
  await expect(risks).toContainText('OWASP has not checked or approved this');
  // The second list is only for a feature that does things by itself.
  await expect(risks).not.toContainText('Agentic');
  await mine(page, [PERSON, row('alone', { what: 'Up to 20 euro' })]);
  await openRisks(page);
  await expect(risks).toContainText('Top 10 for Agentic Applications 2026');
});

test('a topic answers the risk that asks the same', async ({ page }) => {
  await mine(page, [PERSON, row('trick')]);
  await openRisks(page);
  await expect(riskRow(page, 1)).toContainText(
    'You answered this under "Somebody tries to trick it".',
  );
  await expect(riskRow(page, 1).getByRole('combobox')).toHaveCount(0);
  await expect(part(page, 'Known risks')).toContainText('1 of 10 answered');
  await field(page, 'What should happen?, topic 2').fill('');
  await expect(part(page, 'Known risks')).toContainText('0 of 10 answered');
});

test('another answer to a risk takes its text along', async ({ page }) => {
  await mine(page, [PERSON]);
  await openRisks(page);
  const applies = choice(page, `Does it apply?, ${RISKS[1]}`);
  // On a phone its row opens first.
  if (!(await applies.isVisible()))
    await riskRow(page, 2).getByRole('button').first().click();
  await applies.selectOption('Yes');
  await field(page, `What we do, or why not, ${RISKS[1]}`).fill('No names');
  await applies.selectOption('No');
  await expect(field(page, `Why not, ${RISKS[1]}`)).toHaveValue('No names');
  await applies.selectOption('Yes');
  await expect(field(page, `What we do, or why not, ${RISKS[1]}`)).toHaveValue(
    'No names',
  );
});

test('Enter in the text of a risk goes on to the next text, or stays', async ({
  page,
}, { project }) => {
  test.skip(project.name.startsWith('phone'), 'there a row opens first');
  await mine(page, [PERSON], {
    risks: allRisks({ 3: { applies: '', why: '' } }).slice(0, 4),
  });
  await openRisks(page);
  await field(page, `Why not, ${RISKS[1]}`).click();
  await page.keyboard.press('Enter');
  await expect(field(page, `Why not, ${RISKS[3]}`)).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(field(page, `Why not, ${RISKS[3]}`)).toBeFocused();
});

test('Undo of a deleted topic of my own goes back to its name', async ({
  page,
}) => {
  await mine(page, [PERSON, row('own', { name: 'Smell' })]);
  const number = page.getByRole('button', { name: /^Topic 2\b/ });
  if ((await number.getAttribute('aria-expanded')) === 'false')
    await number.click();
  await page.getByRole('button', { name: 'Delete topic 2' }).click();
  await undo(page).click();
  await expect(field(page, 'Topic, topic 2')).toBeFocused();
});

test('the list of a menu stays in the window on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await mine(page, [PERSON]);
  await page.getByRole('button', { name: 'Download', exact: true }).click();
  const list = page.getByRole('list', { name: 'Download' });
  const { x, width } = await list.boundingBox();
  expect(x).toBeGreaterThanOrEqual(15);
  expect(x + width).toBeLessThanOrEqual(375);
});

test('AC-11: a risk of 2025 opens and exports as it was', async ({ page }) => {
  await allow(page);
  await mine(page, [PERSON], {
    risks: [
      risk(1),
      risk(2, { risk: 'LLM07:2025', applies: 'yes', what: 'Nothing secret' }),
    ],
  });
  await openRisks(page);
  const old = page.getByRole('table', { name: 'From the list of 2025' });
  await expect(old).toContainText('LLM07:2025 System Prompt Leakage');
  expect(await copied(page, 'Copy as Markdown')).toContain(
    '| LLM07:2025 System Prompt Leakage | Yes | Nothing secret |',
  );
  await page.keyboard.press('Escape');
  const { text } = await download(page, 'Download CSV');
  expect(text).toContain('LLM07:2025 System Prompt Leakage,Yes,Nothing secret');
});

test('AC-12: a risk that applies, with nothing written, is an open question', async ({
  page,
}) => {
  await allow(page);
  await mine(page, [PERSON], {
    risks: allRisks({ 2: { applies: 'yes', why: '' } }),
  });
  await expect(callout(page)).toContainText(
    'You said that this risk applies. What do you do about it?',
  );
  await go(page);
  const answer = await riskField(page, 2, 'What we do, or why not');
  await expect(answer).toBeFocused();
  const words =
    'LLM02:2026 Sensitive Information Disclosure applies, and nothing is written down yet.';
  await expect(part(page, 'The requirements')).toContainText(words);
  expect(await copied(page, 'Copy the requirements')).toContain(`- ${words}`);
  await answer.fill('The log has no names');
  await expect(callout(page)).toHaveCount(0);
  await expect(part(page, 'The requirements')).not.toContainText(words);
});

test('after "No" the reason is asked once, and written words stay in view', async ({
  page,
}) => {
  await mine(page, [
    row('slow', { needed: 'no', what: '', why: 'It runs at night' }),
    row('down', { needed: 'no', what: 'The form shows', why: 'Never' }),
    PERSON,
  ]);
  for (const number of [1, 2]) {
    await expect(field(page, `Why, topic ${number}`)).toHaveCount(1);
  }
  await expect(field(page, 'What should happen?, topic 1')).toHaveCount(0);
  const what = field(page, 'What should happen?, topic 2');
  await expect(what).toHaveValue('The form shows');
  // Emptied while they are in it, it only makes room for the reason when they leave.
  await what.press('ControlOrMeta+a');
  await what.press('Delete');
  await page.keyboard.type('A page shows');
  await expect(what).toHaveValue('A page shows');
  await what.press('ControlOrMeta+a');
  await what.press('Delete');
  await expect(what).toBeFocused();
  await expect(field(page, 'Why, topic 2')).toHaveCount(1);
  await what.press('Tab');
  await expect(what).toHaveCount(0);
  await expect(field(page, 'Why, topic 2')).toHaveValue('Never');
});

test('a field stands under its own label on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await mine(page, [row('slow', { needed: 'no', what: '' }), PERSON]);
  const why = field(page, 'Why, topic 1');
  await expect(why).toBeVisible();
  const open = page.locator('[data-row]').first();
  await expect(open.getByText('Why', { exact: true })).toBeVisible();
  await expect(open.getByText('What should happen?')).toHaveCount(0);
});

test('the risks are answered on the page, and kept', async ({ page }) => {
  await mine(page, [PERSON]);
  await expect(callout(page)).toContainText(
    '10 of the 10 known risks are left.',
  );
  await go(page);
  const first = await riskField(page, 1, 'Does it apply?');
  await expect(first).toBeFocused();
  await first.selectOption('No');
  await expect(callout(page)).toContainText("Why doesn't this risk apply?");
  await go(page);
  const why = await riskField(page, 1, 'Why not');
  await expect(why).toBeFocused();
  await why.fill('It reads only our own text');
  await (
    await riskField(page, 4, 'Does it apply?')
  ).selectOption("I don't know");
  await expect(part(page, 'Known risks')).toContainText('2 of 10 answered');
  await expect(part(page, 'The requirements')).toContainText(
    'LLM04:2026 Supply Chain: nobody knows yet if it applies.',
  );
  await page.waitForTimeout(800);
  await page.reload();
  await openRisks(page);
  await expect(await riskField(page, 1, 'Why not')).toHaveValue(
    'It reads only our own text',
  );
});

test('AC-13: each needed topic is one numbered requirement', async ({
  page,
}) => {
  await allow(page);
  await mine(
    page,
    [
      row('down', { measure: 'A test each month', who: 'Support team' }),
      row('old', { needed: 'no', what: '', why: 'It never changes' }),
      PERSON,
    ],
    { risks: [risk(2, { applies: 'yes', what: 'No names in the log' })] },
  );
  const list = [
    'AI-1. When it is down: The form shows. Measured by: A test each month. Who: Support team.',
    'AI-2. A person takes over: The form shows. Who: Support.',
    'AI-3. LLM02:2026 Sensitive Information Disclosure: No names in the log.',
  ];
  expect(await copied(page, 'Copy the requirements')).toBe(
    `Mine\n\nWhat it does: Answers questions.\nFor whom: Customers.\n\n${list.join('\n')}`,
  );
  await expect(
    page.getByRole('list', { name: 'Counts' }).getByRole('listitem'),
  ).toHaveText(['3 requirements', '0 to answer', '0 to look at']);
});

test('AC-14, AC-15: both files are imported by the tool they are for, cut where they are too long', async ({
  page,
}) => {
  await mine(page, [
    row('down', { what: 'The form, "as before"; always' }),
    row('wrong', { what: 'word '.repeat(99).trim() }),
    PERSON,
  ]);
  const take = async (name) => {
    await press(page, 'Download');
    return (await download(page, new RegExp(`^${name}`))).text;
  };
  const checker = await take('Download for the requirement checker');
  const matrix = await take('Download for the traceability matrix');
  await page.goto('/tools/requirement-checker');
  await press(page, 'Import lists');
  await chooseCsv(page, checker);
  await expect(canAdd(page)).toContainText(['4 requirements']);
  await expect(page.getByRole('alert')).toHaveCount(0);
  await page.goto('/tools/traceability-matrix');
  await press(page, 'Import matrices');
  await chooseCsv(page, matrix);
  await expect(canAdd(page)).toContainText(['5 requirements']);
  await expect(page.getByRole('alert')).toHaveCount(0);
});

test('AC-16: the button goes to what the callout asks', async ({ page }) => {
  const asks = async (words) => expect(callout(page)).toContainText(words);
  await start(page, [{ title: 'Mine' }]);
  await asks('What does the AI do, and for whom?');
  await go(page);
  await expect(field(page, 'What it does')).toBeFocused();
  await page.keyboard.type('Answers questions');
  await field(page, 'For whom').fill('Customers');
  await asks('Go through 13 things that people forget with AI.');
  await go(page);
  await asks('What should happen when the AI is wrong?');
  await go(page);
  await expect(choice(page, 'Is it needed?, topic 1')).toBeFocused();
  await choice(page, 'Is it needed?, topic 1').selectOption('Yes');
  await asks("What should happen when the AI doesn't know?");
  await mine(page, [row('slow', { needed: 'no', what: '' }), PERSON]);
  await asks('Why doesn\'t "It is slow" matter here? Someone will ask.');
  await go(page);
  await expect(field(page, 'Why, topic 1')).toBeFocused();
  await page.keyboard.type('It runs at night');
  await asks('10 of the 10 known risks are left.');
  await mine(page, [row('down', { what: '' }), PERSON]);
  await asks('What should happen when the AI is down?');
  await go(page);
  await expect(field(page, 'What should happen?, topic 1')).toBeFocused();
  await mine(page, [row('good', { what: 'It must be accurate' }), PERSON]);
  await asks('"It must be accurate" has no number.');
  await go(page);
  await expect(field(page, 'What should happen?, topic 1')).toBeFocused();
  // Without that topic, nobody takes over.
  await mine(page, [row('down')]);
  await asks('Every feature needs the topic "A person takes over".');
  await go(page);
  await expect(choice(page, 'Is it needed?, topic 2')).toBeFocused();
});
test('AC-17: with everything there, no callout shows', async ({ page }) => {
  await tool.startGood(page);
  await expect(callout(page)).toHaveCount(0);
  expect(nextStep(samples.features[0])).toBe(null);
});

test('AC-18: a refresh keeps the work and the open feature', ({ page }) =>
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
test('AC-32: one bad feature leaves the good one', ({ page }) =>
  check.oneBad(page));
test('AC-33: a file saved by Excel imports', ({ page }) =>
  check.excelFile(page));
test('AC-34: text outside the columns is named', ({ page }) =>
  check.strayText(page));
test('AC-35: a note under the feature is named', ({ page }) =>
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
test('AC-45: the longest texts never scroll the page sideways', async ({
  page,
}) => {
  await check.narrow(page);
  const long = 'x'.repeat(200);
  await mine(page, [row('own', { name: long.slice(0, 80), what: long })], {
    risks: allRisks({
      2: { applies: 'yes', what: long },
      3: { risk: 'LLM03:2025', why: long },
    }),
  });
  await openRisks(page);
  expect(await extraWidth(page)).toBeLessThanOrEqual(0);
});
test('AC-47: the samples show every status', ({ page }) => check.samples(page));
test('AC-48: the samples leave my own features alone', ({ page }) =>
  check.ownApart(page));

// The same work on a build like the live one. What works the same everywhere is tested
// above, on a preview.
test.describe('the live site', () => {
  test.use({ baseURL: LIVE });
  test('AC-46: everything of this tool is there', ({ page }) =>
    expectOpen(page, {
      id: 'ai-requirements',
      name: 'AI feature requirements',
      need: 'chatbot requirements',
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
