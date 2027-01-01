// Four of the eight tools for spreadsheets wait for the product owner. Until then the live
// site shows nothing of them, and no file of it has anything of them. AC-60 in
// specs/formula-explainer.md, and the same criterion in the specs of those four.
import { readFileSync } from 'node:fs';
import { needs, tools } from '../src/tools/spreadsheets.previews.js';
import { countScreen } from '../scripts/count-screen.js';
import { chooseGroup } from './frame.js';
import { filesIn, LIVE, textFiles, wordsOnlyIn } from './live.js';
import { NAMES } from './names.js';
import { expect, test } from './test.js';

const IDS = tools.map(({ id }) => id);

test.describe('the live site', () => {
  test.use({ baseURL: LIVE });

  test('AC-60: no file of it has anything of the tools that wait', ({
    viewport,
    browserName,
  }) => {
    test.skip(
      viewport.width !== 1280 || browserName !== 'chromium',
      'It only reads files',
    );
    const isTheirs = (path) =>
      /[\\/](spreadsheets|fixer)\.previews\.js$/.test(path) ||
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
        ...Object.values(needs),
      ].flatMap(filesWith),
    ).toEqual([]);
    expect(
      filesIn('dist-live').filter((path) =>
        IDS.some((id) => path.includes(id)),
      ),
    ).toEqual([]);
  });

  test('AC-60: it has the heading with four tools, and counts only its own tools', async ({
    page,
  }) => {
    await page.goto('/');
    await expect(page.locator('main')).toContainText(
      `${NAMES.length} tools are ready to use, and 1 is coming soon.`,
    );
    await chooseGroup(page, 'Spreadsheets');
    await expect(
      page
        .getByRole('main')
        .getByRole('list', { name: 'Spreadsheets', exact: true })
        .getByRole('listitem'),
    ).toHaveCount(4);
    for (const { name } of tools) {
      await expect(page.locator('body')).not.toContainText(name);
    }
  });

  test('AC-60: its home page has at most 22 things to press', async ({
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

  test('AC-60: an address of it is a page that is not there', async ({
    page,
  }) => {
    for (const id of IDS) {
      const answer = await page.goto(`/tools/${id}`);
      expect(answer.status(), id).toBe(404);
    }
  });
});

test('a long formula in a guide does not make the page wider than a phone', async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 800 });
  for (const tool of [
    'formula-explainer',
    'formula-error',
    'lookup-builder',
    'conditional-formula',
  ]) {
    await page.goto(`/tools/${tool}/guide`);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    const wider = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(wider, tool).toBeLessThanOrEqual(0);
  }
});
