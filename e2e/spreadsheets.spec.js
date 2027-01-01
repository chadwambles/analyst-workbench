// The eight tools for spreadsheets, on a build like the live site. AC-60 in
// specs/formula-explainer.md.
import { countScreen } from '../scripts/count-screen.js';
import { groups } from '../src/tools/registry.js';
import { chooseGroup } from './frame.js';
import { LIVE } from './live.js';
import { GROUPS, NAMES } from './names.js';
import { expect, test } from './test.js';

const IDS = groups.find(({ id }) => id === 'spreadsheets').tools;
const MINE = GROUPS.find(({ name }) => name === 'Spreadsheets').tools;

test.describe('the live site', () => {
  test.use({ baseURL: LIVE });

  test('AC-60: the heading has all eight tools, each with a link', async ({
    page,
  }) => {
    await page.goto('/');
    await expect(page.locator('main')).toContainText(
      `${NAMES.length} tools are ready to use, and 1 is coming soon.`,
    );
    await chooseGroup(page, 'Spreadsheets');
    const list = page
      .getByRole('main')
      .getByRole('list', { name: 'Spreadsheets', exact: true });
    await expect(list.getByRole('listitem')).toHaveCount(8);
    expect(MINE).toHaveLength(8);
    for (const name of MINE)
      await expect(list.getByRole('link', { name })).toBeVisible();
    await expect(list).not.toContainText('Coming soon');
  });

  test('AC-60: each of them opens', async ({ page }) => {
    expect(IDS).toHaveLength(8);
    for (const id of IDS) {
      const answer = await page.goto(`/tools/${id}`);
      expect(answer.status(), id).toBe(200);
      await expect(
        page.getByRole('main').getByRole('heading').first(),
      ).toBeVisible();
    }
  });

  test('its home page has at most 22 things to press', async ({
    page,
    browserName,
  }) => {
    test.skip(
      page.viewportSize().width !== 1280 || browserName !== 'chromium',
      'Counted on one screen',
    );
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');
    for (const tab of await page.getByRole('tab').all()) {
      await tab.click();
      expect((await countScreen(page, [])).site).toBeLessThanOrEqual(22);
    }
  });
});

test('a long formula in a guide does not make the page wider than a phone', async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 800 });
  for (const tool of IDS) {
    await page.goto(`/tools/${tool}/guide`);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    const wider = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(wider, tool).toBeLessThanOrEqual(0);
  }
});
