import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';

const isPhone = (page) => page.viewportSize().width < 700;
const list = (page) => page.getByRole('list', { name: 'Your stories' });
const story = (page, name) => list(page).getByRole('button', { name });
const titleField = (page) => page.getByRole('textbox', { name: 'Story title' });
const who = (page) => page.getByRole('textbox', { name: 'Who is this for?' });
const what = (page) =>
  page.getByRole('textbox', { name: 'What do they want?' });
const why = (page) =>
  page.getByRole('textbox', { name: 'Why does it matter?' });
const editor = (page) => page.getByRole('region', { name: 'Editor' });

// On a phone the editor covers the list.
async function showList(page) {
  await expect(page.getByRole('main')).toBeVisible();
  if (isPhone(page) && (await editor(page).isVisible())) {
    await page.getByRole('button', { name: 'Back to your stories' }).click();
  }
  await expect(list(page)).toBeVisible();
}

async function newStory(page, title) {
  await showList(page);
  await page.getByRole('button', { name: 'New story' }).click();
  await titleField(page).fill(title);
  await titleField(page).press('Enter');
}

test.beforeEach(async ({ page }) => {
  await page.goto('/tools/user-story-writer');
  await page.getByRole('button', { name: 'Write your first story' }).click();
  await expect(titleField(page)).toBeVisible();
});

test('AC-1: the first story is created, selected and open', async ({
  page,
}) => {
  await expect(titleField(page)).toBeVisible();
  await expect(titleField(page)).toHaveValue('Untitled story');
  await showList(page);
  await expect(list(page).getByRole('listitem')).toHaveCount(1);
  const first = story(page, 'Untitled story');
  await expect(first).toHaveAttribute('aria-current', 'true');
  await expect(first).toContainText('Finish the sentence');
});

test('new stories go on top, are selected and are counted', async ({
  page,
}) => {
  await newStory(page, 'Second');
  await showList(page);
  await expect(list(page).getByRole('button')).toHaveText([
    /^Second/,
    /^Untitled story/,
  ]);
  await expect(story(page, 'Second')).toHaveAttribute('aria-current', 'true');
  await expect(
    page.getByRole('heading', { name: 'Your stories 2' }),
  ).toBeVisible();
});

test('selecting a story opens it and marks it', async ({ page }) => {
  await newStory(page, 'Second');
  await showList(page);
  await story(page, 'Untitled story').click();
  await expect(titleField(page)).toHaveValue('Untitled story');
  await showList(page);
  const selected = list(page).locator('[aria-current="true"]');
  await expect(selected).toHaveCount(1);
  await expect(selected).toContainText('Untitled story');
  await expect(selected).toHaveCSS('background-color', 'rgb(246, 214, 107)');
});

test('leaving the title saves it', async ({ page }) => {
  await titleField(page).fill('Renamed');
  await titleField(page).blur();
  await showList(page);
  await expect(story(page, 'Renamed')).toBeVisible();
});

test('going to another story saves the title to the right one', async ({
  page,
}) => {
  await newStory(page, 'Second');
  await titleField(page).fill('Second, edited');
  await showList(page);
  await story(page, 'Untitled story').click();
  await expect(titleField(page)).toHaveValue('Untitled story');
  await showList(page);
  await expect(story(page, 'Second, edited')).toBeVisible();
});

test('Escape undoes typing, and clearing a title brings back the default', async ({
  page,
}) => {
  await titleField(page).fill('Oops');
  await titleField(page).press('Escape');
  await expect(titleField(page)).toHaveValue('Untitled story');

  await titleField(page).fill('Mine');
  await titleField(page).press('Enter');
  await expect(titleField(page)).toHaveValue('Mine');
  await titleField(page).fill('');
  await titleField(page).press('Enter');
  await expect(titleField(page)).toHaveValue('Untitled story');
});

test('AC-5: the title does not accept an 81st character', async ({ page }) => {
  const eighty = 'x'.repeat(80);
  await titleField(page).fill(eighty);
  await titleField(page).press('End');
  await page.keyboard.type('y');
  await expect(titleField(page)).toHaveValue(eighty);
});

test('a long title never makes the page scroll sideways', async ({ page }) => {
  await titleField(page).fill('x'.repeat(80));
  await titleField(page).press('Enter');
  const overflow = () =>
    page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
  expect(await overflow()).toBeLessThanOrEqual(0);
  await showList(page);
  expect(await overflow()).toBeLessThanOrEqual(0);
});

test('stories can be made, opened and renamed by keyboard', async ({
  page,
}) => {
  await showList(page);
  const add = page.getByRole('button', { name: 'New story' });
  await add.focus();
  await page.keyboard.press('Enter');
  if (isPhone(page)) {
    // Focus lands on the editor, so the phone keyboard does not pop up.
    await expect(editor(page)).toBeFocused();
    // Back, the title, two export buttons, then the sentence.
    for (let i = 0; i < 5; i += 1) await page.keyboard.press('Tab');
  }
  await expect(who(page)).toBeFocused();
  for (let i = 0; i < 3; i += 1) await page.keyboard.press('Shift+Tab');
  await expect(titleField(page)).toBeFocused();
  await expect(titleField(page)).toHaveCSS('outline-style', 'solid');
  await titleField(page).fill('By keyboard');
  await page.keyboard.press('Enter');

  await showList(page);
  await add.focus();
  await page.keyboard.press('Tab');
  await expect(story(page, 'By keyboard')).toBeFocused();
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  await expect(titleField(page)).toHaveValue('Untitled story');
});

test('an empty sentence shows its prompts, and is finished by keyboard', async ({
  page,
}) => {
  await expect(who(page)).toHaveAttribute('placeholder', 'who is this for?');
  await expect(what(page)).toHaveAttribute('placeholder', 'what do they want?');
  await expect(why(page)).toHaveAttribute('placeholder', 'why does it matter?');

  await who(page).focus();
  await page.keyboard.type('analyst');
  await page.keyboard.press('Enter');
  await expect(what(page)).toBeFocused();
  await page.keyboard.type('a clear story');
  await page.keyboard.press('Enter');
  await expect(why(page)).toBeFocused();
  await page.keyboard.type('it can be tested');

  await expect(
    page.getByRole('group', { name: 'Story sentence' }),
  ).toContainText(/As a .*, I want .*, so that .*\./s);
  await showList(page);
  await expect(story(page, 'a clear story')).toContainText('No checks yet');
});

test('AC-2: the title follows the first six words of what', async ({
  page,
}) => {
  await what(page).fill('one two three four five six seven');
  await expect(titleField(page)).toHaveValue('one two three four five six');
  await what(page).fill('changed');
  await expect(titleField(page)).toHaveValue('changed');
});

test('AC-3: a renamed story keeps its title when what changes', async ({
  page,
}) => {
  await titleField(page).fill('Mine');
  await titleField(page).press('Enter');
  await what(page).fill('something else');
  await expect(titleField(page)).toHaveValue('Mine');
});

test('Escape puts back what a part said before typing', async ({ page }) => {
  await what(page).fill('first version');
  await who(page).focus();
  await what(page).focus();
  await what(page).fill('second version');
  await expect(titleField(page)).toHaveValue('second version');
  await page.keyboard.press('Escape');
  await expect(what(page)).toHaveValue('first version');
  await expect(titleField(page)).toHaveValue('first version');
});

test('parts stop at their limits and turn line breaks into spaces', async ({
  page,
}) => {
  for (const [part, limit] of [
    [who(page), 120],
    [what(page), 240],
    [why(page), 240],
  ]) {
    await part.fill('x'.repeat(limit));
    await part.press('End');
    await page.keyboard.type('y');
    await expect(part).toHaveValue('x'.repeat(limit));
    await part.fill('one\ntwo');
    await expect(part).toHaveValue('one two');
  }
});

test('each story keeps its own sentence', async ({ page }) => {
  await who(page).fill('first person');
  await newStory(page, 'Second');
  await expect(who(page)).toHaveValue('');
  await showList(page);
  await story(page, 'Untitled story').click();
  await expect(who(page)).toHaveValue('first person');
});

test('long parts show all their text without sideways scroll', async ({
  page,
}) => {
  const words = 'several words that go on '.repeat(9).trim();
  for (const text of [words, 'x'.repeat(240)]) {
    await what(page).fill(text);
    const hidden = await what(page).evaluate(
      (field) => field.scrollHeight - field.clientHeight,
    );
    expect(hidden).toBeLessThanOrEqual(1);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
  }
});

const cell = (page, column, row) =>
  page.getByRole('textbox', { name: `${column}, check ${row}` });
const kind = (page, row) =>
  page.getByRole('combobox', { name: `Kind, check ${row}` });
const addButton = (page) => page.getByRole('button', { name: 'Add a check' });
const rows = (page) =>
  page.getByRole('table', { name: 'Checks' }).locator('tbody tr');

async function fillSentence(page, whyText = 'it can be tested') {
  await who(page).fill('analyst');
  await what(page).fill('a clear story');
  await why(page).fill(whyText);
}

async function addCheck(page, checkKind, texts = ['a', 'b', 'c']) {
  await addButton(page).click();
  const row = await rows(page).count();
  await kind(page, row).selectOption({ label: checkKind });
  await cell(page, 'Given', row).fill(texts[0]);
  await cell(page, 'When', row).fill(texts[1]);
  await cell(page, 'Then', row).fill(texts[2]);
}

// Looks in the list, then goes back to the editor on a phone.
async function expectStatus(page, status) {
  await showList(page);
  const open = list(page).locator('[aria-current="true"]');
  await expect(open).toContainText(status);
  if (isPhone(page)) await open.click();
}

test('AC-6: an empty why wins over complete checks', async ({ page }) => {
  await fillSentence(page, '');
  await addCheck(page, 'It allows');
  await addCheck(page, 'It refuses');
  await addCheck(page, 'Edge case');
  await expectStatus(page, 'Finish the sentence');
  await why(page).fill('now it is finished');
  await expectStatus(page, 'Ready');
});

test('AC-7, AC-8, AC-9: the status follows the checks', async ({ page }) => {
  await fillSentence(page);
  await expectStatus(page, 'No checks yet');
  await addCheck(page, 'It allows');
  await expectStatus(page, 'Nothing refused yet');
  await addCheck(page, 'It refuses');
  await expectStatus(page, 'Needs an edge case');
  await addCheck(page, 'Edge case');
  await expectStatus(page, 'Ready');
});

test('AC-10: a refuse check with an empty Then does not count', async ({
  page,
}) => {
  await fillSentence(page);
  await addCheck(page, 'It refuses', ['a', 'b', '']);
  await expectStatus(page, 'Nothing refused yet');
  await cell(page, 'Then', 1).fill('c');
  await expectStatus(page, 'Nothing allowed yet');
});

test('AC-12: changing the kind updates the status at once', async ({
  page,
}) => {
  await fillSentence(page);
  await addCheck(page, 'It allows');
  await expectStatus(page, 'Nothing refused yet');
  await kind(page, 1).selectOption({ label: 'It refuses' });
  await expectStatus(page, 'Nothing allowed yet');
});

test('new checks take the kind that is missing and are ready to type in', async ({
  page,
}) => {
  await expect(page.getByRole('table')).toHaveCount(0);
  for (const [row, value] of [
    [1, 'allow'],
    [2, 'refuse'],
    [3, 'edge'],
    [4, 'allow'],
  ]) {
    await addButton(page).click();
    await expect(kind(page, row)).toHaveValue(value);
    await expect(cell(page, 'Given', row)).toBeFocused();
  }
});

test('a check can be written by keyboard alone', async ({ page }) => {
  await addButton(page).focus();
  await page.keyboard.press('Enter');
  for (const text of ['one', 'two', 'three']) {
    await page.keyboard.type(text);
    await page.keyboard.press('Enter');
  }
  await expect(cell(page, 'Given', 1)).toHaveValue('one');
  await expect(cell(page, 'When', 1)).toHaveValue('two');
  await expect(cell(page, 'Then', 1)).toHaveValue('three');

  await cell(page, 'Given', 1).focus();
  await page.keyboard.press('Shift+Tab');
  await expect(kind(page, 1)).toBeFocused();
  await expect(kind(page, 1)).toHaveCSS('outline-style', 'solid');
  await page.keyboard.press('ArrowDown');
  await expect(kind(page, 1)).toHaveValue('refuse');
});

test('Escape undoes a cell, and cells stop at 240 characters', async ({
  page,
}) => {
  await addCheck(page, 'It allows');
  await cell(page, 'When', 1).focus();
  await cell(page, 'When', 1).fill('changed');
  await page.keyboard.press('Escape');
  await expect(cell(page, 'When', 1)).toHaveValue('b');

  await cell(page, 'When', 1).fill('x'.repeat(240));
  await cell(page, 'When', 1).press('End');
  await page.keyboard.type('y');
  await expect(cell(page, 'When', 1)).toHaveValue('x'.repeat(240));
});

test('deleting removes the right check and focus stays close', async ({
  page,
}) => {
  await addCheck(page, 'It allows', ['first', 'b', 'c']);
  await addCheck(page, 'It refuses', ['second', 'b', 'c']);
  await addCheck(page, 'Edge case', ['third', 'b', 'c']);
  const remove = (row) =>
    page.getByRole('button', { name: `Delete check ${row}` });

  await remove(2).click();
  await expect(rows(page)).toHaveCount(2);
  await expect(cell(page, 'Given', 1)).toHaveValue('first');
  await expect(cell(page, 'Given', 2)).toHaveValue('third');
  await expect(remove(2)).toBeFocused();

  await page.keyboard.press('Enter');
  await expect(remove(1)).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('table')).toHaveCount(0);
  await expect(addButton(page)).toBeFocused();
});

test('each story keeps its own checks', async ({ page }) => {
  await addCheck(page, 'It allows', ['mine', 'b', 'c']);
  await newStory(page, 'Second');
  await expect(page.getByRole('table')).toHaveCount(0);
  await showList(page);
  await story(page, 'Untitled story').click();
  await expect(cell(page, 'Given', 1)).toHaveValue('mine');
});

test('AC-23: the table scrolls inside its own box, never the page', async ({
  page,
}) => {
  await addCheck(page, 'It allows', [
    'x'.repeat(240),
    'words '.repeat(40),
    'c',
  ]);
  const { pageOverflow, tableOverflow } = await page.evaluate(() => {
    const box = document.querySelector('table').parentElement;
    return {
      pageOverflow: document.documentElement.scrollWidth - window.innerWidth,
      tableOverflow: box.scrollWidth - box.clientWidth,
    };
  });
  expect(pageOverflow).toBeLessThanOrEqual(0);
  if (page.viewportSize().width >= 1280) expect(tableOverflow).toBe(0);
  else expect(tableOverflow).toBeGreaterThan(0);
  await page.getByRole('button', { name: 'Delete check 1' }).click();
  await expect(page.getByRole('table')).toHaveCount(0);
});

const callout = (page) => page.getByRole('region', { name: 'What is missing' });
const calloutButton = (page, name) =>
  callout(page).getByRole('button', { name, exact: true });
const counts = (page) =>
  page.getByRole('list', { name: 'Counts' }).getByRole('listitem');

test('AC-9: a ready story shows no callout', async ({ page }) => {
  await fillSentence(page);
  await addCheck(page, 'It allows');
  await addCheck(page, 'It refuses');
  await addCheck(page, 'Edge case', ['a', 'b', '']);
  await expect(callout(page)).toBeVisible();
  await cell(page, 'Then', 3).fill('c');
  await expect(callout(page)).toHaveCount(0);
});

test('AC-11: "Add an edge case" adds one, ready to type in', async ({
  page,
}) => {
  await fillSentence(page);
  await addCheck(page, 'It allows');
  await addCheck(page, 'It refuses');
  await calloutButton(page, 'Add an edge case').click();
  await expect(rows(page)).toHaveCount(3);
  await expect(kind(page, 3)).toHaveValue('edge');
  await expect(cell(page, 'Given', 3)).toBeFocused();
});

test('AC-12: changing a kind updates the counts at once', async ({ page }) => {
  await addCheck(page, 'It allows');
  await expect(counts(page)).toHaveText([
    '1 check',
    '0 refuse',
    '1 allows',
    '0 edge cases',
  ]);
  await kind(page, 1).selectOption({ label: 'It refuses' });
  await expect(counts(page)).toHaveText([
    '1 check',
    '1 refuses',
    '0 allow',
    '0 edge cases',
  ]);
});

test('AC-13: a story with no checks counts zero, and so does an unfinished one', async ({
  page,
}) => {
  const zeros = ['0 checks', '0 refuse', '0 allow', '0 edge cases'];
  await expect(counts(page)).toHaveText(zeros);
  await addCheck(page, 'It allows', ['a', 'b', '']);
  await expect(counts(page)).toHaveText(zeros);
});

test('the callout leads a new story to ready, by keyboard alone', async ({
  page,
}) => {
  const press = async (name) => {
    // The callout comes right after "Add a check".
    await addButton(page).focus();
    await page.keyboard.press('Tab');
    await expect(calloutButton(page, name)).toBeFocused();
    await expect(calloutButton(page, name)).toHaveCSS(
      'outline-color',
      'rgb(246, 214, 107)',
    );
    await page.keyboard.press('Enter');
  };
  const type = async (texts) => {
    for (const text of texts) {
      await page.keyboard.type(text);
      await page.keyboard.press('Enter');
    }
  };

  await who(page).fill('analyst');
  await press('Finish the sentence');
  await expect(what(page)).toBeFocused();
  await type(['a clear story', 'it can be tested']);
  for (const [index, name] of [
    'Add an allowing case',
    'Add a refusing case',
    'Add an edge case',
  ].entries()) {
    await press(name);
    await expect(cell(page, 'Given', index + 1)).toBeFocused();
    await type(['one', 'two', 'three']);
  }
  await expect(callout(page)).toHaveCount(0);
  await expectStatus(page, 'Ready');
});

test('an unfinished check is finished, not added twice', async ({ page }) => {
  await fillSentence(page);
  await addCheck(page, 'It allows');
  await addCheck(page, 'It refuses', ['a', '', '']);
  await calloutButton(page, 'Finish the refusing case').click();
  await expect(cell(page, 'When', 2)).toBeFocused();
  await expect(rows(page)).toHaveCount(2);
});

test('the callout and counts fit the page', async ({ page }) => {
  await fillSentence(page);
  await addCheck(page, 'It allows');
  await addCheck(page, 'It refuses');
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
  const message = await callout(page).getByRole('paragraph').boundingBox();
  const button = await calloutButton(page, 'Add an edge case').boundingBox();
  if (isPhone(page)) {
    expect(button.y).toBeGreaterThanOrEqual(message.y + message.height);
    expect(button.height).toBeGreaterThanOrEqual(44);
  } else {
    expect(button.x).toBeGreaterThanOrEqual(message.x + message.width);
  }
});

const KEY = 'aw:user-story-writer:v1';
const TOOL = '/tools/user-story-writer';
const notice = (page) => page.getByRole('alert');
const press = (page, name) =>
  page.getByRole('button', { name, exact: true }).click();
const savedText = (page) =>
  page.evaluate((key) => localStorage.getItem(key), KEY);
const expectSaved = (page, text) =>
  expect.poll(() => savedText(page)).toContain(text);

// Opens the selected story if a phone is showing the list.
async function openSelected(page) {
  await expect(page.getByRole('main')).toBeVisible();
  if (isPhone(page) && !(await editor(page).isVisible())) {
    await list(page).locator('[aria-current="true"]').click();
  }
}

test('AC-14: a refresh keeps the work and the selected story', async ({
  page,
}) => {
  await fillSentence(page);
  await addCheck(page, 'It refuses', ['one', 'two', 'three']);
  await newStory(page, 'Second');
  await showList(page);
  await story(page, 'a clear story').click();
  await page.waitForTimeout(1000);
  await page.reload();
  await showList(page);
  await expect(list(page).getByRole('button')).toHaveCount(2);
  await expect(story(page, 'a clear story')).toHaveAttribute(
    'aria-current',
    'true',
  );
  await openSelected(page);
  await expect(who(page)).toHaveValue('analyst');
  await expect(kind(page, 1)).toHaveValue('refuse');
  await expect(cell(page, 'Then', 1)).toHaveValue('three');
  await expect(notice(page)).toHaveCount(0);
});

test('leaving the page at once loses nothing, not even a title', async ({
  page,
}) => {
  await titleField(page).fill('Half typed');
  await page.reload();
  await showList(page);
  await expect(story(page, 'Half typed')).toBeVisible();
});

test('leaving for another page of the site loses nothing', async ({ page }) => {
  await who(page).fill('someone');
  await page.getByRole('link', { name: 'Analyst Workbench' }).click();
  await expect(editor(page)).toHaveCount(0);
  await page.goBack();
  await openSelected(page);
  await expect(who(page)).toHaveValue('someone');
});

test('Escape brings a title back to following the sentence', async ({
  page,
}) => {
  await titleField(page).fill('Oops');
  await page.keyboard.press('Escape');
  await what(page).fill('a clear story');
  await expect(titleField(page)).toHaveValue('a clear story');
});

for (const [name, words] of [
  ['SecurityError', 'blocking storage'],
  ['QuotaExceededError', 'storage is full'],
  ['UnknownError', 'could not be saved. Keep this page open.'],
]) {
  test(`AC-15: a failed save says so and keeps the work: ${name}`, async ({
    page,
  }) => {
    await page.evaluate((error) => {
      const { setItem } = Storage.prototype;
      window.repair = () => {
        Storage.prototype.setItem = setItem;
      };
      Storage.prototype.setItem = () => {
        throw new DOMException('Refused', error);
      };
    }, name);
    await fillSentence(page);
    await expect(notice(page)).toContainText('Your work could not be saved.');
    await expect(notice(page)).toContainText(words);
    await expect(who(page)).toHaveValue('analyst');
    await press(page, 'Try again');
    await expect(notice(page)).toBeVisible();
    await expect(why(page)).toHaveValue('it can be tested');

    await page.evaluate(() => window.repair());
    await press(page, 'Try again');
    await expect(notice(page)).toHaveCount(0);
    await expect(page.getByRole('main')).toBeFocused();
    await expectSaved(page, 'it can be tested');
  });
}

test('AC-15: the tool works when storage is blocked from the start', async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw new DOMException('Blocked', 'SecurityError');
      },
    });
  });
  await page.reload();
  await press(page, 'Write your first story');
  await who(page).fill('analyst');
  await expect(notice(page)).toContainText('blocking storage');
  await expect(who(page)).toHaveValue('analyst');
  await expect(who(page)).toBeFocused();
});

for (const [name, bad] of [
  ['broken text', '{"stories":[{"ti'],
  ['the wrong shape', '{"stories":"none"}'],
]) {
  test(`unreadable work is kept until "Start again": ${name}`, async ({
    page,
  }) => {
    await expectSaved(page, 'Untitled story');
    await page.evaluate(
      ([key, text]) => localStorage.setItem(key, text),
      [KEY, bad],
    );
    await page.reload();
    await expect(notice(page)).toContainText('could not be read');
    await press(page, 'Write your first story');
    await who(page).fill('someone new');
    await page.waitForTimeout(600);
    expect(await savedText(page)).toBe(bad);

    const [download] = await Promise.all([
      page.waitForEvent('download'),
      press(page, 'Download the saved file'),
    ]);
    const chunks = [];
    for await (const chunk of await download.createReadStream()) {
      chunks.push(chunk);
    }
    expect(Buffer.concat(chunks).toString()).toBe(bad);

    await press(page, 'Start again');
    await expect(notice(page)).toHaveCount(0);
    await expect(who(page)).toHaveValue('someone new');
    await expectSaved(page, 'someone new');
  });
}

async function secondTab(page, person) {
  await who(page).fill('first tab');
  await expectSaved(page, 'first tab');
  const other = await page.context().newPage();
  await other.goto(TOOL);
  await openSelected(other);
  await who(other).fill(person);
  await expectSaved(other, person);
  return other;
}

test('two tabs: the newer stories can be loaded', async ({ page }) => {
  await secondTab(page, 'second tab');
  await expect(notice(page)).toContainText('changed in another tab');
  await who(page).fill('not saved');
  await page.waitForTimeout(600);
  expect(await savedText(page)).toContain('second tab');
  await press(page, 'Load the newer stories');
  await expect(notice(page)).toHaveCount(0);
  await expect(who(page)).toHaveValue('second tab');
  await who(page).fill('saving again');
  await expectSaved(page, 'saving again');
});

test('two tabs: what is here can be kept, and the other tab is told', async ({
  page,
}) => {
  const other = await secondTab(page, 'second tab');
  await expect(notice(page)).toBeVisible();
  await press(page, 'Keep what is here');
  await expect(notice(page)).toHaveCount(0);
  await expectSaved(page, 'first tab');
  await expect(notice(other)).toContainText('changed in another tab');
  await expect(who(other)).toHaveValue('second tab');
});

test('two tabs: only opening another story is not a change', async ({
  page,
}) => {
  await newStory(page, 'Second');
  await expectSaved(page, 'Second');
  const other = await page.context().newPage();
  await other.goto(TOOL);
  await story(other, 'Untitled story').click();
  await other.waitForTimeout(600);
  await expect(notice(page)).toHaveCount(0);
});

test('the notice fits the page and is used by keyboard', async ({ page }) => {
  await expectSaved(page, 'Untitled story');
  await page.evaluate((key) => localStorage.setItem(key, '{'), KEY);
  await page.reload();
  await expect(notice(page)).toBeVisible();
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
  const again = page.getByRole('button', { name: 'Start again' });
  await page.getByRole('button', { name: 'Download the saved file' }).focus();
  await page.keyboard.press('Tab');
  await expect(again).toBeFocused();
  await expect(again).toHaveCSS('outline-style', 'solid');
  await page.keyboard.press('Enter');
  await expect(notice(page)).toHaveCount(0);
});

const undo = (page) => page.getByRole('button', { name: 'Undo', exact: true });
const titles = (page) =>
  list(page)
    .getByRole('button')
    .evaluateAll((items) => items.map((item) => item.firstChild.textContent));

async function threeStories(page) {
  await titleField(page).fill('Bottom');
  await newStory(page, 'Middle');
  await fillSentence(page);
  await addCheck(page, 'It allows', ['one', 'two', 'three']);
  await addCheck(page, 'It refuses', ['four', 'five', 'six']);
  await newStory(page, 'Top');
  await showList(page);
  await story(page, 'Middle').click();
}

test('AC-4: a deleted story comes back in its place with its checks', async ({
  page,
}) => {
  await threeStories(page);
  await press(page, 'Delete story');
  await expect(page.getByRole('status')).toContainText('Deleted.');
  await expect(list(page)).toBeVisible();
  expect(await titles(page)).toEqual(['Top', 'Bottom']);
  await expect(list(page).locator('[aria-current="true"]')).toContainText(
    'Bottom',
  );
  await undo(page).click();
  await expect(undo(page)).toHaveCount(0);
  await expect(titleField(page)).toHaveValue('Middle');
  await expect(rows(page)).toHaveCount(2);
  await expect(cell(page, 'Then', 2)).toHaveValue('six');
  await showList(page);
  expect(await titles(page)).toEqual(['Top', 'Middle', 'Bottom']);
  await page.reload();
  await showList(page);
  await expect.poll(() => titles(page)).toEqual(['Top', 'Middle', 'Bottom']);
});

test('deleting the only story shows the first screen, and Undo returns', async ({
  page,
}) => {
  await titleField(page).fill('Only one');
  await press(page, 'Delete story');
  await expect(
    page.getByRole('button', { name: 'Write your first story' }),
  ).toBeVisible();
  await undo(page).click();
  await expect(titleField(page)).toBeVisible();
  await expect(titleField(page)).toHaveValue('Only one');
});

test('a deleted check comes back in its place, and later edits stay', async ({
  page,
}) => {
  await addCheck(page, 'It allows', ['first', 'b', 'c']);
  await addCheck(page, 'It refuses', ['second', 'b', 'c']);
  await press(page, 'Delete check 1');
  await who(page).fill('typed later');
  await undo(page).click();
  await expect(rows(page)).toHaveCount(2);
  await expect(cell(page, 'Given', 1)).toHaveValue('first');
  await expect(cell(page, 'Given', 1)).toBeFocused();
  await expect(cell(page, 'Given', 2)).toHaveValue('second');
  await expect(who(page)).toHaveValue('typed later');
});

test('undoing a check opens its story again', async ({ page }) => {
  await addCheck(page, 'It allows', ['mine', 'b', 'c']);
  await press(page, 'Delete check 1');
  await newStory(page, 'Second');
  await undo(page).click();
  await expect(titleField(page)).toHaveValue('Untitled story');
  await expect(cell(page, 'Given', 1)).toHaveValue('mine');
});

test('only the last delete can be undone', async ({ page }) => {
  await addCheck(page, 'It allows', ['first', 'b', 'c']);
  await addCheck(page, 'It refuses', ['second', 'b', 'c']);
  await press(page, 'Delete check 1');
  await press(page, 'Delete check 1');
  await expect(undo(page)).toHaveCount(1);
  await undo(page).click();
  await expect(undo(page)).toHaveCount(0);
  await expect(rows(page)).toHaveCount(1);
  await expect(cell(page, 'Given', 1)).toHaveValue('second');
});

test('Undo stays 8 seconds, and waits while the pointer or focus is on it', async ({
  page,
}) => {
  await page.clock.install();
  await page.reload();
  await openSelected(page);
  const deleteOne = async () => {
    await addButton(page).click();
    await press(page, 'Delete check 1');
    await expect(undo(page)).toBeVisible();
  };

  await deleteOne();
  await page.clock.runFor(7500);
  await expect(undo(page)).toBeVisible();
  await page.clock.runFor(1000);
  await expect(undo(page)).toHaveCount(0);

  await deleteOne();
  await undo(page).hover();
  await page.clock.runFor(20000);
  await expect(undo(page)).toBeVisible();
  await page.mouse.move(0, 0);
  await page.clock.runFor(8500);
  await expect(undo(page)).toHaveCount(0);

  await deleteOne();
  await undo(page).focus();
  await page.clock.runFor(20000);
  await expect(undo(page)).toBeVisible();
  await addButton(page).focus();
  await page.clock.runFor(8500);
  await expect(undo(page)).toHaveCount(0);
});

test('a story is deleted and brought back by keyboard', async ({ page }) => {
  await titleField(page).fill('By keyboard');
  await newStory(page, 'Second');
  const remove = page.getByRole('button', { name: 'Delete story' });
  await remove.focus();
  await page.keyboard.press('Enter');
  await expect(undo(page)).toBeVisible();
  if (isPhone(page)) {
    // Focus went back to where the editor was opened from. After it come one
    // story, import and two backup buttons.
    await expect(page.getByRole('button', { name: 'New story' })).toBeFocused();
    for (let i = 0; i < 4; i += 1) await page.keyboard.press('Tab');
  }
  await page.keyboard.press('Tab');
  await expect(undo(page)).toBeFocused();
  await expect(undo(page)).toHaveCSS('outline-color', 'rgb(246, 214, 107)');
  await page.keyboard.press('Enter');
  await expect(titleField(page)).toHaveValue('Second');
  await expect(
    isPhone(page) ? editor(page) : page.getByRole('main'),
  ).toBeFocused();
});

test('duplicating copies the story and opens the copy', async ({ page }) => {
  await fillSentence(page);
  await addCheck(page, 'It refuses', ['one', 'two', 'three']);
  await press(page, 'Duplicate story');
  await expect(titleField(page)).toHaveValue('Copy of a clear story');
  await expect(titleField(page)).toBeFocused();
  await expect(who(page)).toHaveValue('analyst');
  await expect(kind(page, 1)).toHaveValue('refuse');
  await cell(page, 'Then', 1).fill('changed');
  await what(page).fill('something else');
  await expect(titleField(page)).toHaveValue('Copy of a clear story');

  await showList(page);
  expect(await titles(page)).toEqual([
    'Copy of a clear story',
    'a clear story',
  ]);
  await list(page).getByRole('button').nth(1).click();
  await expect(what(page)).toHaveValue('a clear story');
  await expect(cell(page, 'Then', 1)).toHaveValue('three');
});

async function download(page, name) {
  const [file] = await Promise.all([
    page.waitForEvent('download'),
    press(page, name),
  ]);
  const bytes = await readFile(await file.path());
  return {
    name: file.suggestedFilename(),
    bytes,
    text: bytes.toString('utf8'),
  };
}

async function chooseFile(page, button, name, content) {
  const [chooser] = await Promise.all([
    page.waitForEvent('filechooser'),
    press(page, button),
  ]);
  await chooser.setFiles({
    name,
    mimeType: 'application/octet-stream',
    buffer: Buffer.from(content),
  });
}

const restoreFile = (page, text) =>
  chooseFile(page, 'Restore backup', 'backup.json', text);

test('AC-16, AC-17: copying gives the complete checks and says so', async ({
  page,
  context,
}) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await fillSentence(page);
  await addCheck(page, 'It allows', ['one', 'two', 'three']);
  await addCheck(page, 'It refuses', ['four', 'five', 'six']);
  await addCheck(page, 'Edge case', ['seven', 'eight', 'nine']);
  await addCheck(page, 'Edge case', ['unfinished', 'eleven', '']);
  await press(page, 'Copy as Markdown');
  await expect(page.getByRole('status')).toContainText('Copied.');
  const text = await page.evaluate(() => navigator.clipboard.readText());
  expect(text.replaceAll('\r\n', '\n')).toBe(
    `## a clear story

As a analyst, I want a clear story, so that it can be tested.

- **It allows.** Given one, when two, then three.
- **It refuses.** Given four, when five, then six.
- **Edge case.** Given seven, when eight, then nine.
`,
  );
});

test('a blocked copy says so, and closes', async ({ page }) => {
  await page.evaluate(() => {
    navigator.clipboard.writeText = () => Promise.reject(new Error('no'));
  });
  await press(page, 'Copy as Markdown');
  await expect(notice(page)).toContainText('could not be copied');
  await press(page, 'Close');
  await expect(notice(page)).toHaveCount(0);
});

test('copying does not take away an Undo', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await addCheck(page, 'It allows', ['mine', 'b', 'c']);
  await press(page, 'Delete check 1');
  await press(page, 'Copy as Markdown');
  await expect(page.getByRole('status')).toContainText('Copied.');
  await undo(page).click();
  await expect(cell(page, 'Given', 1)).toHaveValue('mine');
});

test('AC-18, AC-19: the CSV has every story and keeps awkward text', async ({
  page,
}) => {
  await titleField(page).fill('No checks');
  await newStory(page, 'Awkward');
  await fillSentence(page);
  await addCheck(page, 'It allows', ['a, "b"', 'two', 'three']);
  await addCheck(page, 'It refuses', ['four', 'five', '']);
  await newStory(page, 'Third');
  await addCheck(page, 'Edge case', ['x', 'y', 'z']);
  const { name, text } = await download(page, 'Download CSV');
  expect(name).toBe('user-stories.csv');
  const sentence = 'analyst,a clear story,it can be tested';
  expect(text).toBe(
    [
      '\uFEFFstory,who,what,why,kind,given,when,then,status,story number',
      'Third,,,,Edge case,x,y,z,Finish the sentence,1',
      `Awkward,${sentence},It allows,"a, ""b""",two,three,Nothing refused yet,2`,
      `Awkward,${sentence},It refuses,four,five,,incomplete,2`,
      'No checks,,,,,,,,Finish the sentence,3',
      '',
    ].join('\r\n'),
  );
});

test('AC-20: a restore asks first, and cancelling changes nothing', async ({
  page,
}) => {
  await titleField(page).fill('In the backup');
  await addCheck(page, 'It refuses', ['one', 'two', 'three']);
  await showList(page);
  const backup = await download(page, 'Download backup');
  expect(backup.name).toMatch(/^user-stories-backup-\d{4}-\d\d-\d\d\.json$/);

  await story(page, 'In the backup').click();
  await titleField(page).fill('Changed');
  await newStory(page, 'Newer');
  await showList(page);
  await restoreFile(page, backup.text);
  await expect(notice(page)).toHaveText(
    'Replace your 2 stories with the one in this backup?',
  );
  await page.keyboard.press('Tab');
  await expect(
    page.getByRole('button', { name: 'Replace my stories' }),
  ).toBeFocused();
  await press(page, 'Cancel');
  await expect(notice(page)).toHaveCount(0);
  expect(await titles(page)).toEqual(['Newer', 'Changed']);

  await restoreFile(page, backup.text);
  await press(page, 'Replace my stories');
  await expect(page.getByRole('status')).toContainText('Backup restored.');
  await expect.poll(() => titles(page)).toEqual(['In the backup']);
  await page.reload();
  await openSelected(page);
  await expect(cell(page, 'Then', 1)).toHaveValue('three');
});

test('a backup is restored at once when there are no stories', async ({
  page,
}) => {
  await titleField(page).fill('Moved');
  await showList(page);
  const { text } = await download(page, 'Download backup');
  if (isPhone(page)) await story(page, 'Moved').click();
  await press(page, 'Delete story');
  await restoreFile(page, text);
  await expect(story(page, 'Moved')).toBeVisible();
  await expect(page.getByRole('main')).toBeFocused();
  await expect(notice(page)).toHaveCount(0);
  await expect(undo(page)).toHaveCount(0);
});

test('AC-21: a file that is not a backup changes nothing', async ({ page }) => {
  await titleField(page).fill('Mine');
  await showList(page);
  for (const text of ['not a backup', '{"stories":[{"id":1}]}']) {
    await restoreFile(page, text);
    await expect(notice(page)).toHaveText(
      'That file could not be read as a backup. Nothing has changed.',
    );
    expect(await titles(page)).toEqual(['Mine']);
    await press(page, 'Close');
    await expect(notice(page)).toHaveCount(0);
  }
});

const firstButton = (page) =>
  page.getByRole('button', { name: 'Write your first story' });

test('the first screen says what the tool does and fits the page', async ({
  page,
}) => {
  await press(page, 'Delete story');
  await expect(
    page.getByRole('heading', {
      name: 'Write a user story that can be tested',
    }),
  ).toBeVisible();
  await expect(page.getByText(/^Fill in who, what and why/)).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Restore backup' }),
  ).toBeVisible();
  await expect(list(page)).toHaveCount(0);
  await expect(editor(page)).toHaveCount(0);
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
  await firstButton(page).focus();
  await page.keyboard.press('Enter');
  await expect(titleField(page)).toHaveValue('Untitled story');
});

test("the browser's back button returns to the list, then leaves", async ({
  page,
}) => {
  await titleField(page).fill('Mine');
  await expectSaved(page, 'Mine');
  await page.goto('/');
  await page.getByRole('main').getByRole('link').first().click();
  await expect(list(page)).toBeVisible();
  await story(page, 'Mine').click();
  await expect(titleField(page)).toBeVisible();

  if (isPhone(page)) {
    await page.goBack();
    await expect(list(page)).toBeVisible();
    await expect(editor(page)).toBeHidden();
    await expect(story(page, 'Mine')).toBeFocused();

    // The button on the page goes the same way back, so nothing piles up.
    await story(page, 'Mine').click();
    await press(page, 'Back to your stories');
    await expect(list(page)).toBeVisible();
  }
  await page.goBack();
  await expect(page).toHaveURL('/');
});

test('a refresh keeps the story open, and a new visit starts at the list', async ({
  page,
}) => {
  await titleField(page).fill('Mine');
  await page.reload();
  await expect(titleField(page)).toBeVisible();
  await expect(titleField(page)).toHaveValue('Mine');
  if (!isPhone(page)) return;
  await press(page, 'Back to your stories');
  await expect(list(page)).toBeVisible();

  const visit = await page.context().newPage();
  await visit.goto(TOOL);
  await expect(list(visit)).toBeVisible();
  await expect(editor(visit)).toBeHidden();
});

const GREEN = 'rgb(28, 107, 72)';
const YELLOW = 'rgb(246, 214, 107)';

// The name of the control with focus, its ring, and whether all of it shows.
const readFocus = (page) =>
  page.evaluate(() => {
    const active = document.activeElement;
    if (active === document.body) return null;
    // Some fields show the ring on the box around them.
    const ringed = [active, active.parentElement].find(
      (element) => getComputedStyle(element).outlineStyle === 'solid',
    );
    const name = active.ariaLabel ?? active.textContent;
    if (!ringed) return { name, ring: 'none' };

    const RING = 4; // 2px wide, 2px away
    const box = ringed.getBoundingClientRect();
    const fits = (area) =>
      box.left - RING >= area.left - 0.5 &&
      box.right + RING <= area.right + 0.5 &&
      box.top - RING >= area.top - 0.5 &&
      box.bottom + RING <= area.bottom + 0.5;
    const table = active.closest('table')?.parentElement;
    const screen = {
      left: 0,
      top: 0,
      right: window.innerWidth,
      bottom: window.innerHeight,
    };
    return {
      name,
      ring: getComputedStyle(ringed).outlineColor,
      whole: fits(screen) && (!table || fits(table.getBoundingClientRect())),
    };
  });

// Tabs through the names in order and back again. Names in dark have the
// yellow ring.
async function expectTabOrder(page, names, dark = []) {
  const stops = names.map((name) => ({
    name,
    ring: dark.includes(name) ? YELLOW : GREEN,
    whole: true,
  }));
  for (const stop of stops) {
    await page.keyboard.press('Tab');
    expect(await readFocus(page)).toEqual(stop);
  }
  for (const stop of stops.slice(0, -1).reverse()) {
    await page.keyboard.press('Shift+Tab');
    expect(await readFocus(page)).toEqual(stop);
  }
  await page
    .locator('button, summary')
    .filter({ hasText: names.at(-1) })
    .last()
    .focus();
}

const AGENT_ROW = 'Like this tool? Here are the agentic instructions.';

// What Tab reaches after the product name and before the page.
function headerStops(page) {
  const { width } = page.viewportSize();
  if (width < 700) return ['Tools'];
  if (width < 1100) return ['Tools', 'Guides', 'Templates'];
  return ['Guides', 'Templates', 'User story writer'];
}

const checkStops = (row) => [
  `Kind, check ${row}`,
  `Given, check ${row}`,
  `When, check ${row}`,
  `Then, check ${row}`,
  `Delete check ${row}`,
];

test('AC-22: Tab reaches everything in the editor, in order, with a full ring', async ({
  page,
}) => {
  await titleField(page).fill('Mine');
  await who(page).fill('analyst');
  await addCheck(page, 'It allows', ['some longer words in here', 'b', 'c']);
  await addCheck(page, 'It refuses', ['a', 'some longer words in here', '']);
  await addCheck(page, 'Edge case');
  await press(page, 'Delete check 3');

  await page.getByRole('link', { name: 'Analyst Workbench' }).focus();
  const before = isPhone(page)
    ? ['Back to your stories']
    : [
        'New story',
        'MineFinish the sentence',
        'Import stories',
        'Download backup',
        'Restore backup',
      ];
  await expectTabOrder(
    page,
    [
      ...headerStops(page),
      ...before,
      'Story title',
      'Copy as Markdown',
      'Download CSV',
      'Who is this for?',
      'What do they want?',
      'Why does it matter?',
      ...checkStops(1),
      ...checkStops(2),
      'Add a check',
      'Finish the sentence',
      'Duplicate story',
      'Delete story',
      AGENT_ROW,
      'Read the guide',
      'Undo',
    ],
    ['Finish the sentence', 'Undo'],
  );
  // Undo is last. The next Tab leaves the page.
  await page.keyboard.press('Tab');
  expect(await readFocus(page)).toBeNull();
});

test('Tab reaches everything on the first screen and in a message', async ({
  page,
}) => {
  await press(page, 'Delete story');
  await expectSaved(page, '"stories":[]');
  await page.evaluate((key) => localStorage.setItem(key, '{'), KEY);
  await page.reload();
  await expect(notice(page)).toBeVisible();
  await page.getByRole('link', { name: 'Analyst Workbench' }).focus();
  await expectTabOrder(page, [
    ...headerStops(page),
    'Download the saved file',
    'Start again',
    'Write your first story',
    'See it with sample stories',
    'Import stories',
    'Restore backup',
    AGENT_ROW,
  ]);
  await page.keyboard.press('Tab');
  expect(await readFocus(page)).toBeNull();
});

test('Ctrl+Z and Cmd+Z undo a delete while the bar shows', async ({ page }) => {
  for (const keys of ['Control+z', 'Meta+z']) {
    await addCheck(page, 'It allows', ['mine', 'b', 'c']);
    await press(page, 'Delete check 1');
    await expect(addButton(page)).toBeFocused();
    await page.keyboard.press(keys);
    await expect(undo(page)).toHaveCount(0);
    await expect(cell(page, 'Given', 1)).toHaveValue('mine');
    await expect(cell(page, 'Given', 1)).toBeFocused();
    await press(page, 'Delete check 1');
  }
  await titleField(page).fill('Mine');
  await press(page, 'Delete story');
  await expect(firstButton(page)).toBeVisible();
  await page.keyboard.press('Control+z');
  await expect(titleField(page)).toHaveValue('Mine');
});

test('Ctrl+Z in a field undoes typing, not the delete', async ({ page }) => {
  await addCheck(page, 'It allows', ['mine', 'b', 'c']);
  await press(page, 'Delete check 1');
  await who(page).focus();
  await page.keyboard.type('someone');
  await page.keyboard.press('Control+z');
  await expect(who(page)).not.toHaveValue('someone');
  await expect(undo(page)).toBeVisible();
  await expect(page.getByRole('table')).toHaveCount(0);
});

test('a press on a half-hidden Delete still works', async ({ page }) => {
  await addCheck(page, 'It allows', ['mine', 'b', 'c']);
  const remove = page.getByRole('button', { name: 'Delete check 1' });
  await page.evaluate(() => {
    const box = document.querySelector('table').parentElement;
    const button = box.querySelector('button');
    box.scrollLeft = 0;
    const hidden =
      button.getBoundingClientRect().right - box.getBoundingClientRect().right;
    box.scrollLeft = Math.max(0, hidden - 40);
  });
  const { x, y, height } = await remove.boundingBox();
  await page.mouse.click(x + 12, y + height / 2);
  await expect(page.getByRole('table')).toHaveCount(0);
});

test('AC-19: a line break, a comma and a quote stay in one CSV cell', async ({
  page,
}) => {
  await titleField(page).fill('Mine');
  await addCheck(page, 'It allows', ['here', 'b', 'c']);
  await showList(page);
  // Fields turn line breaks into spaces, so it comes in with a backup.
  const backup = await download(page, 'Download backup');
  await restoreFile(page, backup.text.replace('"here"', '"a, \\"b\\"\\nc"'));
  await press(page, 'Replace my stories');
  await expect(page.getByRole('status')).toContainText('Backup restored.');
  await openSelected(page);
  await expect(cell(page, 'Given', 1)).toHaveValue('a, "b"\nc');
  const { text } = await download(page, 'Download CSV');
  expect(text).toContain('\r\nMine,,,,It allows,"a, ""b""\nc",b,c,');
});

test('AC-23: opening a story from the list never makes the page scroll sideways', async ({
  page,
}) => {
  await titleField(page).fill('Mine');
  await fillSentence(page);
  await addCheck(page, 'It allows', ['some words '.repeat(8), 'b', 'c']);
  await addCheck(page, 'It refuses');
  await newStory(page, 'Second');
  await showList(page);
  await story(page, 'Mine').click();
  await expect(rows(page)).toHaveCount(2);

  const result = await page.evaluate(() => {
    const box = document.querySelector('table').parentElement;
    window.scrollTo(500, 0);
    box.scrollLeft = 500;
    return { page: window.scrollX, table: box.scrollLeft };
  });
  expect(result.page).toBe(0);
  if (isPhone(page)) expect(result.table).toBeGreaterThan(0);
});

test('writing, exporting and restoring sends nothing to outside hosts', async ({
  page,
  context,
  baseURL,
}) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  const hosts = new Set();
  context.on('request', (request) => {
    const { protocol, host } = new URL(request.url());
    if (protocol.startsWith('http')) hosts.add(host);
  });
  await page.reload({ waitUntil: 'networkidle' });
  await openSelected(page);
  await fillSentence(page);
  await addCheck(page, 'It allows');
  await press(page, 'Copy as Markdown');
  await expect(page.getByRole('status')).toContainText('Copied.');
  await download(page, 'Download CSV');
  await showList(page);
  const { text } = await download(page, 'Download backup');
  await restoreFile(page, text);
  await press(page, 'Replace my stories');
  await expect(page.getByRole('status')).toContainText('Backup restored.');
  await page.waitForLoadState('networkidle');
  expect([...hosts]).toEqual([new URL(baseURL).host]);
});

test('the kind is level with the first line of its cells', async ({ page }) => {
  await addCheck(page, 'It allows');
  const pill = await kind(page, 1).boundingBox();
  // One line of text, so its middle is the middle of the line.
  const text = await cell(page, 'Given', 1).boundingBox();
  const middle = ({ y, height }) => y + height / 2;
  expect(Math.abs(middle(pill) - middle(text))).toBeLessThanOrEqual(1);
});

const NOTE = 'These are sample stories. Change anything you like.';

test('AC-39: the first screen opens the tool with 12 sample stories', async ({
  page,
}) => {
  await press(page, 'Delete story');
  await expect(firstButton(page)).toBeVisible();
  await page.getByRole('link', { name: 'See it with sample stories' }).focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(`${TOOL}/sample`);
  await expect(page.getByText(NOTE)).toBeInViewport();
  const stories = list(page).getByRole('button');
  await expect(stories).toHaveCount(12);
  const ready = await stories.filter({ hasText: /Ready$/ }).count();
  expect(ready).toBeGreaterThan(0);
  expect(ready).toBeLessThan(12);
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
});

test('a link that looks like a button keeps its color under the pointer', async ({
  page,
}) => {
  await press(page, 'Delete story');
  const link = page.getByRole('link', { name: 'See it with sample stories' });
  const colorOf = (item) => item.evaluate((el) => getComputedStyle(el).color);
  const before = await colorOf(link);
  await link.hover();
  await expect(link).toHaveCSS('background-color', 'rgb(219, 230, 223)');
  expect(await colorOf(link)).toBe(before);
});

test('AC-40, AC-41: samples keep their edits and leave my own stories alone', async ({
  page,
}) => {
  await titleField(page).fill('My own');
  await expectSaved(page, 'My own');
  const mine = await savedText(page);

  await page.goto(`${TOOL}/sample`);
  await openSelected(page);
  await titleField(page).fill('Changed sample');
  await page.reload();
  await expect(titleField(page)).toHaveValue('Changed sample');
  await press(page, 'Delete story');
  await expect(list(page).getByRole('button')).toHaveCount(11);
  expect(await savedText(page)).toBe(mine);

  await page.getByRole('link', { name: 'Go to your own stories' }).focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(TOOL);
  await expect(page.getByText(NOTE)).toHaveCount(0);
  await showList(page);
  expect(await titles(page)).toEqual(['My own']);
});

test('deleted samples can be brought back', async ({ page }) => {
  await page.goto(`${TOOL}/sample`);
  for (let left = 12; left > 0; left -= 1) {
    await openSelected(page);
    await press(page, 'Delete story');
    if (left > 1) {
      await expect(list(page).getByRole('button')).toHaveCount(left - 1);
    }
  }
  const back = page.getByRole('button', {
    name: 'Bring back the sample stories',
  });
  await expect(back).toBeVisible();
  await page.waitForTimeout(1000); // Long enough to be saved.
  await page.reload();
  await back.focus();
  await page.keyboard.press('Enter');
  await expect(list(page).getByRole('button')).toHaveCount(12);
  // The pressed button is gone, so the next Tab starts from the page.
  await expect(page.getByRole('main')).toBeFocused();
});

test('samples brought back at once leave no old Undo', async ({ page }) => {
  const file = 'src/tools/user-story-writer/sample.json';
  const { stories } = JSON.parse(await readFile(file, 'utf8'));
  const one = { stories: stories.slice(0, 1), selectedId: stories[0].id };
  await page.evaluate(
    (text) => localStorage.setItem('aw:user-story-writer-sample:v1', text),
    JSON.stringify(one),
  );
  await page.goto(`${TOOL}/sample`);
  await openSelected(page);
  await press(page, 'Delete story');
  await expect(undo(page)).toBeVisible();
  await press(page, 'Bring back the sample stories');
  await expect(list(page).getByRole('button')).toHaveCount(12);
  await expect(undo(page)).toHaveCount(0);
  await expect(page.getByRole('main')).toBeFocused();
});

const importPanel = (page) =>
  page.getByRole('region', { name: 'Import stories' });
const canAdd = (page) => page.getByRole('list', { name: 'Can be added' });
const cannotAdd = (page) => page.getByRole('list', { name: 'Cannot be added' });

async function openImport(page) {
  if (isPhone(page) && (await editor(page).isVisible())) await showList(page);
  await press(page, 'Import stories');
  await expect(importPanel(page)).toBeFocused();
}

const chooseCsv = (page, content) =>
  chooseFile(page, 'Choose a CSV file', 'stories.csv', content);

async function pasteStories(page, text) {
  await page.getByRole('textbox', { name: 'Or paste text' }).fill(text);
  await press(page, 'Preview the text');
}

const THREE = 'story,kind,given\nOne,allow,a\nTwo,refuse,b\nThree,edge,c\n';

const savedStories = (page) =>
  page.evaluate(
    (key) =>
      JSON.parse(localStorage.getItem(key)).stories.map((item) => ({
        ...item,
        id: 0,
        updatedAt: 0,
        renamed: 0,
        checks: item.checks.map((one) => ({ ...one, id: 0 })),
      })),
    KEY,
  );

test('AC-24: an exported CSV comes back with nothing lost', async ({
  page,
}) => {
  await fillSentence(page);
  await addCheck(page, 'It allows', ['a, "b"', '=1+1', "'=2"]);
  await cell(page, 'When', 1).fill('one\ntwo');
  await addCheck(page, 'It refuses', ['unfinished', '', '']);
  await titleField(page).fill('Twin');
  await titleField(page).press('Enter');
  await press(page, 'Duplicate story');
  await titleField(page).fill('Twin');
  await titleField(page).press('Enter');
  await newStory(page, 'No checks');
  await expectSaved(page, 'No checks');
  const before = await savedStories(page);
  expect(before).toHaveLength(3);
  const { text } = await download(page, 'Download CSV');

  for (let left = 3; left > 0; left -= 1) {
    await openSelected(page);
    await press(page, 'Delete story');
  }
  await openImport(page);
  await chooseCsv(page, text);
  await press(page, 'Add 3 stories');
  await expect(titleField(page)).toHaveValue('No checks');
  await expect.poll(() => savedStories(page)).toEqual(before);
});

test('AC-25: copied Markdown can be pasted in', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await fillSentence(page);
  await addCheck(page, 'It allows', ['one', 'two', 'three']);
  await addCheck(page, 'It refuses', ['four', 'five', 'six']);
  await press(page, 'Copy as Markdown');
  await expect(page.getByRole('status')).toContainText('Copied.');
  const text = await page.evaluate(() => navigator.clipboard.readText());
  await openImport(page);
  await pasteStories(page, text);
  await expect(canAdd(page).getByRole('listitem')).toHaveText([
    'a clear story2 checks. Needs an edge case',
  ]);
  await press(page, 'Add 1 story');
  await expect(cell(page, 'Then', 2)).toHaveValue('six');
  await expect(kind(page, 2)).toHaveValue('refuse');
});

test('AC-26, AC-31: an import adds to the end, and Undo takes it all back', async ({
  page,
}) => {
  await titleField(page).fill('Mine');
  await newStory(page, 'Mine too');
  await openImport(page);
  await chooseCsv(page, THREE);
  await press(page, 'Add 3 stories');
  await expect(page.getByRole('status')).toContainText('Added 3 stories.');
  await expect(titleField(page)).toHaveValue('One');
  await showList(page);
  expect(await titles(page)).toEqual([
    'Mine too',
    'Mine',
    'One',
    'Two',
    'Three',
  ]);
  await undo(page).click();
  await expect.poll(() => titles(page)).toEqual(['Mine too', 'Mine']);
  await expectSaved(page, 'Mine too');
  await page.reload();
  await showList(page);
  expect(await titles(page)).toEqual(['Mine too', 'Mine']);
});

test('AC-27: cancelling adds nothing', async ({ page }) => {
  await titleField(page).fill('Mine');
  await openImport(page);
  await chooseCsv(page, THREE);
  await expect(canAdd(page).getByRole('listitem')).toHaveCount(3);
  await press(page, 'Choose something else');
  await expect(importPanel(page)).toBeFocused();
  await chooseCsv(page, THREE);
  await press(page, 'Cancel');
  await expect(importPanel(page)).toHaveCount(0);
  await expect(list(page)).toBeVisible();
  expect(await titles(page)).toEqual(['Mine']);
});

test('AC-28: a file that cannot be used says why and adds nothing', async ({
  page,
}) => {
  await titleField(page).fill('Mine');
  await openImport(page);
  await chooseCsv(page, 'story,given\nOne,a\n');
  await expect(notice(page)).toHaveText(
    'The file has no "kind" column. Nothing was added.',
  );
  await chooseCsv(page, 'x'.repeat(1024 * 1024 + 1));
  await expect(notice(page)).toContainText('over 1 MB');
  await pasteStories(page, 'just some words');
  await expect(notice(page)).toContainText('No stories were found.');
  await press(page, 'Cancel');
  expect(await titles(page)).toEqual(['Mine']);
});

test('a column that is not recognized is named', async ({ page }) => {
  await openImport(page);
  await chooseCsv(page, 'story,kind,outcome,given\nOne,allow,lost,a\n');
  await expect(importPanel(page)).toContainText(
    'This column was not used: outcome.',
  );
  await press(page, 'Choose something else');
  await chooseCsv(page, THREE);
  await expect(canAdd(page)).toBeVisible();
  await expect(importPanel(page)).not.toContainText('not used');

  // A long name must not make the page wider.
  await press(page, 'Choose something else');
  const long = 'x'.repeat(100);
  await chooseCsv(page, `story,kind,${long}\nOne,allow,a\n`);
  await expect(importPanel(page).getByRole('status')).toContainText(long);
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
  // The tool's own export has nothing to name.
  await press(page, 'Cancel');
  if (isPhone(page)) await openSelected(page);
  const { text } = await download(page, 'Download CSV');
  await openImport(page);
  await chooseCsv(page, text);
  await expect(canAdd(page)).toBeVisible();
  await expect(importPanel(page)).not.toContainText('not used');
});

test('AC-29: a story that is too long is named, and the good one is offered', async ({
  page,
}) => {
  await openImport(page);
  const long = 'x'.repeat(81);
  await chooseCsv(page, `story,kind,given\n${long},allow,a\nGood,allow,a\n`);
  await expect(cannotAdd(page).getByRole('listitem')).toHaveText([
    `${long}The title is 81 characters. The most is 80.`,
  ]);
  await expect(canAdd(page).getByRole('listitem')).toHaveCount(1);
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
  await press(page, 'Add 1 story');
  await expect(titleField(page)).toHaveValue('Good');
});

test('AC-30: a file saved by Excel, in another order, is read correctly', async ({
  page,
}) => {
  await openImport(page);
  const text = 'Kind;Then;STORY;who\r\nIt refuses;no;Caf\u00e9;Jos\u00e9\r\n';
  await chooseCsv(page, Buffer.from(text, 'latin1'));
  await press(page, 'Add 1 story');
  await expect(titleField(page)).toHaveValue('Caf\u00e9');
  await expect(who(page)).toHaveValue('Jos\u00e9');
  await expect(cell(page, 'Then', 1)).toHaveValue('no');
});

test('stories can be imported on the first screen, by keyboard alone', async ({
  page,
}) => {
  await press(page, 'Delete story');
  await expect(undo(page)).toBeVisible();
  await page.waitForTimeout(200); // Nobody presses the next key sooner.
  await page.getByRole('button', { name: 'Import stories' }).focus();
  await page.keyboard.press('Enter');
  await expect(importPanel(page)).toBeFocused();
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  await page.keyboard.type('## Typed\nAs a user, I want it, so that it works.');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  await expect(importPanel(page)).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: 'Add 1 story' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(titleField(page)).toHaveValue('Typed');
  await undo(page).click();
  await expect(firstButton(page)).toBeVisible();
});

test("a phone's back button leaves the import", async ({ page }) => {
  test.skip(!isPhone(page), 'Wider screens add nothing to go back to');
  await showList(page);
  await openImport(page);
  await page.goBack();
  await expect(importPanel(page)).toHaveCount(0);
  await expect(list(page)).toBeVisible();
});

const agentText = (page) =>
  page.getByRole('textbox', { name: 'Agent instructions' });

async function openAgent(page) {
  await expect(agentText(page)).toHaveCount(0);
  await page.getByText(AGENT_ROW).click();
  await expect(agentText(page)).toBeVisible();
}

const skillFile = async () =>
  (await readFile('src/tools/user-story-writer/SKILL.md', 'utf8')).replaceAll(
    '\r\n',
    '\n',
  );

async function copyInstructions(page, context) {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await press(page, 'Copy instructions');
  await expect(page.getByRole('status')).toContainText('Copied.');
  const text = await page.evaluate(() => navigator.clipboard.readText());
  return text.replaceAll('\r\n', '\n');
}

test('AC-32, AC-33, AC-38: the copy and the skill hold the same text, and none of mine', async ({
  page,
  context,
}) => {
  await titleField(page).fill('My secret story');
  await titleField(page).press('Enter');
  await openAgent(page);
  const copied = await copyInstructions(page, context);
  const { name, text } = await download(page, 'Download skill');
  expect(name).toBe('write-user-stories.zip');

  const file = await skillFile();
  expect(text).toContain(file);
  const [, settings, rest] = file.match(/^(---\n.*?\n---\n\n)(.*)$/s);
  expect(settings).toContain('name: write-user-stories');
  expect(copied).toBe(rest);
  await expect(agentText(page)).toHaveValue(rest);
  expect(copied + text).not.toContain('My secret story');
});

test('AC-34: the instructions pasted into Import give one ready story', async ({
  page,
  context,
}) => {
  await press(page, 'Delete story');
  await openAgent(page);
  const copied = await copyInstructions(page, context);
  await openImport(page);
  await pasteStories(page, copied);
  await expect(canAdd(page).getByRole('listitem')).toHaveText([
    'Renew a library book online3 checks. Ready',
  ]);
  await expect(cannotAdd(page)).toHaveCount(0);
});

test('AC-35: a blocked copy says so and selects the text', async ({ page }) => {
  await openAgent(page);
  await page.evaluate(() => {
    navigator.clipboard.writeText = () => Promise.reject(new Error('no'));
  });
  await press(page, 'Copy instructions');
  await expect(notice(page)).toContainText('Your browser blocked copying.');
  await expect(agentText(page)).toBeFocused();
  const isAllSelected = await agentText(page).evaluate(
    (box) => box.selectionStart === 0 && box.selectionEnd === box.value.length,
  );
  expect(isAllSelected).toBe(true);
});

test('AC-36, AC-37: the zip holds one folder with a skill agents accept', async ({
  page,
}) => {
  await openAgent(page);
  const { bytes, text } = await download(page, 'Download skill');
  // The list of files at the end of the zip.
  const end = bytes.length - 22;
  expect(bytes.readUInt32LE(end)).toBe(0x06054b50);
  expect(bytes.readUInt16LE(end + 10)).toBe(1);
  const entry = bytes.readUInt32LE(end + 16);
  expect(bytes.toString('utf8', entry + 46, end)).toBe(
    'write-user-stories/SKILL.md',
  );
  expect(text).toMatch(/\nname: [a-z0-9-]{1,64}\ndescription: .{1,200}\n---/);
});

test('the agent instructions are used by keyboard and fit the page', async ({
  page,
}) => {
  await page.getByText(AGENT_ROW).focus();
  await page.keyboard.press('Enter');
  const stops = [
    'Copy instructions',
    'Download skill',
    'How to add a skill',
    'Agent instructions',
  ];
  for (const name of stops) {
    await page.keyboard.press('Tab');
    expect(await readFocus(page)).toMatchObject({ name, ring: GREEN });
  }
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
  await page.reload();
  await openSelected(page);
  await expect(agentText(page)).toHaveCount(0);
});

const heading = (page, name) => page.getByRole('heading', { name });
const overflowOf = (page) =>
  page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);

test('the guide opens from the counts at its top, and the work is kept', async ({
  page,
}) => {
  await titleField(page).fill('Kept');
  await page.getByRole('link', { name: 'Read the guide' }).focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(`${TOOL}/guide`);
  const title = heading(page, 'Why every story needs a check that refuses');
  await expect(title).toBeFocused();
  await expect(title).toBeInViewport();
  expect(await overflowOf(page)).toBeLessThanOrEqual(0);

  const back = page.getByRole('link', {
    name: 'Back to the user story writer',
  });
  await expect(back).toHaveCount(2);
  await back.last().click();
  await expect(page).toHaveURL(TOOL);
  await showList(page);
  expect(await titles(page)).toEqual(['Kept']);
});

test('"How to add a skill" opens that part of the guide', async ({ page }) => {
  await openAgent(page);
  await page.getByRole('link', { name: 'How to add a skill' }).click();
  const part = heading(page, 'How to add a skill');
  await expect(part).toBeFocused();
  await expect(part).toBeInViewport();
  await page.reload();
  await expect(part).toBeInViewport();
  for (const link of await page.locator('article li a').all()) {
    expect(await link.getAttribute('href')).toMatch(/^https:\/\//);
  }
  await page.goBack();
  await expect(page).toHaveURL(TOOL);
});

test('the guide ends with a blank template to download by keyboard', async ({
  page,
}) => {
  await page.goto(`${TOOL}/guide`);
  const link = page.getByRole('link', { name: 'Download a blank template' });
  await page.getByRole('link', { name: 'GitHub Copilot' }).focus();
  await page.keyboard.press('Tab');
  await expect(link).toBeFocused();
  await expect(link).toBeInViewport();
  expect(await readFocus(page)).toMatchObject({ ring: GREEN });
  // As a separate file, Vercel would replace its name.
  expect(await link.getAttribute('href')).toMatch(/^data:/);
  const downloading = page.waitForEvent('download');
  await page.keyboard.press('Enter');
  const file = await downloading;
  expect(file.suggestedFilename()).toBe('user-story-template.xlsx');
  const original = 'src/tools/user-story-writer/template.xlsx';
  expect(await readFile(await file.path())).toEqual(await readFile(original));
  await expect(page).toHaveURL(`${TOOL}/guide`);
  expect(await overflowOf(page)).toBeLessThanOrEqual(0);
});
