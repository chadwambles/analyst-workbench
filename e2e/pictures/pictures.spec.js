import { expect, test } from '../test.js';
import { tools } from '../../src/tools/registry.js';

// Every tool as it looks with the samples and with nothing in it, compared with
// the approved pictures beside this file. Fonts draw differently on Windows, so
// this runs on GitHub only: see playwright.pictures.config.js. A new picture is
// never approved without the product owner.

const ready = tools.filter(({ available }) => available);

async function open(page, path) {
  await page.goto(path);
  await expect(
    page.getByRole('main').getByRole('button').first(),
  ).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
}

for (const { id, name } of ready) {
  for (const [kind, path] of [
    ['sample', `/tools/${id}/sample`],
    ['empty', `/tools/${id}`],
  ]) {
    test(`${name}, ${kind}`, async ({ page }) => {
      await open(page, path);
      await expect(page).toHaveScreenshot(`${id}-${kind}.png`, {
        fullPage: true,
      });
    });
  }
}

test('a button that moves by 10px is noticed', async ({ page }) => {
  const { id } = ready[0];
  await open(page, `/tools/${id}`);
  await page
    .getByRole('main')
    .getByRole('button')
    .first()
    .evaluate((button) => {
      button.style.transform = 'translateX(10px)';
    });
  const moved = expect(page).toHaveScreenshot(`${id}-empty.png`, {
    fullPage: true,
    timeout: 3000,
  });
  await expect(moved).rejects.toThrow(/pixels .*are different/);
});
