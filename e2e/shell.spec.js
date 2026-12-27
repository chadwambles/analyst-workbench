import { GROUPS, NAMES, SOON } from './names.js';
import { showTools, toolList } from './frame.js';
import { expect, test } from './test.js';

const storyLink = (page) =>
  toolList(page).getByRole('link', { name: 'User story writer' });

const heading = (page, name) => toolList(page).getByRole('button', { name });

async function openEveryGroup(page) {
  await showTools(page);
  for (const { name } of GROUPS) await heading(page, name).click();
}

test('the tool list shows every tool in order', async ({ page }) => {
  await page.goto('/guides');
  await openEveryGroup(page);
  const items = toolList(page).getByRole('listitem');
  // One that can't be opened yet says so, in its own place.
  const isSoon = (name) => SOON.some((tool) => tool.name === name);
  await expect(items).toHaveText(
    GROUPS.flatMap(({ shown }) =>
      shown.map((name) => (isSoon(name) ? `${name}Coming soon` : name)),
    ),
  );
});

test('every tool is a link', async ({ page }) => {
  await page.goto('/guides');
  await openEveryGroup(page);
  await expect(toolList(page).getByRole('link')).toHaveText(NAMES);
});

test('the story writer link opens its page and is marked as current', async ({
  page,
}) => {
  await page.goto('/guides');
  await showTools(page);
  await heading(page, GROUPS[0].name).click();
  await expect(storyLink(page)).not.toHaveAttribute('aria-current');
  await storyLink(page).click();
  await expect(page).toHaveURL('/tools/user-story-writer');
  await expect(
    page.getByRole('heading', { level: 1, name: 'User story writer' }),
  ).toBeVisible();
  // There, the list is behind "All tools".
  await expect(toolList(page)).toBeHidden();
  await showTools(page);
  await expect(storyLink(page)).toHaveAttribute('aria-current', 'page');
  await expect(storyLink(page)).toHaveCSS(
    'background-color',
    'rgb(230, 233, 226)',
  );
  await expect(storyLink(page)).toHaveCSS('font-weight', '600');
});

test('a tool that is not ready has no page yet', async ({ page }) => {
  await page.goto('/tools/no-such-tool');
  await expect(
    page.getByRole('heading', { level: 1, name: 'Page not found' }),
  ).toBeVisible();
});

test('every tool shows the privacy line and links home', async ({ page }) => {
  await page.goto('/tools/user-story-writer');
  await expect(
    page.getByText('Your work stays on this device', { exact: true }),
  ).toBeVisible();
  await page.getByRole('link', { name: 'Analyst Workbench' }).click();
  await expect(page).toHaveURL('/');
});

test('the sidebar and its tools work by keyboard', async ({ page }) => {
  await page.goto('/guides');
  await expect(page.getByRole('main')).toBeVisible();
  await page.keyboard.press('Tab');
  if (page.viewportSize().width < 1100) {
    await expect(page.getByRole('button', { name: 'All tools' })).toBeFocused();
    await page.keyboard.press('Enter');
    // It opens at the page that is open.
    await expect(
      page.getByRole('link', { name: 'Guides', exact: true }),
    ).toBeFocused();
    await page.getByRole('textbox', { name: 'Find a tool' }).focus();
  } else {
    await expect(
      page.getByRole('link', { name: 'Analyst Workbench' }),
    ).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(
      page.getByRole('textbox', { name: 'Find a tool' }),
    ).toBeFocused();
  }
  await page.keyboard.press('Tab');
  await expect(heading(page, GROUPS[0].name)).toBeFocused();
  await page.keyboard.press('Enter');
  await page.keyboard.press('Tab');
  await expect(storyLink(page)).toBeFocused();
  await expect(storyLink(page)).toHaveCSS('outline-style', 'solid');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL('/tools/user-story-writer');
});

test('the story writer link is tall enough for the screen', async ({
  page,
}) => {
  await page.goto('/guides');
  await showTools(page);
  await heading(page, GROUPS[0].name).click();
  // Firefox can measure 44 pixels as 43.99994.
  const { height } = await storyLink(page).boundingBox();
  const minimum = page.viewportSize().width < 700 ? 44 : 32;
  expect(Number(height.toFixed(2))).toBeGreaterThanOrEqual(minimum);
});

test('tool page stays inside the screen and on its own host', async ({
  page,
  baseURL,
}) => {
  const hosts = new Set();
  page.on('request', (request) => {
    const { protocol, host } = new URL(request.url());
    if (protocol.startsWith('http')) hosts.add(host);
  });
  await page.goto('/tools/user-story-writer', { waitUntil: 'networkidle' });
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
  expect([...hosts]).toEqual([new URL(baseURL).host]);
});
