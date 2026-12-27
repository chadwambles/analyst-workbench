import { find, makeIndex } from '../src/lib/back/find.js';
import { needs } from '../src/tools/needs.js';
import { tools } from '../src/tools/registry.js';
import { GROUPS, NAMES } from './names.js';
import { showTools } from './frame.js';
import { expect, test } from './test.js';

// More than one tool has this word, and new ones may have it too.
const maps = find(makeIndex(tools, needs), 'map').length;

// The home page asks for a need, and the sidebar for a tool.
const field = (page) =>
  page.getByRole('textbox', {
    name: /^(Find a tool|What do you need to do\?)$/,
  });
const matches = (page) =>
  page.getByRole('list', { name: 'Matching tools' }).getByRole('listitem');
const links = (page) => matches(page).getByRole('link');
const none = (page) =>
  page.getByText(
    'No tool fits those words. Try others, or look through the list.',
  );
const isNarrow = (page) => page.viewportSize().width < 1100;
const allTools = (page) =>
  page.getByRole('button', { name: 'All tools', exact: true });

async function start(page, path = '/') {
  expect((await page.goto(path)).status()).toBe(200);
  // The home page has the field on it, and the others in the sidebar.
  if (path !== '/') await showTools(page);
  await expect(field(page)).toBeVisible();
}

const extraWidth = (page) =>
  page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);

test('tools are found by name and by description while typing', async ({
  page,
}) => {
  await start(page);
  await expect(matches(page)).toHaveCount(0);
  await field(page).pressSequentially('sto');
  await expect(matches(page).first()).toContainText('User story writer');
  await field(page).fill('data profile');
  await expect(matches(page)).toHaveCount(1);
  await expect(matches(page)).toContainText('Data profile queries');
  await expect(page.getByText('1 tool fits.')).toBeAttached();
  expect(await extraWidth(page)).toBeLessThanOrEqual(0);
  await links(page).click();
  await expect(page).toHaveURL('/tools/data-profile-queries');
  await expect(matches(page)).toHaveCount(0);
});

test('Enter opens the first match, and nothing when there is none', async ({
  page,
}) => {
  await start(page);
  await field(page).fill('zebra');
  await expect(none(page)).toBeVisible();
  await field(page).press('Enter');
  await expect(page).toHaveURL('/');
  await expect(none(page)).toBeVisible();
  await field(page).fill('process');
  await expect(none(page)).toHaveCount(0);
  await field(page).press('Enter');
  await expect(page).toHaveURL('/tools/process-map');
  // The next page starts with an empty field.
  await expect(field(page)).toHaveValue('');
});

test('focus moves to the page after a match is opened by keyboard', async ({
  page,
}) => {
  await start(page, '/guides');
  await field(page).fill('data profile');
  await links(page).focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL('/tools/data-profile-queries');
  await expect(matches(page)).toHaveCount(0);
  await expect(page.getByRole('main')).toBeFocused();
});

test('Enter in the empty field does nothing', async ({ page }) => {
  await start(page);
  await field(page).press('Enter');
  await expect(page).toHaveURL('/');
  await field(page).fill('   ');
  await expect(none(page)).toHaveCount(0);
  await field(page).press('Enter');
  await expect(page).toHaveURL('/');
});

test('Escape empties the field, and a second one closes the sidebar over the page', async ({
  page,
}) => {
  await start(page, '/guides');
  await field(page).fill('map');
  await expect(matches(page)).toHaveCount(maps);
  await page.keyboard.press('Tab');
  await expect(links(page).first()).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(matches(page)).toHaveCount(0);
  await expect(field(page)).toBeFocused();
  await expect(field(page)).toHaveValue('');
  await page.keyboard.press('Escape');
  if (isNarrow(page)) {
    await expect(field(page)).toBeHidden();
    await expect(allTools(page)).toBeFocused();
  }
});

test('the matches take the place of the list, which comes back', async ({
  page,
}) => {
  await start(page, '/guides');
  const list = page.getByRole('navigation', { name: 'Tools', exact: true });
  await field(page).fill('map');
  await expect(matches(page)).toHaveCount(maps);
  await expect(list).toHaveCount(0);
  for (let index = 0; index < maps + 1; index += 1)
    await page.keyboard.press('Tab');
  // They stay, and Tab goes on to what is under them.
  await expect(
    page.getByRole('link', { name: 'Guides', exact: true }),
  ).toBeFocused();
  await expect(matches(page)).toHaveCount(maps);
  await field(page).fill('');
  await expect(list).toBeVisible();
});

test('all of many tools can be found, seen and reached by keyboard', async ({
  page,
}) => {
  await page.setViewportSize({ ...page.viewportSize(), height: 768 });
  await start(page, '/guides');
  const list = page.getByRole('navigation', { name: 'Tools', exact: true });
  for (const { name } of GROUPS) {
    await list.getByRole('button', { name }).click();
  }
  const all = list.getByRole('link');
  await expect(all).toHaveCount(NAMES.length);
  expect(await extraWidth(page)).toBeLessThanOrEqual(0);
  await field(page).fill('tool');
  await field(page).press('Escape');
  const first = list.getByRole('button', { name: GROUPS[0].name });
  await first.focus();
  for (const group of GROUPS) {
    const stops = [
      list.getByRole('button', { name: group.name }),
      ...group.tools.map((name) => list.getByRole('link', { name })),
    ];
    for (const stop of stops) {
      await expect(stop).toBeFocused();
      await expect(stop).toBeInViewport({ ratio: 1 });
      await page.keyboard.press('Tab');
    }
  }
  await field(page).fill(await all.last().textContent());
  // The whole name of a tool puts it on top.
  await expect(matches(page).first()).toContainText(NAMES.at(-1));
});
