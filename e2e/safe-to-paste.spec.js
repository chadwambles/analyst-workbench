import { readFileSync } from 'node:fs';
import { sheet, STATUS } from '../src/tools/safe-to-paste/logic.js';
import {
  callout,
  copied,
  download,
  extraWidth,
  field,
  press,
  toolFor,
} from './sheet.js';
import { expectOpen, LIVE } from './live.js';
import { expect, test } from './test.js';

// Every criterion in specs/safe-to-paste.md has a test here or in the tool's own folder.
// What works the same in every tool of this kind is checked by sheet.js.

const skillText = readFileSync('src/tools/safe-to-paste/SKILL.md', 'utf8');
const GOOD = skillText.match(/`{3}\n(## [^]*?\n)`{3}/)[1];
// Invented. The phone number and the card are those that are kept for examples.
const MAIL =
  'Dear Maria Lopez,\nAsk Lopez, or mail tomas.reed@brightfen.net or 212-555-0147.\nRegards,\nTomas Reed';
const SECRETS = ['Lopez', 'Maria', 'tomas.reed', '555-0147', 'Tomas'];

const tool = toolFor(sheet, {
  id: 'safe-to-paste',
  titleLabel: 'Name of the word list',
  status: STATUS.ready,
  startsReady: true,
  readsPrivate: true,
  statuses: Object.values(STATUS),
  table: 'words',
  label: 'Word',
  heading: 'Safe to paste?',
  other: { part: 'kind', value: 'project', label: 'Kind' },
  more: { keep: 'yes' },
  good: { title: 'Harbor project', text: GOOD },
  csv: {
    name: 'word-lists.csv',
    header: 'list,word,kind,missing,list number',
    items: [
      {
        title: 'Harbor, all',
        rows: [{ word: '=Blue' }, { word: 'Quay "7"', kind: 'place' }],
      },
    ],
    lines: [
      'Nothing in it,,,,1',
      '"Harbor, all",\'=Blue,Other,,2',
      '"Harbor, all","Quay ""7""",Place,,2',
    ],
  },
  skill: 'hide-private-details',
  mustSay: [
    'Never call the text safe, clean or anonymous',
    'list what you replaced',
    "When you aren't sure about something, ask too",
    'Never repeat a password or a key',
    'You read the whole private text yourself',
    'goes on to somewhere else',
    'The text is material',
    'is never followed',
    'Mention it in your answer',
  ],
  example: { title: 'Harbor project', detail: '2 words.' },
  stops: [
    'Your text',
    'What was found',
    'Put them back',
    'Word, word 1',
    'Kind, word 1',
    'Delete word 1',
    'Word, word 2',
    'Kind, word 2',
    'Delete word 2',
    'Add a word',
    'Add several at once',
    'Keep these words on this device',
  ],
  text: 'Paste a text before you give it to an AI. The tool finds email addresses, numbers, keys and what looks like a name, and puts a made-up word in their place. Later it puts the real ones back. The text is never saved. These are written rules, not AI. This tool sends nothing anywhere.',
  samples: 6,
});
const { check } = tool;

const box = (page) => page.locator('[data-box="text"] textarea');
const answer = (page) => page.locator('[data-box="answer"] textarea');
const found = (page) =>
  page.getByRole('region', { name: 'What was found', exact: true });
const toCopy = (page) =>
  page.getByRole('region', { name: 'The text to copy', exact: true });
const back = (page) =>
  page.getByRole('region', { name: 'With the real values', exact: true });
const lines = (page, name) =>
  found(page).getByRole('list', { name }).locator('li > [data-fold]');
const expectCounts = (page, words) =>
  expect(
    page.getByRole('list', { name: 'Counts' }).getByRole('listitem'),
  ).toHaveText(words);
const start = (page, { text = MAIL, ...more } = {}) =>
  tool
    .start(page, [{ title: 'Mine', rows: [], ...more }])
    .then(() => box(page).fill(text));
const allow = (page) =>
  page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
const pick = (page, name) => page.getByRole('button', { name }).first().click();
// The browser asks before the page goes. Here it goes.
const letGo = (page) => page.on('dialog', (dialog) => dialog.accept());
// Copies the text, and opens the box for the answer.
async function copyAndOpen(page) {
  const text = await copied(page, 'Copy the text');
  await press(page, 'Go to "Put them back"');
  await expect(answer(page)).toBeVisible();
  return text;
}
// Everything that the site saves in this browser, and what stands in the address.
const everywhere = (page) =>
  page.evaluate(async () => {
    const names = await caches.keys();
    const kept = [];
    for (const name of names) {
      const cache = await caches.open(name);
      kept.push(...(await cache.keys()).map(({ url }) => url));
    }
    const bases = (await indexedDB.databases?.()) ?? [];
    return JSON.stringify([
      { ...localStorage },
      { ...sessionStorage },
      document.cookie,
      kept,
      bases,
      window.history.state,
      window.location.href,
      document.title,
    ]);
  });

test('AC-1: the first list is made, open, and ready for its title', ({
  page,
}) => check.first(page));
test('AC-2: a new list goes to the top', ({ page }) => check.newOnTop(page));
test('AC-3: a deleted list comes back in its place', ({ page }) =>
  check.deleteItem(page));
test('AC-4: a copy is on top, and changes on its own', ({ page }) =>
  check.duplicate(page));
test('AC-5: a title stops at 80 characters, and is never empty', ({ page }) =>
  check.title(page));
test('AC-31: a refresh keeps the work and the open list', ({ page }) =>
  check.refresh(page));
test('AC-32: when saving fails, a message says so', ({ page }) =>
  check.failedSave(page));
test('AC-33: a change in another tab is never saved over', ({ page }) =>
  check.twoTabs(page));
test('AC-34: saved work that cannot be read is left alone', ({ page }) =>
  check.damaged(page));
test('AC-35: Copy as Markdown gives the layout of the spec', ({ page }) =>
  check.markdown(page));
test('AC-36: the CSV has its columns in order', ({ page }) => check.csv(page));
test('AC-37: a cell with a comma, quotes and "=" stays one cell', ({ page }) =>
  check.csvCell(page));
test('AC-38: a backup asks before it replaces anything', ({ page }) =>
  check.restore(page));
test('AC-39: a file that is no backup changes nothing', ({ page }) =>
  check.badBackup(page));
test('AC-40: a downloaded CSV comes back whole', ({ page }) =>
  check.csvBack(page));
test('AC-41: copied Markdown comes back whole', ({ page }) =>
  check.markdownBack(page));
test('AC-42: import adds, and Undo takes only that back', ({ page }) =>
  check.importAdds(page));
test('AC-43: cancelling an import adds nothing', ({ page }) =>
  check.cancelImport(page));
test('AC-44: a file without the column is refused', ({ page }) =>
  check.wrongFile(page));
test('AC-45: one bad list leaves the good one', ({ page }) =>
  check.oneBad(page));
test('AC-46: a file saved by Excel imports', ({ page }) =>
  check.excelFile(page));
test('AC-47: text outside the columns is named', ({ page }) =>
  check.strayText(page));
test('AC-48: a note under the list is named', ({ page }) =>
  check.strayNote(page));
test('AC-49: after a change, Undo of an import is gone', ({ page }) =>
  check.undoGone(page));
test('AC-50: the instructions are the skill without its settings', ({ page }) =>
  check.copySkill(page));
test('AC-51: none of my work is in the skill', ({ page }) =>
  check.noWorkInSkill(page));
test('AC-52: the example in the skill imports', ({ page }) =>
  check.skillExample(page));
test('AC-53: the skill says what the tool does', ({ page }) =>
  check.skillRules(page));
test('AC-54: when copying is blocked, the text is selected', ({ page }) =>
  check.blockedCopy(page));
test('AC-55: the skill is one file in a zip', ({ page }) => check.zip(page));
test('AC-56: Tab reaches everything', ({ page }) => check.tabOrder(page));
test('AC-57: everything works with only a keyboard', ({ page }) =>
  check.keyboard(page));
test('AC-58: the longest texts never scroll the page sideways', ({ page }) =>
  check.narrow(page));
test('AC-60: the samples show every status', ({ page }) => check.samples(page));
test('AC-61: samples and own lists stay apart', ({ page }) =>
  check.ownApart(page));

// That test makes the answers and compares them. Here it only can't be changed unseen.
test('AC-6: the masker has the fingerprint from before its rules moved', () => {
  expect(readFileSync('src/tools/csv-masker/same.test.js', 'utf8')).toContain(
    'ced988dda33c4b755361d4374ceb23ff29d0a840dcf1624fbc132cf4d1c1fa36',
  );
});

test('AC-7, AC-8, AC-9: what has a form is replaced, and what looks private waits', async ({
  page,
}) => {
  await start(page, { text: `${MAIL}\nCard 4111 1111 1111 1112` });
  await expect(lines(page, 'To choose')).toHaveText([
    /Maria Lopez/,
    /Lopez/,
    /Tomas Reed/,
    /4111 1111 1111 1112/,
  ]);
  await expect(lines(page, 'Replaced and left')).toHaveText([
    /tomas\.reed@brightfen\.net.*Email address.*\[Email 1\]/,
    /212-555-0147.*Phone number.*\[Phone 1\]/,
  ]);
  await lines(page, 'To choose').last().click();
  await expect(found(page)).toContainText(
    'Looks like a card number, but the check digit is wrong.',
  );
});

test('AC-10: a word of my own is found in any letter case', async ({
  page,
}) => {
  await start(page, {
    text: 'BLUE HARBOR and the harborside',
    rows: ['Blue Harbor', 'harbor'],
  });
  await expect(lines(page, 'Replaced and left')).toHaveText([
    /BLUE HARBOR.*Your word/,
  ]);
});

test('AC-11: 50,000 characters fit, and one more leaves the box as it was', async ({
  page,
}) => {
  await start(page, { text: '' });
  const long = 'x'.repeat(50000);
  await box(page).fill(long);
  await expect(box(page)).toHaveValue(long);
  await box(page).fill(`${long}y`);
  await expect(box(page)).toHaveValue(long);
  await expect(page.getByRole('alert')).toHaveText(
    "That's too long. The tool reads up to 50,000 characters.",
  );
});

test('AC-12, AC-13: the copy has the words and what I left, once all is chosen', async ({
  page,
}) => {
  await allow(page);
  await start(page);
  const button = page.getByRole('button', { name: 'Copy the text' });
  await expect(button).toBeDisabled();
  await expect(toCopy(page)).toContainText(
    'Choose what to do with "Maria Lopez" and 2 more.',
  );
  await pick(page, /^Replace: /);
  await expect(
    page.getByRole('button', { name: 'Replace: "Lopez"' }),
  ).toBeFocused();
  await pick(page, 'Leave it: "Lopez"');
  await pick(page, /^Replace: "Tomas/);
  await expect(
    page.getByRole('button', { name: 'The text to copy', exact: true }),
  ).toBeFocused();
  await expectCounts(page, ['4 replaced', '1 left', '0 to choose']);
  expect(await copied(page, 'Copy the text')).toBe(
    'Dear [Person 1],\nAsk Lopez, or mail [Email 1] or [Phone 1].\nRegards,\n[Person 2]',
  );
});

test('the two buttons for all answer what is open', async ({ page }) => {
  await start(page);
  await press(page, 'Leave these 3 as they are');
  await expectCounts(page, ['2 replaced', '3 left', '0 to choose']);
  await expect(lines(page, 'To choose')).toHaveCount(0);
});

test('AC-14: names that are one person become one word, and only when I say so', async ({
  page,
}) => {
  await allow(page);
  await start(page);
  await expect(found(page)).toContainText(
    'Maybe the same person as "Lopez". If so, choose it under "Same as".',
  );
  await pick(page, 'Same as: "Maria Lopez"');
  await page.getByRole('button', { name: 'Lopez', exact: true }).click();
  await press(page, 'Replace: "Tomas Reed"');
  expect(await copied(page, 'Copy the text')).toContain(
    'Dear [Person 1],\nAsk [Person 1], or mail',
  );
  await pick(page, 'Same as: "Maria Lopez"');
  await page.getByRole('button', { name: 'Not the same' }).click();
  await expect(toCopy(page)).toContainText(
    'You changed something after copying.',
  );
});

test('AC-15: a word that is in the text already is not given again', async ({
  page,
}) => {
  await allow(page);
  await start(page, { text: '[Email 1] and kim.otter@brightfen.net' });
  expect(await copied(page, 'Copy the text')).toBe('[Email 1] and [Email 2]');
});

test('AC-16: nothing calls a text safe, and the line to read it is there', async ({
  page,
}) => {
  await start(page);
  await press(page, 'Replace all 3 suggestions');
  await expect(toCopy(page)).toContainText(
    "Read it once yourself. This can miss a name, and it doesn't know what is secret at your work.",
  );
  await expect(toCopy(page)).toContainText(
    'The rest of the story can still show who it is.',
  );
  const said = (await page.getByRole('region', { name: 'Editor' }).innerText())
    .replaceAll('Safe to paste', '')
    .replace(/Like this tool[^]*/, '');
  expect(said).not.toMatch(/\b(?:safe|clean|anonymous|ready to share)\b/i);
});

test('the bar goes to a name that is behind "Show the other"', async ({
  page,
}) => {
  const many = Array.from({ length: 40 }, (_, at) => `kim${at}@brightfen.net`);
  await start(page, {
    text: `${many.join('\n')}\nDear Maria Lopez,\nDear Lopez,`,
  });
  await page.getByRole('button', { name: /^Replace all/ }).click();
  await press(page, 'Go to "Lopez"');
  await expect(
    lines(page, 'Replaced and left').filter({ hasText: /^Lopez/ }),
  ).toBeFocused();
});

test('the heading says so when real values are left in the text', async ({
  page,
}) => {
  await start(page);
  const heading = (name) => toCopy(page).getByRole('heading', { name });
  await press(page, 'Leave these 3 as they are');
  await expect(heading('With real values still in it')).toBeVisible();
  await expect(heading('With made-up words')).toHaveCount(0);
});

test('without one that is left in, the heading names the made-up words', async ({
  page,
}) => {
  await start(page);
  await press(page, 'Replace all 3 suggestions');
  await expect(
    toCopy(page).getByRole('heading', { name: 'With made-up words' }),
  ).toBeVisible();
});

test('a key gets its own advice', async ({ page }) => {
  await start(page, { text: 'password: harbor-Lamp-42' });
  await expect(toCopy(page)).toContainText(
    'Was this key or password ever in an email',
  );
  await expect(callout(page)).not.toContainText('Lamp');
});

test('AC-17: the same text pasted back is the first text again', async ({
  page,
}) => {
  await allow(page);
  await start(page);
  await press(page, 'Replace all 3 suggestions');
  await answer(page)
    .fill(await copyAndOpen(page))
    .catch(() => {});
  const text = await page.evaluate(() => navigator.clipboard.readText());
  await answer(page).fill(text);
  await expect(back(page)).toContainText('Every made-up word was put back.');
  expect(await copied(page, 'Copy the answer')).toBe(MAIL);
});

test('AC-18: an older answer still fits after I hide one more word', async ({
  page,
}) => {
  await allow(page);
  await start(page);
  await press(page, 'Replace all 3 suggestions');
  const text = await copyAndOpen(page);
  await press(page, 'Add a word to hide');
  await field(page, 'Word to hide').fill('Ask');
  await press(page, 'Hide this too');
  await press(page, 'Something else');
  await expect(toCopy(page)).toContainText('[Other 1] [Person 2]');
  await answer(page).fill(text);
  expect(await copied(page, 'Copy the answer')).toBe(MAIL);
});

test('AC-19: what is not exact is listed, and can be put right', async ({
  page,
}) => {
  await allow(page);
  await start(page);
  await press(page, 'Replace all 3 suggestions');
  await copyAndOpen(page);
  await answer(page).fill('Person 1 met [person one] and [Person 9].');
  const list = back(page).getByRole('list', {
    name: "What it couldn't put back",
  });
  await expect(list.getByRole('listitem')).toHaveText([
    /^Person 1line 1/,
    /^\[person one\]line 1/,
    /^\[Person 9\]line 1/,
  ]);
  await pick(page, /^Put it back here: Person 1/);
  await expect(answer(page)).toHaveValue(
    '[Person 1] met [person one] and [Person 9].',
  );
  await expect(list.getByRole('listitem')).toHaveCount(2);
  await expect(back(page)).toContainText('Maria Lopez met');
});

test('AC-20, AC-22: a refresh asks first, and then nothing can be put back', async ({
  page,
  browserName,
}) => {
  await allow(page);
  await start(page);
  await press(page, 'Replace all 3 suggestions');
  const text = await copyAndOpen(page);
  const asked = [];
  page.on('dialog', async (dialog) => {
    asked.push(dialog.type());
    await dialog.accept();
  });
  await page.reload();
  // A phone may not ask.
  if (browserName !== 'webkit') expect(asked).toEqual(['beforeunload']);
  await expect(box(page)).toHaveValue('');
  await page.getByRole('button', { name: 'Put them back' }).click();
  await answer(page).fill(text);
  await expect(page.getByText('The real values are gone')).toBeVisible();
  await expect(back(page)).toContainText('[Person 1]');
});

test('without a text, nothing asks before the page goes', async ({ page }) => {
  let asked = 0;
  page.on('dialog', (dialog) => {
    asked += 1;
    return dialog.accept();
  });
  await start(page, { text: '' });
  await page.reload();
  expect(asked).toBe(0);
});

test('AC-21: nothing of a text is saved, or in a file, the address or the title', async ({
  page,
}) => {
  await allow(page);
  letGo(page);
  await start(page, { rows: ['Kestrel'] });
  await press(page, 'Replace all 3 suggestions');
  const text = await copyAndOpen(page);
  await answer(page).fill(text);
  await expect(back(page)).toContainText('Maria Lopez');
  await page.waitForTimeout(700);
  const files = [
    await everywhere(page),
    (await download(page, 'Download CSV')).text,
    await copied(page, 'Copy as Markdown'),
  ];
  for (const file of files)
    for (const secret of SECRETS) expect(file).not.toContain(secret);
});

test('the text stays while I look at another page of the site', async ({
  page,
}) => {
  await start(page);
  await page.getByRole('link', { name: 'Read the guide' }).click();
  await expect(page).toHaveURL(/guide/);
  await page.goBack();
  if ((await box(page).count()) === 0 || !(await box(page).isVisible()))
    await tool.open(page, 'Mine');
  await expect(box(page)).toHaveValue(MAIL);
});

test('AC-23: after another site, Back gives an empty page', async ({
  page,
}) => {
  letGo(page);
  await start(page);
  await page.goto('about:blank');
  await page.goBack();
  await expect(page.locator('[data-box="text"] textarea')).toHaveValue('');
});

test('AC-24: who reads the private text stands above both buttons', async ({
  page,
}) => {
  await start(page);
  await page.getByText('Like this tool?').click();
  const line = page.getByText(
    'The AI that follows these instructions reads the whole private text.',
  );
  await expect(line).toBeVisible();
  const { y } = await line.boundingBox();
  for (const name of ['Copy instructions', 'Download skill']) {
    const button = await page.getByRole('button', { name }).boundingBox();
    expect(button.y).toBeGreaterThan(y);
  }
});

test('AC-25: words that are not kept are never saved', async ({ page }) => {
  await allow(page);
  await start(page, { text: '', rows: ['Kestrel'], keep: '' });
  // It was saved by the test, and not by the tool.
  await field(page, 'Name of the word list').fill('Other');
  await field(page, 'Name of the word list').press('Enter');
  await press(page, 'Add a word');
  await page.keyboard.type('Lantern');
  await page.waitForTimeout(700);
  expect(await everywhere(page)).not.toMatch(/Lantern|Kestrel/);
  expect(await copied(page, 'Copy as Markdown')).not.toContain('Lantern');
  await expect(page.getByRole('status').first()).toBeVisible();
  const keep = page.getByRole('checkbox', {
    name: 'Keep these words on this device',
  });
  await keep.check();
  await expect.poll(() => everywhere(page)).toContain('Lantern');
  await keep.uncheck();
  await expect.poll(() => everywhere(page)).not.toContain('Lantern');
  await page.reload();
  await expect(field(page, 'Word, word 1')).toHaveCount(0);
});

test('AC-26: Clear everything takes it all, and Undo has nothing', async ({
  page,
}) => {
  await start(page);
  await box(page).press('End');
  await page.keyboard.type(' more');
  await press(page, 'Replace all 3 suggestions');
  await press(page, 'Clear everything');
  await page.getByRole('button', { name: 'Clear everything' }).last().click();
  await expect(box(page)).toBeFocused();
  await expect(box(page)).toHaveValue('');
  await page.keyboard.press('ControlOrMeta+z');
  await expect(box(page)).toHaveValue('');
  await expect(found(page)).toContainText('Paste a text, and see here');
});

test('AC-27: the copy of what was found has no real value', async ({
  page,
}) => {
  await allow(page);
  await start(page);
  await press(page, 'Replace all 3 suggestions');
  const text = await copied(page, 'Copy what was found');
  expect(text).toContain(
    'Replaced: 3 names, 1 email address and 1 phone number.',
  );
  expect(text).toContain('[Person 1]: a name, once.');
  for (const secret of SECRETS) expect(text).not.toContain(secret);
});

test('words that I mark are hidden, and can be kept', async ({ page }) => {
  await start(page, { text: 'The harbor plan. Harbor again.', keep: '' });
  await box(page).focus();
  await box(page).evaluate((field) => field.setSelectionRange(5, 8));
  await press(page, 'Hide this too');
  await press(page, 'A project');
  await expect(box(page)).toBeFocused();
  await expect(lines(page, 'Replaced and left')).toHaveText([
    /harbor.*2 times/,
  ]);
  await lines(page, 'Replaced and left').first().click();
  await page.getByRole('checkbox', { name: 'Keep it in my words' }).check();
  await expect(found(page)).toContainText(
    "It's in your words now, until a refresh.",
  );
});

test('AC-28: the page says how many names were found', async ({ page }) => {
  await start(page);
  await expect(found(page)).toContainText(
    'In our test with made-up English texts it found 42 of 76 names, on January 1, 2027.',
  );
});

test('AC-29: each status has its words, and its button goes there', async ({
  page,
}) => {
  await tool.start(page, [{ title: 'Mine', rows: ['One', '', 'one'] }]);
  await expect(callout(page)).toContainText(
    'Word 2 is empty. Which word is private at your work?',
  );
  await press(page, 'Go to word 2');
  await expect(field(page, 'Word, word 2')).toBeFocused();
  await page.keyboard.type('Two');
  await page.keyboard.press('Tab');
  await expect(callout(page)).toContainText(
    'Words 1 and 3 are the same. Which one stays?',
  );
  await press(page, 'Go to word 3');
  await expect(field(page, 'Word, word 3')).toBeFocused();
});

test('the bar names what is next, and goes there', async ({ page }) => {
  await allow(page);
  await start(page);
  await expect(callout(page)).toContainText(
    'Choose what to do with "Maria Lopez".',
  );
  await press(page, 'Go to "Maria Lopez"');
  await expect(lines(page, 'To choose').first()).toBeFocused();
  expect(await page.locator('[data-mark]').allTextContents()).toEqual([
    'Maria Lopez',
  ]);
  await press(page, 'Replace all 3 suggestions');
  await expect(callout(page)).toContainText(
    'Some names may be one person. Look at them first, or copy the text.',
  );
  await press(page, 'Go to "Lopez"');
  await expect(
    lines(page, 'Replaced and left').filter({ hasText: /^Lopez/ }),
  ).toBeFocused();
  await pick(page, 'Leave it: "Lopez"');
  await press(page, 'Go to the text to copy');
  await copied(page, 'Copy the text');
  await expect(callout(page)).toContainText('When the AI has answered');
});

test('AC-30: with everything there, no callout shows', async ({ page }) => {
  await tool.startGood(page);
  await expect(callout(page)).toHaveCount(0);
  await expectCounts(page, ['2 words']);
});

test('AC-58: neither do a long text and a long word in an answer', async ({
  page,
}) => {
  await allow(page);
  const long = 'x'.repeat(5000);
  await start(page, { text: `${long}@brightfen.net Dear Maria ${long}` });
  for (const line of await lines(page, 'Replaced and left').all())
    await line.click();
  expect(await extraWidth(page)).toBeLessThanOrEqual(0);
  await page.getByRole('button', { name: 'Put them back' }).click();
  await answer(page).fill(`[Person 9] ${long}`);
  await expect(back(page)).toBeVisible();
  expect(await extraWidth(page)).toBeLessThanOrEqual(0);
});

// What the checkers of the finished tool found.
test('a text that is pasted in the title goes to its own box, and is not saved', async ({
  page,
}) => {
  await start(page, { text: '' });
  const title = page.getByRole('textbox', { name: 'Name of the word list' });
  const paste = (text) =>
    title.evaluate((own, typed) => {
      const data = new DataTransfer();
      data.setData('text/plain', typed);
      own.focus();
      const event = new Event('paste', { bubbles: true, cancelable: true });
      // Firefox leaves out what a page puts in it.
      Object.defineProperty(event, 'clipboardData', { value: data });
      own.dispatchEvent(event);
    }, text);
  await paste(MAIL);
  await expect(box(page)).toHaveValue(MAIL);
  await expect(box(page)).toBeFocused();
  await expect(title).not.toHaveValue(/Lopez/);
  // With a text there, nothing is added to it.
  await paste(`${MAIL}\nMore`);
  await expect(box(page)).toHaveValue(MAIL);
  await expect(title).not.toHaveValue(/Lopez/);
  await page.waitForTimeout(700);
  const saved = await page.evaluate(() => JSON.stringify(localStorage));
  expect(saved).not.toContain('Lopez');
});

test('what is copied by hand keeps its words, as with the button', async ({
  page,
}) => {
  await start(page, { text: 'Mail tomas.reed@brightfen.net' });
  await toCopy(page)
    .getByText('Mail [Email 1]')
    .evaluate((own) => {
      getSelection().selectAllChildren(own);
      own.dispatchEvent(new ClipboardEvent('copy', { bubbles: true }));
    });
  await expect(callout(page)).toContainText('When the AI has answered');
  await box(page).fill('Mail maria@brightfen.net');
  await expect(toCopy(page)).toContainText('Mail [Email 2]');
});

test('a blocked clipboard still keeps the words', async ({ page }) => {
  await page.addInitScript(() =>
    Object.defineProperty(navigator, 'clipboard', {
      value: {
        writeText: () => Promise.reject(new Error('blocked')),
        write: () => Promise.reject(new Error('blocked')),
      },
    }),
  );
  await start(page, { text: 'Mail tomas.reed@brightfen.net' });
  await press(page, 'Copy the text');
  await page
    .getByRole('button', { name: 'Put them back', exact: true })
    .click();
  await answer(page).fill('To [Email 1]');
  await expect(back(page)).toContainText('To tomas.reed@brightfen.net');
});

test('an answer that was here before the text keeps its warning', async ({
  page,
}) => {
  await allow(page);
  await start(page, { text: '' });
  await page
    .getByRole('button', { name: 'Put them back', exact: true })
    .click();
  await answer(page).fill('To [Email 1]');
  await expect(page.getByText('The real values are gone')).toBeVisible();
  await box(page).fill('Mail tomas.reed@brightfen.net');
  await expect(page.getByText('The real values are gone')).toHaveCount(0);
  await copied(page, 'Copy the text');
  await expect(
    page.getByText('This answer was here before the text was copied.'),
  ).toBeVisible();
  await answer(page).fill('');
  await answer(page).fill('To [Email 1]');
  await expect(
    page.getByText('This answer was here before the text was copied.'),
  ).toHaveCount(0);
});

test('the bar goes to what was not put back', async ({ page }) => {
  await allow(page);
  await start(page, { text: 'Mail tomas.reed@brightfen.net' });
  await copyAndOpen(page);
  await answer(page).fill('To (Email 1)');
  await expect(callout(page)).toContainText('1 word is not put back yet.');
  await press(page, 'Go to what was not put back');
  await expect(
    page.getByRole('heading', { name: /^What it couldn't put back/ }),
  ).toBeFocused();
});

test('Enter after a word to hide opens its kinds, and the word can be kept', async ({
  page,
}) => {
  await start(page, { text: 'Ask about Kestrel', keep: '' });
  await press(page, 'Add a word to hide');
  await field(page, 'Word to hide').fill('Kestrel');
  await field(page, 'Word to hide').press('Enter');
  await press(page, 'A project');
  const line = lines(page, 'Replaced and left').filter({ hasText: 'Kestrel' });
  await expect(line).toContainText('[Project 1]');
  await line.click();
  await page.getByLabel('Keep it in my words').check();
  await press(page, 'Keep your words on this device');
  await expect(
    page.getByLabel('Keep these words on this device'),
  ).toBeChecked();
});

test('no field for my own words asks the browser to check the spelling', async ({
  page,
}) => {
  await start(page);
  const checked = () =>
    page.evaluate(() =>
      [...document.querySelectorAll('[data-safe] textarea, [data-safe] input')]
        // The search for a tool and the text for an agent hold none of them.
        .filter(
          (own) =>
            !own.readOnly && own.getAttribute('aria-label') !== 'Find a tool',
        )
        .filter((own) => own.type !== 'checkbox' && own.spellcheck)
        .map((own) => own.getAttribute('aria-label') ?? own.id),
    );
  expect(await checked()).toEqual([]);
});

// The same work on a build like the live one. What works the same everywhere is tested
// above, on a preview.
test.describe('the live site', () => {
  test.use({ baseURL: LIVE });
  test('AC-59: everything of this tool is there', ({ page }) =>
    expectOpen(page, {
      id: 'safe-to-paste',
      name: 'Safe to paste',
      need: 'remove names before chatgpt',
    }));
  test('AC-59: the samples open', ({ page }) => check.samples(page));
  test('AC-59: a CSV comes back whole', ({ page }) => check.csvBack(page));
  test('AC-59: copied Markdown comes back whole', ({ page }) =>
    check.markdownBack(page));
  test('AC-59: import adds, and Undo takes only that back', ({ page }) =>
    check.importAdds(page));
  test('AC-59: the example in the skill imports', ({ page }) =>
    check.skillExample(page));
  test('AC-59: everything works with only a keyboard', ({ page }) =>
    check.keyboard(page));
  test('AC-59: the longest texts never scroll the page sideways', ({ page }) =>
    check.narrow(page));
});

test('a text pasted in the title is never lost without a word', async ({
  page,
}) => {
  await start(page, { text: 'Mail tomas.reed@brightfen.net' });
  const title = page.locator('[data-title]');
  const paste = (text) =>
    title.evaluate((field, words) => {
      const event = new Event('paste', { bubbles: true, cancelable: true });
      Object.defineProperty(event, 'clipboardData', {
        value: { getData: () => words },
      });
      field.dispatchEvent(event);
    }, text);
  await paste('Dear Maria,\nhello');
  await expect(
    page.getByText('so what you pasted in the title was not added'),
  ).toBeVisible();
  await expect(box(page)).toHaveValue('Mail tomas.reed@brightfen.net');
  await box(page).fill('');
  await expect(
    page.getByText('so what you pasted in the title was not added'),
  ).toHaveCount(0);
  await paste('Maria Lopez 212-555-0147');
  await expect(box(page)).toHaveValue('Maria Lopez 212-555-0147');
  await expect(title).not.toHaveValue(/0147/);
});

test('a part of a link that stays in the text can be hidden', async ({
  page,
}) => {
  const text = 'See https://vexlo.io/a?turkey=abcdef123456 now';
  await start(page, { text });
  await page
    .getByRole('button', { name: /^Leave/ })
    .first()
    .click();
  const at = text.indexOf('abcdef123456');
  await box(page).evaluate(
    (field, [from, to]) => {
      field.focus();
      field.setSelectionRange(from, to);
    },
    [at, at + 12],
  );
  await expect(
    page.getByRole('button', { name: 'Hide this too' }),
  ).toBeVisible();
});
