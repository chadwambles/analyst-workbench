import { chooseGroup, toolOnHome } from './frame.js';
import { expect, test } from './test.js';
import { GROUPS, NAMES, SOON } from './names.js';
import { tools } from '../src/tools/registry.js';

const HEADING =
  'Working tools for business analysts, data analysts and product owners';
const grid = (page, name) =>
  page.getByRole('main').getByRole('list', { name, exact: true });

test('home page says what the site is and that work stays private', async ({
  page,
}) => {
  await page.goto('/');
  const main = page.getByRole('main');
  await expect(main.getByRole('heading', { level: 1 })).toHaveText(HEADING);
  await expect(
    main.getByText('Your work stays on this device. There is no account'),
  ).toBeVisible();
  await expect(
    main.getByText('Open one, do the work, and copy or download the result.'),
  ).toBeVisible();
  await expect(
    main.getByText(
      `${NAMES.length} tools are ready to use, and ${SOON.length} ${SOON.length === 1 ? 'is' : 'are'} coming soon.`,
    ),
  ).toBeVisible();
});

const isPhone = (page) => page.viewportSize().width < 700;
const words = (name) =>
  name +
  tools.find((tool) => tool.name === name).description +
  (NAMES.includes(name) ? '' : '. Coming soon');

test('home page shows every tool under its group', async ({ page }) => {
  await page.goto('/');
  const main = page.getByRole('main');
  const groups = isPhone(page)
    ? main.getByRole('list', { name: 'Tools' }).getByRole('listitem')
    : main.getByRole('tab');
  await expect(groups).toHaveText(
    GROUPS.map(
      ({ name, shown }) =>
        `${name}${shown.length}${isPhone(page) ? ' tools' : ''}`,
    ),
  );
  let count = 0;
  for (const { name, shown } of GROUPS) {
    await chooseGroup(page, name);
    await expect(grid(page, name).getByRole('listitem')).toHaveText(
      shown.map(words),
    );
    count += shown.length;
    // On a phone it is a page of its own.
    if (isPhone(page)) {
      await main.getByRole('button', { name: 'All tools' }).click();
      await expect(main.getByRole('link', { name })).toBeFocused();
    }
  }
  expect(count).toBe(NAMES.length + SOON.length);
});

test('every tool can be opened from the home page by keyboard', async ({
  page,
}) => {
  await page.goto('/');
  const main = page.getByRole('main');
  const entry = (name) =>
    main.getByRole(isPhone(page) ? 'link' : 'tab', {
      name: new RegExp(`^${name}`),
    });
  await entry(GROUPS[0].name).focus();
  for (const [index, group] of GROUPS.entries()) {
    await expect(entry(group.name)).toBeFocused();
    if (isPhone(page)) await page.keyboard.press('Enter');
    await expect(grid(page, group.name)).toBeVisible();
    for (const name of group.tools) {
      await page.keyboard.press('Tab');
      await expect(
        grid(page, group.name).getByRole('link').nth(group.tools.indexOf(name)),
      ).toBeFocused();
    }
    if (index === GROUPS.length - 1) break;
    if (isPhone(page)) {
      await page.goBack();
      await expect(entry(group.name)).toBeFocused();
      await page.keyboard.press('Tab');
    } else {
      await entry(group.name).focus();
      await page.keyboard.press('ArrowDown');
    }
  }
  await page.keyboard.press('Enter');
  const { id } = tools.find(({ name }) => name === NAMES.at(-1));
  await expect(page).toHaveURL(`/tools/${id}`);
});

test('tapping the story writer description opens it', async ({ page }) => {
  await page.goto('/');
  const box = await (
    await toolOnHome(page, tools[0].name)
  )
    .getByText(tools[0].description)
    .boundingBox();
  await page.mouse.click(box.x + 10, box.y + box.height - 5);
  await expect(page).toHaveURL('/tools/user-story-writer');
});

test('a chosen group stays chosen after a refresh and after "Back"', async ({
  page,
}) => {
  await page.goto('/');
  await chooseGroup(page, 'Planning');
  await page.reload();
  await expect(grid(page, 'Planning')).toBeVisible();
  await expect(page.getByText(/^Your work stays on this device/)).toBeVisible();
  await (
    await grid(page, 'Planning').getByRole('link', { name: /^Risk log/ })
  ).click();
  await expect(page).toHaveURL('/tools/risk-log');
  await page.goBack();
  await expect(grid(page, 'Planning')).toBeVisible();
});

test('home page does not scroll sideways', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
});

test('home page makes no requests to outside hosts', async ({
  page,
  baseURL,
}) => {
  const ownHost = new URL(baseURL).host;
  const outside = [];
  page.on('request', (request) => {
    const { protocol, host } = new URL(request.url());
    if (protocol.startsWith('http') && host !== ownHost) {
      outside.push(request.url());
    }
  });
  await page.goto('/', { waitUntil: 'networkidle' });
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  expect(outside).toEqual([]);
});
