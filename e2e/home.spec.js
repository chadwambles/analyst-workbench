import { expect, test } from './test.js';
import { GROUPS, NAMES, SOON } from './names.js';
import { toolPath, tools } from '../src/tools/registry.js';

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
      `${NAMES.length} tools are ready to use, and ${SOON.length} is coming soon.`,
    ),
  ).toBeVisible();
});

test('home page shows every tool under its heading', async ({ page }) => {
  await page.goto('/');
  const main = page.getByRole('main');
  await expect(main.getByRole('heading', { level: 2 })).toHaveText(
    `The ${NAMES.length + SOON.length} tools`,
  );
  await expect(main.getByRole('heading', { level: 3 })).toHaveText(
    GROUPS.map(({ name }) => name),
  );
  const words = (name) =>
    name +
    tools.find((tool) => tool.name === name).description +
    (NAMES.includes(name) ? '' : 'Coming soon');
  for (const group of GROUPS) {
    await expect(grid(page, group.name).getByRole('listitem')).toHaveText(
      group.shown.map(words),
    );
  }
  await expect(main.getByRole('listitem')).toHaveCount(
    NAMES.length + SOON.length,
  );
  await expect(main.getByRole('button')).toHaveCount(0);
});

test('the ready tools open from the home page, by keyboard too', async ({
  page,
}) => {
  await page.goto('/');
  const links = page.getByRole('main').getByRole('link');
  await expect(links).toHaveText(NAMES);
  await links.first().focus();
  for (let left = NAMES.length - 1; left > 0; left -= 1)
    await page.keyboard.press('Tab');
  await expect(links.last()).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(
    toolPath(tools.find(({ name }) => name === NAMES.at(-1))),
  );
});

test('tapping the story writer description opens it', async ({ page }) => {
  await page.goto('/');
  const box = await grid(page, GROUPS[0].name)
    .getByText(tools[0].description)
    .boundingBox();
  await page.mouse.click(box.x + 10, box.y + box.height - 5);
  await expect(page).toHaveURL('/tools/user-story-writer');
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
