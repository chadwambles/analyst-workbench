import { unfoldAll } from '../reveal.js';
import { LIVE } from '../live.js';
import { expect, test } from '../test.js';
import { tools } from '../../src/tools/registry.js';

// Every tool as it looks with the samples and with nothing in it, compared with
// the approved pictures beside this file. Fonts draw differently on Windows, so
// this runs on GitHub only: see playwright.pictures.config.js. A new picture is
// never approved without the product owner.

const ready = tools.filter(
  ({ available, inPreviews }) => available || inPreviews,
);

async function open(page, path) {
  // A timeline shows where today is.
  await page.clock.setFixedTime(new Date('2027-12-27T12:00:00'));
  await page.goto(path);
  await expect(
    page.getByRole('main').getByRole('button').first(),
  ).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
}

// The window gets as tall as the page. The line at the bottom would otherwise be in
// the middle of the picture, with a strip of the page hidden behind it.
async function showWhole(page) {
  const { width } = page.viewportSize();
  const measure = () =>
    page.evaluate(() => [
      document.documentElement.scrollHeight,
      window.innerHeight,
    ]);
  await expect
    .poll(async () => {
      const [height, shown] = await measure();
      // A drawing gets taller with the window, so this can take a few times.
      if (height > shown) await page.setViewportSize({ width, height });
      const [after, now] = await measure();
      return after - now;
    })
    .toBe(0);
}

function takePictures({ id, name }, file = id) {
  for (const [kind, path] of [
    ['sample', `/tools/${id}/sample`],
    ['empty', `/tools/${id}`],
  ]) {
    test(`${name}, ${kind}`, async ({ page }) => {
      await open(page, path);
      await showWhole(page);
      await expect(page).toHaveScreenshot(`${file}-${kind}.png`, {
        fullPage: true,
      });
    });
  }
}
for (const tool of ready) takePictures(tool);

// It looks different where it is live, because previews have more. See
// scripts/variants.js.
test.describe('the live site', () => {
  test.use({ baseURL: LIVE });
  takePictures(
    ready.find(({ id }) => id === 'sql-translator'),
    'sql-translator-live',
  );
});

// All invented. It has a match of each kind that a visitor sees most.
const CLINIC = `first_name,last_name,phone,town,login,card_end,notes
Mary,Okonkwo,212-555-0142,Austin,mokonkwo,4821,"Mrs. Okonkwo called, will come back in May"
Will,Carter,212-555-0187,Paris,front,0142,Call 212-555-0142 first
Priya,Raman,212-555-0116,Austin,front,1987,Moved to Friday
`;
const USES = ['Mask', 'Mask', 'Remove', 'Keep', 'Keep', 'Keep', 'Keep'];

test('CSV masker, matches', async ({ page }) => {
  await open(page, '/tools/csv-masker');
  await page
    .getByRole('button', { name: 'Start your first masking plan' })
    .click();
  const file = page.getByRole('region', { name: 'The file', exact: true });
  await file.locator('input[type=file]').setInputFiles({
    name: 'clinic.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from(CLINIC),
  });
  await page.getByRole('button', { name: 'Yes, these are headings' }).click();
  await expect(page.locator('[data-row]')).toHaveCount(USES.length);
  await unfoldAll(page);
  const choices = page.getByRole('combobox', { name: /What to do with it/ });
  await expect(choices).toHaveCount(USES.length);
  for (const [index, label] of USES.entries()) {
    await choices.nth(index).selectOption({ label });
  }
  await page
    .getByRole('main')
    .getByRole('button', { name: 'Check the copy', exact: true })
    .last()
    .click();
  await expect(page.getByRole('region', { name: 'The matches' })).toBeVisible();
  await showWhole(page);
  await expect(page).toHaveScreenshot('csv-masker-matches.png', {
    fullPage: true,
  });
});

test('a button that moves by 10px is noticed', async ({ page }) => {
  const { id } = ready[0];
  await open(page, `/tools/${id}`);
  await showWhole(page);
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
