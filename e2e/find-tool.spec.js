import { findTools } from '../src/lib/findTools.js';
import { tools } from '../src/tools/registry.js';
import { GROUPS, NAMES } from './names.js';
import { expect, test } from './test.js';

// More than one tool has this word, and new ones may have it too.
const maps = findTools(tools, 'map').length;

const field = (page) => page.getByRole('textbox', { name: 'Find a tool' });
const matches = (page) =>
  page.getByRole('list', { name: 'Matching tools' }).getByRole('link');
const none = (page) =>
  page.getByText('No tools match. Try another word, such as story.');
const inMenu = (page) => page.viewportSize().width < 1100;
const menuButton = (page) => page.getByRole('button', { name: 'Tools' });

async function start(page, path = '/') {
  expect((await page.goto(path)).status()).toBe(200);
  if (inMenu(page)) await menuButton(page).click();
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
  await expect(page.getByText('1 tool matches.')).toBeAttached();
  expect(await extraWidth(page)).toBeLessThanOrEqual(0);
  await matches(page).click();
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
  // The next page starts with an empty field. The menu closes a moment after
  // the address changes, and a press before that would only close it.
  if (inMenu(page)) {
    await expect(field(page)).toBeHidden();
    await menuButton(page).click();
  }
  await expect(field(page)).toHaveValue('');
});

test('focus stays in the header after a match is opened by keyboard', async ({
  page,
}) => {
  test.skip(inMenu(page), 'The menu closes, as after any tool in it');
  await start(page);
  await field(page).fill('data profile');
  await matches(page).focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL('/tools/data-profile-queries');
  await expect(field(page)).toBeFocused();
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

test('Escape empties the field, and a second one closes the menu', async ({
  page,
}) => {
  await start(page);
  await field(page).fill('map');
  await expect(matches(page)).toHaveCount(maps);
  await page.keyboard.press('Tab');
  await expect(matches(page).first()).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(matches(page)).toHaveCount(0);
  await expect(field(page)).toBeFocused();
  await expect(field(page)).toHaveValue('');
  await page.keyboard.press('Escape');
  if (inMenu(page)) {
    await expect(field(page)).toBeHidden();
    await expect(menuButton(page)).toBeFocused();
  }
});

test('the matches over the page go away when I go elsewhere', async ({
  page,
}) => {
  test.skip(inMenu(page), 'In the menu they are not over the page');
  await start(page);
  await field(page).fill('map');
  await expect(matches(page)).toHaveCount(maps);
  await page
    .getByText('Your work stays on this device', { exact: true })
    .click();
  await expect(matches(page)).toHaveCount(0);
  await field(page).fill('map');
  for (let index = 0; index < maps + 1; index += 1)
    await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Guides' })).toBeFocused();
  await expect(matches(page)).toHaveCount(0);
});

test('all of many tools can be found, seen and reached by keyboard', async ({
  page,
}) => {
  await page.setViewportSize({ ...page.viewportSize(), height: 768 });
  await start(page);
  const list = page.getByRole('navigation', { name: 'Tools', exact: true });
  for (const { name } of GROUPS) {
    await list.getByRole('button', { name }).click();
  }
  const links = list.getByRole('link');
  await expect(links).toHaveCount(NAMES.length);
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
  await field(page).fill(await links.last().textContent());
  await expect(matches(page)).toHaveCount(1);
});
