import { expect, test } from '@playwright/test';
import { tools } from '../src/tools/registry.js';

const HEADING =
  'Working tools for business analysts, data analysts and product owners';
const toolGrid = (page) => page.getByRole('list', { name: 'The nine tools' });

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
      'All nine tools are ready to use: the user story writer, the test case generator, the traceability matrix, data profile queries, the prioritization scorer, the stakeholder map, the process map, KPI cards and the readout builder.',
    ),
  ).toBeVisible();
});

test('home page shows all nine tools', async ({ page }) => {
  await page.goto('/');
  await expect(toolGrid(page).getByRole('listitem')).toHaveText(
    tools.map(({ name, description }) => name + description),
  );
});

test('the ready tools open from the home page, by keyboard too', async ({
  page,
}) => {
  await page.goto('/');
  const links = page.getByRole('main').getByRole('link');
  await expect(links).toHaveText([
    'User story writer',
    'Test case generator',
    'Traceability matrix',
    'Data profile queries',
    'Prioritization scorer',
    'Stakeholder map',
    'Process map',
    'KPI cards',
    'Readout builder',
  ]);
  await links.first().focus();
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  await expect(links.last()).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL('/tools/readout-builder');
});

test('tapping the story writer description opens it', async ({ page }) => {
  await page.goto('/');
  const box = await toolGrid(page)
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
