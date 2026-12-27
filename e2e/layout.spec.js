import { GREEN, readFocus } from './keyboard.js';
import { showTools, toolList } from './frame.js';
import { expect, test } from './test.js';

const items = (page) => page.getByRole('region', { name: 'Sample items' });
const editor = (page) => page.getByRole('region', { name: 'Editor' });
const back = (page) => page.getByRole('button', { name: 'Back to items' });
// Shows the sidebar over the page where there is no room beside it.
const drawerButton = (page) =>
  page.getByRole('button', { name: 'Sample items', exact: true });
const secondItem = (page) => page.getByRole('button', { name: 'Second item' });

async function expectNoSidewaysScroll(page) {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
}

async function expectLayoutFor(page, width) {
  await expectNoSidewaysScroll(page);
  await expect(toolList(page)).toHaveCount(0);
  if (width >= 1100) {
    const left = await page.locator('[data-sidebar]').boundingBox();
    const right = await page.getByRole('main').boundingBox();
    expect(left.width).toBe(264);
    expect(right.x).toBe(264);
    expect(right.width).toBe(width - 264);
    await expect(items(page)).toBeVisible();
    await expect(drawerButton(page)).toBeHidden();
  } else if (width >= 700) {
    await expect(items(page)).toBeHidden();
    await expect(drawerButton(page)).toBeVisible();
    expect((await editor(page).boundingBox()).width).toBe(width);
  } else {
    await expect(items(page)).toBeVisible();
    await expect(editor(page)).toBeHidden();
  }
  if (width >= 700) await expect(back(page)).toHaveCount(0);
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

test('the sidebar and the line at the bottom reach the end of the screen', async ({
  page,
}) => {
  await page.goto('/layout');
  const { height, width } = page.viewportSize();
  const end = ({ y, height: tall }) => y + tall;
  if (width >= 1100 || width < 700) {
    const box = await page.locator('[data-sidebar]').boundingBox();
    expect(end(box)).toBeCloseTo(height, 0);
  }
  if (width >= 700) {
    const bar = await page.locator('[data-next]').boundingBox();
    expect(end(bar)).toBeCloseTo(height, 0);
  }
  const scrolls = await page.evaluate(
    () => document.documentElement.scrollHeight > window.innerHeight,
  );
  expect(scrolls).toBe(false);
});

test('choosing an item opens it in the editor', async ({ page }) => {
  await page.goto('/layout');
  const { width } = page.viewportSize();
  if (width >= 700 && width < 1100) await drawerButton(page).click();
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
  test.skip(page.viewportSize().width < 1100, 'Side by side from 1100px');
  await page.goto('/layout');
  await secondItem(page).focus();
  await page.keyboard.press('Enter');
  await expect(
    editor(page).getByRole('heading', { name: 'Second item' }),
  ).toBeVisible();
  await expect(secondItem(page)).toBeFocused();
});

test('the sidebar over the page opens, and closes on "Close", Escape or a press beside it', async ({
  page,
}) => {
  const { width } = page.viewportSize();
  test.skip(width >= 1100, 'The sidebar is always beside the page');
  // On a phone the page of a tool has its list instead.
  await page.goto(width < 700 ? '/guides' : '/layout');
  const button =
    width < 700
      ? page.getByRole('button', { name: 'All tools', exact: true })
      : drawerButton(page);
  const sidebar = page.getByRole('complementary', { name: 'Sidebar' });
  const before = await page.getByRole('main').boundingBox();
  await expect(button).toHaveAttribute('aria-expanded', 'false');

  await button.click();
  await expect(sidebar).toBeVisible();
  await expect(sidebar.locator(':focus')).toHaveCount(1);
  await expect(button).toHaveAttribute('aria-expanded', 'true');
  // It lies over the page, which stays where it is.
  expect(await page.getByRole('main').boundingBox()).toEqual(before);
  await expectNoSidewaysScroll(page);

  await sidebar.getByRole('button', { name: 'Close' }).click();
  await expect(sidebar).toBeHidden();
  await expect(button).toBeFocused();

  await button.click();
  await page.mouse.click(width - 20, 400);
  await expect(sidebar).toBeHidden();

  await button.click();
  await page.keyboard.press('Escape');
  await expect(sidebar).toBeHidden();
  await expect(button).toBeFocused();
});

test('a tool without items has no list, and nothing to press on its page', async ({
  page,
}) => {
  await page.goto('/layout?single');
  await expect(
    page.getByRole('heading', { name: 'One thing to edit' }),
  ).toBeVisible();
  const main = await page.getByRole('main').boundingBox();
  expect(main.x).toBe(page.viewportSize().width >= 1100 ? 264 : 0);
  await expect(items(page)).toHaveCount(0);
  await expect(
    page.getByRole('main').getByRole('button').filter({ visible: true }),
  ).toHaveText(page.viewportSize().width >= 1100 ? [] : ['All tools']);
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
  // What comes just before the first link of the page.
  const before =
    page.viewportSize().width < 1100
      ? page.getByRole('button', { name: 'All tools' })
      : page.getByRole('link', { name: 'Made by Chad Wambles' });
  // A busy computer can take longer than the time this holds for.
  await expect(async () => {
    await before.focus();
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.keyboard.press('Tab');
    expect(await scrollAway(page)).toBeLessThan(100);
  }).toPass({ timeout: 15000 });

  await before.focus();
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
  test.skip(
    page.viewportSize().width < 1100,
    'The page scrolls with it under 1100px',
  );
  await page.setViewportSize({ width: 1280, height: 480 });
  // The last tool of the last group, which is under the edge without scrolling.
  await page.goto('/tools/release-notes');
  await showTools(page);
  const link = toolList(page).getByRole('link', { name: 'Release notes' });
  await expect(link).toHaveAttribute('aria-current', 'page');
  await expect(link).toBeInViewport({ ratio: 1 });
  // The list moved, and not the page.
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
  expect(
    await page.locator('[data-scrolls]').evaluate((box) => box.scrollTop),
  ).toBeGreaterThan(0);
});

test('the sidebar over the page goes away after every choice, and the focus goes to its button', async ({
  page,
}) => {
  const { width } = page.viewportSize();
  test.skip(width < 700 || width >= 1100, 'Beside the page, or a page itself');
  await page.goto('/tools/risk-log/sample');
  const button = page.getByRole('button', { name: 'Your logs', exact: true });
  const sidebar = page.getByRole('complementary', { name: 'Sidebar' });
  for (const at of [1, 2, 3, 3]) {
    await button.click();
    await expect(sidebar).toBeVisible();
    await sidebar.getByRole('listitem').nth(at).getByRole('button').click();
    await expect(sidebar).toBeHidden();
    await expect(button).toBeFocused();
  }
});

test('choosing the tool that is open brings the items back', async ({
  page,
}) => {
  test.skip(page.viewportSize().width < 1100, 'The sidebar closes there');
  await page.goto('/tools/risk-log');
  await page.getByRole('button', { name: 'Start your first log' }).click();
  for (let left = 2; left > 0; left -= 1) {
    await showTools(page);
    await toolList(page).getByRole('link', { name: 'Risk log' }).click();
    await expect(toolList(page)).toHaveCount(0);
    await expect(page.getByRole('list', { name: 'Your logs' })).toBeVisible();
  }
});

test('a tool opened from the list has the focus', async ({ page }) => {
  await page.goto('/tools/risk-log/sample');
  await showTools(page);
  const heading = toolList(page).getByRole('button', { name: 'SQL' });
  await heading.click();
  await toolList(page).getByRole('link', { name: 'Query checker' }).focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL('/tools/query-checker');
  await expect(page.getByRole('main')).toBeFocused();
});
