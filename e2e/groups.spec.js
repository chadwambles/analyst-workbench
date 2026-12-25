import { toolPath, tools } from '../src/tools/registry.js';
import { GROUPS, NAMES } from './names.js';
import { expect, test } from './test.js';

// The groups in the list on the left, and in the menu on smaller screens.

const list = (page) =>
  page.getByRole('navigation', { name: 'Tools', exact: true });
const heading = (page, name) =>
  list(page).getByRole('button', { name, exact: true });
const link = (page, name) =>
  list(page).getByRole('link', { name, exact: true });
const inMenu = (page) => page.viewportSize().width < 1100;
const pathOf = (name) => toolPath(tools.find((tool) => tool.name === name));

async function showList(page) {
  if (inMenu(page)) {
    await page.getByRole('button', { name: 'Tools', exact: true }).click();
  }
  await expect(list(page)).toBeVisible();
}

const isOpen = (page, name, open) =>
  expect(heading(page, name)).toHaveAttribute('aria-expanded', String(open));

// The whole tool, and not under the edge of the list.
async function expectInView(page, name) {
  await expect(link(page, name)).toHaveAttribute('aria-current', 'page');
  await expect(link(page, name)).toBeInViewport({ ratio: 1 });
}

for (const group of GROUPS) {
  test(`${group.name}: the open tool is in view and its group expanded`, async ({
    page,
  }) => {
    const { width, height } = page.viewportSize();
    if (width >= 1100) await page.setViewportSize({ width: 1280, height: 768 });
    else if (width >= 700) await page.setViewportSize({ width: 768, height });
    for (const name of group.tools) {
      await page.goto(pathOf(name));
      await showList(page);
      await expectInView(page, name);
      await expect(list(page).getByRole('link')).toHaveText(group.tools);
      // Its heading can't be folded away.
      await expect(list(page).getByRole('button')).toHaveText(
        GROUPS.filter((other) => other !== group).map((other) => other.name),
      );
      await expect(
        list(page).getByRole('list', { name: group.name, exact: true }),
      ).toBeVisible();
    }
  });
}

test('the guide and the samples of a tool count as the tool', async ({
  page,
}) => {
  for (const part of ['guide', 'sample']) {
    await page.goto(`/tools/join-checker/${part}`);
    await showList(page);
    await expectInView(page, 'Join checker');
  }
});

test('without an open tool every group starts closed', async ({ page }) => {
  for (const path of ['/', '/guides', '/templates', '/about']) {
    await page.goto(path);
    await showList(page);
    for (const { name } of GROUPS) await isOpen(page, name, false);
    await expect(list(page).getByRole('link')).toHaveCount(0);
  }
});

test('a group opens and closes by mouse, Enter and Space', async ({ page }) => {
  await page.goto('/tools/risk-log');
  await showList(page);
  const data = heading(page, 'Data');
  const presses = [
    () => data.click(),
    () => data.press('Enter'),
    () => data.press('Space'),
  ];
  for (const press of presses) {
    await press();
    await isOpen(page, 'Data', true);
    await expect(link(page, 'Join checker')).toBeVisible();
    await press();
    await isOpen(page, 'Data', false);
    await expect(link(page, 'Join checker')).toBeHidden();
  }
  await expect(data).toBeFocused();
});

test.describe('on a touch screen', () => {
  test.use({ hasTouch: true });

  test('a group opens and closes by touch', async ({ page }) => {
    await page.goto('/');
    await showList(page);
    await heading(page, 'Measuring').tap();
    await isOpen(page, 'Measuring', true);
    await heading(page, 'Measuring').tap();
    await isOpen(page, 'Measuring', false);
    await heading(page, 'Measuring').tap();
    await link(page, 'Metric tree').tap();
    await expect(page).toHaveURL('/tools/metric-tree');
  });
});

test('the open tool stays in view when other groups open and close', async ({
  page,
}) => {
  if (!inMenu(page)) await page.setViewportSize({ width: 1280, height: 600 });
  await page.goto('/tools/release-notes');
  await showList(page);
  const others = GROUPS.map(({ name }) => name).slice(0, -1);
  for (const open of [true, false]) {
    for (const name of others) {
      await heading(page, name).click();
      await isOpen(page, name, open);
      await expectInView(page, 'Release notes');
    }
  }
});

test('the open tool stays in view while a long page scrolls', async ({
  page,
}) => {
  test.skip(inMenu(page), 'The menu pushes the page down');
  await page.setViewportSize({ width: 1280, height: 768 });
  await page.goto('/tools/join-checker/sample');
  await expectInView(page, 'Join checker');
  await page.evaluate(() => window.scrollTo(0, 700));
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(700);
  await expectInView(page, 'Join checker');
});

test('groups stay as I left them until the page loads again', async ({
  page,
}) => {
  await page.goto('/tools/risk-log');
  await showList(page);
  await heading(page, 'Data').click();
  await heading(page, 'Measuring').click();
  await link(page, 'Join checker').click();
  await expect(page).toHaveURL('/tools/join-checker');
  if (inMenu(page)) await expect(list(page)).toBeHidden();
  await showList(page);
  await expectInView(page, 'Join checker');
  await isOpen(page, 'Measuring', true);
  await isOpen(page, 'Planning', false);
  expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain(
    'easuring',
  );
  await page.reload();
  await showList(page);
  await isOpen(page, 'Measuring', false);
  await expectInView(page, 'Join checker');
});

test('a tool in a closed group is found by "Find a tool"', async ({ page }) => {
  await page.goto('/');
  await showList(page);
  await page.getByRole('textbox', { name: 'Find a tool' }).fill('metric tree');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL('/tools/metric-tree');
  if (inMenu(page)) await expect(list(page)).toBeHidden();
  await showList(page);
  await expectInView(page, 'Metric tree');
});

test('the headings are tall enough, without numbers', async ({ page }) => {
  await page.goto('/');
  await showList(page);
  const minimum = page.viewportSize().width < 700 ? 44 : 36;
  for (const { name } of GROUPS) {
    const { height } = await heading(page, name).boundingBox();
    expect(Number(height.toFixed(2))).toBeGreaterThanOrEqual(minimum);
    expect(name).not.toMatch(/\d/);
  }
  expect(new Set(GROUPS.flatMap((group) => group.tools))).toEqual(
    new Set(NAMES),
  );
});
