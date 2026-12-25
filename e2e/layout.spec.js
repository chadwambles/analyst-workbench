import { GREEN, readFocus } from './keyboard.js';
import { expect, test } from './test.js';

const toolList = (page) => page.getByRole('navigation', { name: 'Tools' });
const menuButton = (page) => page.getByRole('button', { name: 'Tools' });
const items = (page) => page.getByRole('region', { name: 'Sample items' });
const editor = (page) => page.getByRole('region', { name: 'Editor' });
const back = (page) => page.getByRole('button', { name: 'Back to items' });
const secondItem = (page) => page.getByRole('button', { name: 'Second item' });

async function expectNoSidewaysScroll(page) {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
}

async function expectLayoutFor(page, width) {
  await expect(items(page)).toBeVisible();
  await expectNoSidewaysScroll(page);
  if (width >= 1100) {
    await expect(toolList(page)).toBeVisible();
    await expect(menuButton(page)).toBeHidden();
  } else {
    await expect(toolList(page)).toBeHidden();
    await expect(menuButton(page)).toBeVisible();
  }
  if (width >= 700) {
    const left = await items(page).boundingBox();
    const right = await editor(page).boundingBox();
    expect(left.width).toBe(286);
    expect(right.x).toBeCloseTo(left.x + left.width + 12, 0);
    expect(right.y).toBe(left.y);
    expect(right.x + right.width).toBeCloseTo(width - 14, 0);
    await expect(back(page)).toBeHidden();
  } else {
    await expect(editor(page)).toBeHidden();
  }
}

test('the columns match the width of the screen', async ({ page }) => {
  await page.goto('/layout');
  await expectLayoutFor(page, page.viewportSize().width);
});

test('the layout changes exactly at 1100 and 700px', async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'Sets its own widths');
  await page.goto('/layout');
  for (const width of [1100, 1099, 700, 699]) {
    await page.setViewportSize({ width, height: 800 });
    await expectLayoutFor(page, width);
  }
});

test('the columns fill the screen down to the footer', async ({ page }) => {
  await page.goto('/layout');
  const { height } = page.viewportSize();
  const box = await items(page).boundingBox();
  const footer = await page.getByRole('contentinfo').boundingBox();
  expect(box.y + box.height).toBeCloseTo(footer.y - 12, 0);
  expect(footer.y + footer.height).toBeCloseTo(height - 14, 0);
  const scrolls = await page.evaluate(
    () => document.documentElement.scrollHeight > window.innerHeight,
  );
  expect(scrolls).toBe(false);
});

test('choosing an item opens it in the editor', async ({ page }) => {
  await page.goto('/layout');
  await secondItem(page).click();
  await expect(
    editor(page).getByRole('heading', { name: 'Second item' }),
  ).toBeVisible();
  await expectNoSidewaysScroll(page);
});

test('on a phone the editor replaces the list, and focus follows', async ({
  page,
}) => {
  test.skip(page.viewportSize().width >= 700, 'One column only under 700px');
  await page.goto('/layout');
  await secondItem(page).focus();
  await page.keyboard.press('Enter');
  await expect(items(page)).toBeHidden();
  await expect(editor(page)).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(back(page)).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(editor(page)).toBeHidden();
  await expect(secondItem(page)).toBeFocused();
});

test('on wider screens choosing an item leaves focus on it', async ({
  page,
}) => {
  test.skip(page.viewportSize().width < 700, 'Side by side from 700px');
  await page.goto('/layout');
  await secondItem(page).focus();
  await page.keyboard.press('Enter');
  await expect(
    editor(page).getByRole('heading', { name: 'Second item' }),
  ).toBeVisible();
  await expect(secondItem(page)).toBeFocused();
});

test('the menu opens, and closes on a second press or Escape', async ({
  page,
}) => {
  test.skip(page.viewportSize().width >= 1100, 'The list is always visible');
  await page.goto('/layout');
  const before = await items(page).boundingBox();
  await expect(menuButton(page)).toHaveAttribute('aria-expanded', 'false');

  await menuButton(page).click();
  await expect(toolList(page)).toBeVisible();
  await expect(menuButton(page)).toHaveAttribute('aria-expanded', 'true');
  const after = await items(page).boundingBox();
  expect(after.y).toBeGreaterThan(before.y);
  await expectNoSidewaysScroll(page);

  await menuButton(page).click();
  await expect(toolList(page)).toBeHidden();

  await menuButton(page).click();
  if (page.viewportSize().width >= 700) {
    // Guides and Templates come first, in the header.
    await page.keyboard.press('Tab');
    await page.keyboard.press('Tab');
  }
  await page.keyboard.press('Tab');
  await expect(
    page.getByRole('textbox', { name: 'Find a tool' }),
  ).toBeFocused();
  await page.keyboard.press('Tab');
  // The headings of the groups, which start closed.
  await expect(toolList(page).getByRole('button').first()).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(toolList(page)).toBeHidden();
  await expect(menuButton(page)).toBeFocused();
});

test('a tool without items has no middle column', async ({ page }) => {
  await page.goto('/layout?single');
  await expect(
    page.getByRole('heading', { name: 'One thing to edit' }),
  ).toBeVisible();
  const main = await page.getByRole('main').boundingBox();
  const expectedLeft = page.viewportSize().width >= 1100 ? 14 + 216 + 12 : 14;
  expect(main.x).toBeCloseTo(expectedLeft, 0);
  await expect(page.getByRole('main').getByRole('button')).toHaveCount(0);
});

// Puts the control that has the focus off the screen, as Safari does at times.
// Then waits until the page has been drawn a few times.
const scrollAway = (page) =>
  page.evaluate(
    () =>
      new Promise((done) => {
        window.scrollTo(0, document.body.scrollHeight);
        const next = (left) =>
          left > 0
            ? requestAnimationFrame(() => next(left - 1))
            : done(window.scrollY);
        next(4);
      }),
  );

test('what Tab reaches stays in view, unless the visitor scrolls', async ({
  page,
}) => {
  await page.goto('/tools/readout-builder/guide');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  await page.getByRole('link', { name: 'Analyst Workbench' }).focus();
  // A busy computer can take longer than the time this holds for.
  await expect(async () => {
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.keyboard.press('Tab');
    expect(await scrollAway(page)).toBeLessThan(100);
  }).toPass({ timeout: 15000 });

  await page.evaluate(() => window.scrollTo(0, 0));
  await page.keyboard.press('Tab');
  await page.evaluate(() => document.dispatchEvent(new WheelEvent('wheel')));
  expect(await scrollAway(page)).toBeGreaterThan(300);
});

test('Tab brings all of a field into view, with the box and ring around it', async ({
  page,
}) => {
  await page.goto('/tools/data-profile-queries/sample');
  if (page.viewportSize().width < 700) {
    await page
      .getByRole('list', { name: 'Your tables' })
      .getByRole('button')
      .first()
      .click();
  }
  const text = page.getByRole('textbox', { name: 'Name in the database' });
  await expect(text).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  await page.getByRole('combobox', { name: 'Database' }).focus();
  // The words of the field just fit, and the box around it does not.
  await text.evaluate((field) => {
    // Room to scroll, also on a wide screen.
    document.body.style.minHeight = '300vh';
    window.scrollBy(0, field.getBoundingClientRect().top - 1);
  });
  await page.keyboard.press('Shift+Tab');
  await expect(text).toBeFocused();
  await expect
    .poll(() => readFocus(page))
    .toEqual({ name: 'Name in the database', ring: GREEN, whole: true });
});

test('on a low screen the list of tools scrolls in its own box', async ({
  page,
}) => {
  test.skip(page.viewportSize().width < 1100, 'In the menu under 1100px');
  await page.setViewportSize({ width: 1280, height: 480 });
  // The last tool of the last group, which is under the edge without scrolling.
  await page.goto('/tools/release-notes');
  const link = page
    .getByRole('navigation', { name: 'Tools' })
    .getByRole('link', { name: 'Release notes' });
  await expect(link).toHaveAttribute('aria-current', 'page');
  await expect(link).toBeInViewport({ ratio: 1 });
  const heights = await page.evaluate(() => [
    document.documentElement.scrollHeight,
    window.innerHeight,
  ]);
  expect(heights[0]).toBe(heights[1]);
});
