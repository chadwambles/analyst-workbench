// The eight tools for working with AI, on a build like the live site. AC-55 in
// specs/prompt-checker.md, and the same criterion in the other seven specs.
import { countScreen } from '../scripts/count-screen.js';
import { groups } from '../src/tools/registry.js';
import { chooseGroup } from './frame.js';
import { LIVE } from './live.js';
import { GROUPS, NAMES } from './names.js';
import { expect, test } from './test.js';

const IDS = groups.find(({ id }) => id === 'working-with-ai').tools;
const MINE = GROUPS.find(({ name }) => name === 'Working with AI').tools;

test.describe('the live site', () => {
  test.use({ baseURL: LIVE });

  test('AC-55: the heading has all eight tools, each with a link', async ({
    page,
  }) => {
    await page.goto('/');
    await expect(page.locator('main')).toContainText(
      `${NAMES.length} tools are ready to use, and 1 is coming soon.`,
    );
    await chooseGroup(page, 'Working with AI');
    const list = page
      .getByRole('main')
      .getByRole('list', { name: 'Working with AI', exact: true });
    await expect(list.getByRole('listitem')).toHaveCount(8);
    expect(MINE).toHaveLength(8);
    for (const name of MINE)
      await expect(list.getByRole('link', { name })).toBeVisible();
    await expect(list).not.toContainText('Coming soon');
  });

  test('AC-55: each of them opens', async ({ page }) => {
    expect(IDS).toHaveLength(8);
    for (const id of IDS) {
      const answer = await page.goto(`/tools/${id}`);
      expect(answer.status(), id).toBe(200);
      await expect(
        page.getByRole('main').getByRole('heading').first(),
      ).toBeVisible();
    }
  });

  test('its home page has at most 23 things to press', async ({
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
      expect((await countScreen(page, [])).site).toBeLessThanOrEqual(23);
    }
  });
});
