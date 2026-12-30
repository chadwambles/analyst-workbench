import { toolPath, tools } from '../src/tools/registry.js';
import { GROUPS, NAMES } from './names.js';
import { showTools as showList, toolList as list } from './frame.js';
import { expect, test } from './test.js';

// The groups in the list of tools, which is behind "All tools" on the page of a tool.

const heading = (page, name) =>
  list(page).getByRole('button', { name, exact: true });
const link = (page, name) =>
  list(page).getByRole('link', { name, exact: true });
// Without room for the sidebar beside the page.
const isNarrow = (page) => page.viewportSize().width < 1100;
const pathOf = (name) => toolPath(tools.find((tool) => tool.name === name));

const isOpen = (page, name, open) =>
  expect(heading(page, name)).toHaveAttribute('aria-expanded', String(open));

// The whole tool, and not under the edge of the list.
async function expectInView(page, name) {
  await expect(link(page, name)).toHaveAttribute('aria-current', 'page');
  await expect(link(page, name)).toBeInViewport({ ratio: 1 });
}

for (const group of GROUPS.filter(({ tools: open }) => open.length > 0)) {
  test(`${group.name}: the open tool is in view and its group expanded`, async ({
    page,
  }) => {
    const { width, height } = page.viewportSize();
    if (width >= 1100) await page.setViewportSize({ width: 1280, height: 768 });
    else if (width >= 700) await page.setViewportSize({ width: 768, height });
    for (const name of group.tools) {
      await page.goto(pathOf(name));
      await showList(page);
      await expectInView(page, name);
      await expect(list(page).getByRole('link')).toHaveText(group.tools);
      // Its heading can't be folded away.
      await expect(list(page).getByRole('button')).toHaveText(
        GROUPS.filter((other) => other !== group).map((other) => other.name),
      );
      await expect(
        list(page).getByRole('list', { name: group.name, exact: true }),
      ).toBeVisible();
    }
  });
}

test('the guide and the samples of a tool count as the tool', async ({
  page,
}) => {
  for (const part of ['guide', 'sample']) {
    await page.goto(`/tools/join-checker/${part}`);
    await showList(page);
    await expectInView(page, 'Join checker');
  }
});

test('without an open tool every group starts closed', async ({ page }) => {
  for (const path of ['/no-such-page', '/guides', '/templates', '/about']) {
    await page.goto(path);
    await showList(page);
    for (const { name } of GROUPS) await isOpen(page, name, false);
    await expect(list(page).getByRole('link')).toHaveCount(0);
  }
});

test('a group opens and closes by mouse, Enter and Space', async ({ page }) => {
  await page.goto('/tools/risk-log');
  await showList(page);
  const data = heading(page, 'SQL');
  const presses = [
    () => data.click(),
    () => data.press('Enter'),
    () => data.press('Space'),
  ];
  for (const press of presses) {
    await press();
    await isOpen(page, 'SQL', true);
    await expect(link(page, 'Join checker')).toBeVisible();
    await press();
    await isOpen(page, 'SQL', false);
    await expect(link(page, 'Join checker')).toBeHidden();
  }
  await expect(data).toBeFocused();
});

test.describe('on a touch screen', () => {
  test.use({ hasTouch: true });

  test('a group opens and closes by touch', async ({ page }) => {
    await page.goto('/guides');
    await showList(page);
    await heading(page, 'Measuring').tap();
    await isOpen(page, 'Measuring', true);
    await heading(page, 'Measuring').tap();
    await isOpen(page, 'Measuring', false);
    await heading(page, 'Measuring').tap();
    await link(page, 'Metric tree').tap();
    await expect(page).toHaveURL('/tools/metric-tree');
  });
});

// The heading and every tool under it.
async function expectGroupInView(page, { name, tools: own }, open) {
  await expect(heading(page, name)).toBeInViewport({ ratio: 1 });
  if (!open) return;
  for (const tool of own) {
    await expect(link(page, tool)).toBeInViewport({ ratio: 1 });
  }
}

// Room for every heading and the longest group, and for little more.
const LOW_ROWS =
  GROUPS.length + Math.max(...GROUPS.map((group) => group.tools.length));

test('the group I open or close stays in view, however many are open', async ({
  page,
}) => {
  const { width } = page.viewportSize();
  const height = heightFor(page, LOW_ROWS);
  await page.setViewportSize({ width, height });
  for (const [tool, others] of [
    ['User story writer', GROUPS.slice(1)],
    ['Release notes', GROUPS.slice(0, -1).reverse()],
  ]) {
    await page.goto(pathOf(tool));
    await showList(page);
    for (const open of [true, false]) {
      for (const group of others) {
        await heading(page, group.name).click();
        await isOpen(page, group.name, open);
        await expectGroupInView(page, group, open);
      }
    }
    // With every other group closed again, both fit.
    await expectInView(page, tool);
  }
});

// A window with room for so many tools and headings, and for little more.
const heightFor = (page, rows) =>
  page.viewportSize().width < 700 ? 170 + 44 * rows : 240 + 34 * rows;

// For the tests that press Planning, the third heading, with the first group open:
// three headings and its tools.
async function makeLow(page) {
  const { width } = page.viewportSize();
  const height = heightFor(page, GROUPS[0].tools.length + 3);
  await page.setViewportSize({ width, height });
}

test('a heading stays under the pointer when its group is in view already', async ({
  page,
}) => {
  // Too low for the first group and the last tool together.
  const { width } = page.viewportSize();
  const height = heightFor(page, GROUPS[0].tools.length + 1);
  await page.setViewportSize({ width, height });
  await page.goto('/tools/release-notes');
  await showList(page);
  await page.evaluate(() => {
    window.scrollTo(0, 0);
    document.querySelector('[data-scrolls]').scrollTop = 0;
  });
  const first = heading(page, GROUPS[0].name);
  const { x, y, height: tall } = await first.boundingBox();
  await page.mouse.click(x + 30, y + tall / 2);
  await expectGroupInView(page, GROUPS[0], true);
  expect((await first.boundingBox()).y).toBeCloseTo(y, 0);
  await page.mouse.click(x + 30, y + tall / 2);
  await isOpen(page, GROUPS[0].name, false);
  await expect(page).toHaveURL('/tools/release-notes');
});

// Presses where the heading is now, and gives that place.
async function pressHeading(page, name) {
  const { x, y, height } = await heading(page, name).boundingBox();
  const place = [x + 40, y + height / 2];
  await page.mouse.click(...place);
  return { place, y };
}

test('a quick second press closes the group, also when the list moved', async ({
  page,
}) => {
  await makeLow(page);
  await page.goto('/tools/user-story-writer');
  await showList(page);
  const { place, y } = await pressHeading(page, 'Planning');
  const moved = await heading(page, 'Planning').boundingBox();
  await page.mouse.click(...place);
  // A tool was under the pointer.
  expect(y - moved.y).toBeGreaterThan(36);
  await isOpen(page, 'Planning', false);
  await expect(heading(page, 'Planning')).toBeFocused();
  await expect(page).toHaveURL('/tools/user-story-writer');
});

test('a quick press after scrolling opens the tool', async ({ page }) => {
  test.skip(isNarrow(page), 'A phone has no wheel');
  await makeLow(page);
  await page.goto('/tools/user-story-writer');
  await showList(page);
  const { place } = await pressHeading(page, 'Planning');
  await page.mouse.wheel(0, 1);
  await page.mouse.click(...place);
  await expect(page).not.toHaveURL('/tools/user-story-writer');
});

test('a quick press on a tool elsewhere opens it', async ({ page }) => {
  await page.goto('/tools/user-story-writer');
  await showList(page);
  await pressHeading(page, 'Rules and processes');
  await link(page, 'Decision table').click({ position: { x: 120, y: 10 } });
  await expect(page).toHaveURL('/tools/decision-table');
});

test('a tool under the pointer opens when I press it later', async ({
  page,
}) => {
  test.skip(
    isNarrow(page),
    'The same code, and the page scrolls with the list',
  );
  await makeLow(page);
  await page.goto('/tools/user-story-writer');
  await showList(page);
  const { x, y, height } = await heading(page, 'Planning').boundingBox();
  await page.mouse.click(x + 40, y + height / 2);
  await isOpen(page, 'Planning', true);
  // The list has moved, and another tool is where the heading was.
  await page.waitForTimeout(1100);
  await page.mouse.click(x + 40, y + height / 2);
  await expect(page).not.toHaveURL('/tools/user-story-writer');
});

test('the open tool comes back into view when the window changes size', async ({
  page,
}) => {
  test.skip(isNarrow(page), 'The page is as tall as its list');
  await page.goto('/tools/release-notes');
  await showList(page);
  await expectInView(page, 'Release notes');
  await page.setViewportSize({ width: 1280, height: 480 });
  await expectInView(page, 'Release notes');
});

test('on a very low screen the heading I press stays in view', async ({
  page,
}) => {
  await page.setViewportSize({ ...page.viewportSize(), height: 320 });
  await page.goto('/tools/release-notes');
  await showList(page);
  await heading(page, GROUPS[0].name).click();
  await isOpen(page, GROUPS[0].name, true);
  await expect(heading(page, GROUPS[0].name)).toBeInViewport({ ratio: 1 });
});

test('the open tool stays in view too when both fit', async ({ page }) => {
  const [measuring, people] = ['Measuring', 'People and updates'].map((name) =>
    GROUPS.find((group) => group.name === name),
  );
  if (!isNarrow(page)) {
    // Two headings, one group, and the other up to the open tool.
    const rows =
      3 + measuring.tools.length + people.tools.indexOf('Release notes');
    const height = heightFor(page, rows);
    await page.setViewportSize({ width: 1280, height });
  }
  await page.goto('/tools/release-notes');
  await showList(page);
  await heading(page, measuring.name).click();
  await expectGroupInView(page, measuring, true);
  await expectInView(page, 'Release notes');
});

test('the open tool stays in view while a long page scrolls', async ({
  page,
}) => {
  test.skip(isNarrow(page), 'The list scrolls with the page');
  await page.setViewportSize({ width: 1280, height: 768 });
  await page.goto('/tools/join-checker/sample');
  await showList(page);
  await expectInView(page, 'Join checker');
  await page.evaluate(() => window.scrollTo(0, 700));
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(700);
  await expectInView(page, 'Join checker');
});

test('groups stay as I left them until the page loads again', async ({
  page,
}) => {
  await page.goto('/tools/risk-log');
  await showList(page);
  await heading(page, 'SQL').click();
  await heading(page, 'Measuring').click();
  await link(page, 'Join checker').click();
  await expect(page).toHaveURL('/tools/join-checker');
  await expect(list(page)).toBeHidden();
  await showList(page);
  await expectInView(page, 'Join checker');
  await isOpen(page, 'Measuring', true);
  await isOpen(page, 'Planning', false);
  expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain(
    'easuring',
  );
  await page.reload();
  await showList(page);
  await isOpen(page, 'Measuring', false);
  await expectInView(page, 'Join checker');
});

test('a tool in a closed group is found by "Find a tool"', async ({ page }) => {
  await page.goto('/guides');
  await showList(page);
  await page.getByRole('textbox', { name: 'Find a tool' }).fill('metric tree');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL('/tools/metric-tree');
  await expect(
    page.getByRole('heading', { level: 1, name: 'Metric tree' }),
  ).toBeAttached();
  await expect(list(page)).toBeHidden();
  await showList(page);
  await expectInView(page, 'Metric tree');
});

test('the headings are tall enough, without numbers', async ({ page }) => {
  await page.goto('/guides');
  await showList(page);
  const minimum = page.viewportSize().width < 700 ? 44 : 36;
  for (const { name } of GROUPS) {
    const { height } = await heading(page, name).boundingBox();
    expect(Number(height.toFixed(2))).toBeGreaterThanOrEqual(minimum);
    expect(name).not.toMatch(/\d/);
  }
  expect(new Set(GROUPS.flatMap((group) => group.tools))).toEqual(
    new Set(NAMES),
  );
});

test('Enter on a tool opens it, also right after a press on its heading', async ({
  page,
}) => {
  await page.goto('/tools/risk-log/sample');
  await showList(page);
  // The mouse doesn't scroll to it on a phone.
  await heading(page, 'SQL').scrollIntoViewIfNeeded();
  const { place } = await pressHeading(page, 'SQL');
  await isOpen(page, 'SQL', true);
  // Safari says that Enter was pressed in the middle of the tool, and that can be where
  // the pointer is. The other browsers don't, so the test says it for them.
  await link(page, 'Query checker').dispatchEvent('click', {
    detail: 0,
    clientX: place[0],
    clientY: place[1],
  });
  await expect(page).toHaveURL('/tools/query-checker');
});
