import { readFile } from 'node:fs/promises';
import { GROUPS, GUIDES, TEMPLATES } from './names.js';
import { expect, test } from './test.js';

const TOOL = '/tools/user-story-writer';
const GUIDE = 'Why every story needs a check that refuses';
const TEMPLATE = 'src/tools/user-story-writer/template.xlsx';

const isPhone = (page) => page.viewportSize().width < 700;
const pageLink = (page, name) =>
  page
    .getByRole('navigation', { name: 'Guides and templates' })
    .getByRole('link', { name });
const title = (page, name) => page.getByRole('heading', { level: 1, name });

// On a phone the links are in the menu, under the tools.
async function showLinks(page) {
  await expect(page.getByRole('main')).toBeVisible();
  if (isPhone(page)) {
    await expect(pageLink(page, 'Guides')).toBeHidden();
    await page.getByRole('button', { name: 'Tools' }).click();
  }
}

for (const [name, path] of [
  ['Guides', '/guides'],
  ['Templates', '/templates'],
]) {
  test(`${name} opens from every page and is marked as current`, async ({
    page,
    baseURL,
  }) => {
    const outside = [];
    page.on('request', (request) => {
      const { protocol, host } = new URL(request.url());
      if (protocol.startsWith('http') && host !== new URL(baseURL).host) {
        outside.push(request.url());
      }
    });
    await page.goto(TOOL);
    await showLinks(page);
    await expect(pageLink(page, name)).toHaveCount(1);
    const { height } = await pageLink(page, name).boundingBox();
    // Firefox can measure 44 pixels as 43.99994.
    expect(Number(height.toFixed(2))).toBeGreaterThanOrEqual(
      isPhone(page) ? 44 : 36,
    );
    await pageLink(page, name).click();

    await expect(page).toHaveURL(path);
    await expect(title(page, name)).toBeVisible();
    await expect(page.getByRole('main')).not.toContainText('More follow');
    await showLinks(page);
    await expect(pageLink(page, name)).toHaveAttribute('aria-current', 'page');
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
    expect(outside).toEqual([]);
  });
}

for (const [path, words] of [
  ['/guides', GUIDES],
  ['/templates', TEMPLATES.map((template) => template.words)],
]) {
  test(`${path} has everything under the heading of its tool`, async ({
    page,
  }) => {
    await page.goto(path);
    const main = page.getByRole('main');
    await expect(main.getByRole('heading', { level: 2 })).toHaveText(
      GROUPS.map(({ name }) => name),
    );
    for (const { name, start, tools } of GROUPS) {
      const items = main
        .getByRole('list', { name, exact: true })
        .getByRole('listitem');
      await expect(items).toContainText(
        words.slice(start, start + tools.length),
      );
      await expect(items).toHaveCount(tools.length);
    }
    await expect(main.getByRole('button')).toHaveCount(0);
  });
}

test('the Guides page lists the guide and opens it by keyboard', async ({
  page,
}) => {
  await page.goto('/guides');
  const entries = page.getByRole('main');
  await expect(entries.getByRole('listitem')).toHaveText(GUIDES);
  const link = entries.getByRole('link', { name: GUIDE });
  await link.focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(`${TOOL}/guide`);
  await expect(title(page, GUIDE)).toBeFocused();
});

test('the Templates page downloads the template and opens the tool', async ({
  page,
}) => {
  await page.goto('/templates');
  const entries = page.getByRole('main');
  await expect(entries.getByRole('listitem')).toHaveCount(TEMPLATES.length);
  for (const { words, link, fileName } of TEMPLATES) {
    await expect(entries).toContainText(words);
    await expect(
      entries.getByRole('link', { name: link, exact: true }),
    ).toHaveAttribute('download', fileName);
  }

  await entries
    .getByRole('link', { name: 'Download the user story template' })
    .focus();
  const downloading = page.waitForEvent('download');
  await page.keyboard.press('Enter');
  const file = await downloading;
  expect(file.suggestedFilename()).toBe('user-story-template.xlsx');
  expect(await readFile(await file.path())).toEqual(await readFile(TEMPLATE));

  await page.keyboard.press('Tab');
  await expect(
    entries.getByRole('link', { name: 'Open the user story writer' }),
  ).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(TOOL);
});

test('the links in the phone menu follow the tools by keyboard', async ({
  page,
}) => {
  test.skip(!isPhone(page), 'The links are in the header on wider screens');
  await page.goto('/');
  await page.getByRole('button', { name: 'Tools' }).focus();
  await page.keyboard.press('Enter');
  await page.keyboard.press('Tab');
  await expect(
    page.getByRole('textbox', { name: 'Find a tool' }),
  ).toBeFocused();
  for (const { name } of GROUPS) {
    await page.keyboard.press('Tab');
    await expect(page.getByRole('button', { name })).toBeFocused();
  }
  for (const name of ['Guides', 'Templates']) {
    await page.keyboard.press('Tab');
    await expect(pageLink(page, name)).toBeFocused();
  }
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL('/templates');
  await expect(pageLink(page, 'Templates')).toBeHidden();
});
