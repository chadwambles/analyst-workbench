// The trial looks of milestone 61. This file goes when they do, in step 61.14.
import { lookPath, looks, screens } from '../src/app/test-pages/looks/names.js';
import { expect, test } from './test.js';

const trial = looks.filter(({ id }) => id !== 'today');

async function expectNoSidewaysScroll(page) {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
}

let errors;
test.beforeEach(({ page }) => {
  errors = [];
  page.on('pageerror', ({ message }) => errors.push(message));
  page.on('console', (one) => {
    if (one.type() === 'error') errors.push(one.text());
  });
});
test.afterEach(() => expect(errors).toEqual([]));

for (const look of looks) {
  for (const screen of screens) {
    test(`${look.name}, ${screen.name}: opens and fits`, async ({ page }) => {
      await page.goto(lookPath(look.id, screen.id));
      await expect(page.getByRole('main')).toBeVisible();
      await expect(
        page
          .getByRole('navigation', { name: 'Look' })
          .locator('[aria-current]'),
      ).toHaveText(look.name);
      if (screen.id === 'risk-log' && look.id !== 'today')
        await expect(page.getByRole('main')).toContainText(
          'Nothing you change',
        );
      await expectNoSidewaysScroll(page);
    });
  }
}

const ROWS = {
  'risk-log': { add: 'Add a risk', part: 'cause' },
  'vendor-scorecard': { add: 'Add a need', part: 'need' },
  'process-map': { add: 'Add a step', part: 'name' },
};

for (const look of trial) {
  for (const [screen, { add, part }] of Object.entries(ROWS)) {
    test(`${look.name}, ${screen}: add a row, delete it, and undo`, async ({
      page,
    }) => {
      await page.goto(lookPath(look.id, screen));
      // On a phone, one look starts with the list of items.
      const first = page.getByRole('button', { name: add, exact: true });
      const firstItem = {
        'risk-log': 'Move to the new invoice system',
        'vendor-scorecard': 'Booking software for the clinic',
        'process-map': 'Taking a cake order',
      }[screen];
      await expect(page.getByRole('main')).toBeVisible();
      if (!(await first.isVisible()))
        await page
          .getByRole('button', { name: new RegExp(`^${firstItem}`) })
          .click();
      await first.click();
      const field = page.locator(':focus');
      await expect(field).toHaveAttribute(
        'data-field-id',
        new RegExp(`-${part}$`),
      );
      await field.fill('Written by a test');
      const remove = page.getByRole('button', { name: /^Delete/ });
      if (!(await remove.last().isVisible()))
        await page
          .getByRole('button', { name: /^More for / })
          .last()
          .click();
      await remove.last().click();
      await expect(page.getByText('Written by a test')).toHaveCount(0);
      await page.getByRole('button', { name: 'Undo' }).click();
      await expect(
        page.locator(`[data-field-id$="-${part}"]:focus`),
      ).toHaveValue('Written by a test');
      // Nothing is saved, whatever was done.
      expect(await page.evaluate(() => Object.keys(localStorage))).toEqual([]);
    });
  }
}

for (const look of trial) {
  test(`${look.name}: a press in a menu does what it says`, async ({
    page,
  }) => {
    await page.goto(lookPath(look.id, 'risk-log'));
    const more = page.getByRole('button', {
      name: /^More for (this|your) log$/,
    });
    const firstLog = page.getByRole('button', { name: /^Move to the new/ });
    await expect(page.getByRole('main')).toBeVisible();
    if (!(await more.isVisible())) await firstLog.click();
    await more.click();
    await page
      .getByRole(look.id === 'unfold' ? 'menuitem' : 'button', {
        name: 'Duplicate log',
      })
      .click();
    await expect(
      page.getByRole('textbox', { name: 'Name of the log' }),
    ).toHaveValue('Copy of Move to the new invoice system');
  });
}

test('the comparison shows the counts, and opens a look', async ({ page }) => {
  await page.goto('/looks');
  await page.getByRole('button', { name: 'Process map' }).click();
  await expect(
    page.getByRole('row', { name: /^Things to press or fill in 95 / }),
  ).toBeVisible();
  await expectNoSidewaysScroll(page);
  const pictures = page.getByRole('img');
  await expect(pictures).toHaveCount(8);
  await page
    .getByRole('region', { name: '3. Side by side' })
    .getByRole('link', { name: 'Open process map in this look' })
    .click();
  await expect(page).toHaveURL(/\/looks\/side\/process-map$/);
  await page
    .getByRole('navigation', { name: 'Look' })
    .getByRole('link', { name: '1. Page' })
    .click();
  await expect(page).toHaveURL(/\/looks\/page\/process-map$/);
});

test('Today is the real page, and the bar stays while it is used', async ({
  page,
}) => {
  await page.goto(lookPath('today', 'risk-log'));
  await page.getByRole('button', { name: /^Summer reading program/ }).click();
  await expect(
    page.getByRole('textbox', { name: 'Name of the log' }),
  ).toHaveValue('Summer reading program');
  await page.goto('/tools/risk-log/sample?look=today');
  await page
    .getByRole('navigation', { name: 'Look' })
    .getByRole('link', { name: '3. Side by side' })
    .click();
  await expect(page).toHaveURL(/\/looks\/side\/risk-log$/);
});
