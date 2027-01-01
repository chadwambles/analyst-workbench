// The Working with AI group waits for the product owner. Until then the live site shows
// nothing of it, and no file of it has anything of it. The criterion in
// specs/prompt-checker.md, and the same one in the other seven specs.
import { readFileSync } from 'node:fs';
import { groups, needs, tools } from '../src/tools/working-with-ai.previews.js';
import { countScreen } from '../scripts/count-screen.js';
import { filesIn, LIVE, textFiles, wordsOnlyIn } from './live.js';
import { NAMES } from './names.js';
import { expect, test } from './test.js';

const IDS = tools.map(({ id }) => id);

test.describe('the live site', () => {
  test.use({ baseURL: LIVE });

  test('no file of it has anything of the group', ({
    viewport,
    browserName,
  }) => {
    test.skip(
      viewport.width !== 1280 || browserName !== 'chromium',
      'It only reads files',
    );
    const isTheirs = (path) =>
      /[\\/]working-with-ai\.previews\.js$/.test(path) ||
      IDS.some((id) => path.split(/[\\/]/).includes(id));
    const live = textFiles('dist-live').map((path) => [
      path,
      readFileSync(path, 'utf8'),
    ]);
    const filesWith = (words) =>
      live
        .filter(([, text]) => text.includes(words))
        .map(([path]) => `${words}: ${path}`);
    const words = wordsOnlyIn(isTheirs);
    expect(words.length).toBeGreaterThan(20);
    expect(words.flatMap(filesWith)).toEqual([]);
    expect(
      [
        ...IDS,
        ...tools.flatMap(({ name, description }) => [name, description]),
        ...groups.map(({ name }) => name),
        ...groups.map(({ id }) => `home-${id}`),
        ...Object.values(needs),
      ].flatMap(filesWith),
    ).toEqual([]);
    expect(
      filesIn('dist-live').filter((path) =>
        IDS.some((id) => path.includes(id)),
      ),
    ).toEqual([]);
  });

  test('it has eight headings, and counts only its own tools', async ({
    page,
  }) => {
    await page.goto('/');
    await expect(page.locator('main')).toContainText(
      `${NAMES.length} tools are ready to use, and 1 is coming soon.`,
    );
    await expect(page.locator('body')).not.toContainText('Working with AI');
    for (const { name } of tools)
      await expect(page.locator('body')).not.toContainText(name);
  });

  test('its home page still has at most 22 things to press', async ({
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

  test('an address of it is a page that is not there', async ({ page }) => {
    for (const id of IDS) {
      const answer = await page.goto(`/tools/${id}`);
      expect(answer.status(), id).toBe(404);
    }
  });
});
