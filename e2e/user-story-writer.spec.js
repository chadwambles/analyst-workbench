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
    await page.keyboard.press('Tab');
    await page.keyboard.press('Tab');
    await page.keyboard.press('Tab');
  }
  await expect(who(page)).toBeFocused();
  await page.keyboard.press('Shift+Tab');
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
