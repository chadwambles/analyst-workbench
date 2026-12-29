import { expect, test } from './test.js';

const ACCENT = 'rgb(28, 107, 72)';
const WHITE = 'rgb(255, 255, 255)';
const GROUND = 'rgb(245, 245, 242)';
const INK = 'rgb(34, 35, 31)';
const NONE = 'rgba(0, 0, 0, 0)';

test.beforeEach(async ({ page }) => {
  await page.goto('/components');
  await expect(
    page.getByRole('heading', { level: 1, name: 'Components' }),
  ).toBeVisible();
});

const button = (page, name) => page.getByRole('button', { name });

test('buttons are tall enough for the screen', async ({ page }) => {
  const minimum = page.viewportSize().width < 700 ? 44 : 32;
  const buttons = await page.getByRole('button').all();
  expect(buttons).toHaveLength(18);
  for (const item of buttons) {
    const { height } = await item.boundingBox();
    // Firefox can measure 44 pixels as 43.99994.
    expect(Number(height.toFixed(2))).toBeGreaterThanOrEqual(minimum);
  }
});

test('button variants use the right colors, also on hover', async ({
  page,
}) => {
  const variants = [
    ['Primary button', ACCENT, WHITE, 'rgb(18, 74, 49)'],
    ['Quiet button', NONE, INK, GROUND],
  ];
  for (const [name, background, text, hover] of variants) {
    const item = button(page, name);
    await expect(item).toHaveCSS('background-color', background);
    await expect(item).toHaveCSS('color', text);
    await item.hover();
    await expect(item).toHaveCSS('background-color', hover);
  }
});

test('a state always has words next to its sign, in the quiet style', async ({
  page,
}) => {
  const items = page.getByRole('list', { name: 'Item list' });
  for (const words of ['Not ready', 'Ready']) {
    const state = items.getByText(words, { exact: true }).first();
    await expect(state).toBeVisible();
    await expect(state).toHaveCSS('color', 'rgb(98, 99, 91)');
    await expect(state).toHaveCSS('font-size', '13px');
  }
});

test('the line at the bottom is on the page, with a line above it', async ({
  page,
}) => {
  const bar = page.locator('[data-next]');
  await expect(bar).toContainText('The one thing still missing.');
  await expect(bar).toHaveCSS('background-color', WHITE);
  await expect(bar).toHaveCSS('border-top-color', 'rgb(228, 228, 223)');
});

test('a menu opens at its first choice and closes with Escape', async ({
  page,
}) => {
  const opener = button(page, 'Menu with words');
  await opener.focus();
  await page.keyboard.press('Enter');
  await expect(opener).toHaveAttribute('aria-expanded', 'true');
  await expect(button(page, 'First choice')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(opener).toBeFocused();
  await expect(button(page, 'First choice')).toHaveCount(0);
});

test('every button is reachable by keyboard with the right focus ring', async ({
  page,
}) => {
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link')).toBeFocused();
  for (const [name, ring] of [
    ['Primary button', ACCENT],
    ['Quiet button', ACCENT],
  ]) {
    await page.keyboard.press('Tab');
    const item = button(page, name);
    await expect(item).toBeFocused();
    await expect(item).toHaveCSS('outline-color', ring);
    await expect(item).toHaveCSS('outline-style', 'solid');
    await expect(item).toHaveCSS('outline-width', '2px');
    await expect(item).toHaveCSS('outline-offset', '2px');
  }
});

test('components page does not scroll sideways', async ({ page }) => {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
});

test('components page makes no requests to outside hosts', async ({
  page,
  baseURL,
}) => {
  const hosts = new Set();
  page.on('request', (request) => {
    const { protocol, host } = new URL(request.url());
    if (protocol.startsWith('http')) hosts.add(host);
  });
  await page.reload({ waitUntil: 'networkidle' });
  expect([...hosts]).toEqual([new URL(baseURL).host]);
});

test('the import panel works for a tool that is not about stories', async ({
  page,
}) => {
  await page.goto('/components');
  await page.getByRole('button', { name: 'Import plants' }).click();
  await page
    .getByRole('textbox', { name: 'Or paste text' })
    .fill('plant,pots\nFern,2\n,3\nIvy,1');
  await page.getByRole('button', { name: 'Preview the text' }).click();
  const panel = page.getByRole('region', { name: 'Import plants' });
  await expect(panel).toContainText('2 plants can be added. 1 plant cannot.');
  await expect(panel).not.toContainText(/stor(y|ies)/i);
  await page.getByRole('button', { name: 'Add 2 plants' }).click();
  await expect(page.getByText('Plants: Fern, Ivy')).toBeVisible();
});

test('the agent instructions work for a tool that is not about stories', async ({
  page,
}) => {
  await page.getByText('Like this tool?').click();
  const row = page.locator('details');
  await expect(row).toContainText('Teach your own AI agent to water plants');
  await expect(row).toContainText('whenever you ask for a watering plan.');
  await expect(row).not.toContainText(/stor(y|ies)/i);
  const [file] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Download skill' }).click(),
  ]);
  expect(file.suggestedFilename()).toBe('water-plants.zip');
});
