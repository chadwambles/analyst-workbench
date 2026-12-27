import { readFileSync } from 'node:fs';
import { expect, test } from './test.js';

// Reads the token tables, so this fails if tokens.css and DESIGN.md disagree.
function tokensFromDesignRules() {
  const tokens = {};
  for (const line of readFileSync('DESIGN.md', 'utf8').split('\n')) {
    if (!line.startsWith('| `--')) continue;
    const [, names, values] = line.split('|').map((cell) => cell.trim());
    if (names.includes(' to ')) {
      // The one range row: `--space-1` to `--space-6`, "4, 8, 12, 16, 24, 32px"
      values
        .split('px')[0]
        .split(', ')
        .forEach((size, i) => (tokens[`--space-${i + 1}`] = `${size}px`));
      continue;
    }
    const valueList = values.replaceAll('`', '').split(' / ');
    names
      .replaceAll('`', '')
      .split(' / ')
      .forEach((name, i) => (tokens[name] = valueList[i]));
  }
  return tokens;
}

// What differs on a smaller screen, from the table under the sizes.
function smallerTokens(width) {
  const tokens = {};
  for (const line of readFileSync('DESIGN.md', 'utf8').split('\n')) {
    const row = /^\| Under (\d+)px \| (`--[^|]+) \| ([^|]+) \|$/.exec(line);
    if (!row || width >= Number(row[1])) continue;
    const values = row[3].split(',')[0].split(' / ');
    row[2]
      .replaceAll('`', '')
      .split(' / ')
      .forEach((name, i) => (tokens[name] = values[i]));
  }
  return tokens;
}

// The build shortens colors such as #ffffff.
const longColor = (value) => value.replace(/^#(.)(.)(.)$/, '#$1$1$2$2$3$3');

test.beforeEach(async ({ page }) => {
  await page.goto('/design');
  await expect(
    page.getByRole('heading', { level: 1, name: 'Design tokens' }),
  ).toBeVisible();
});

test('every token matches DESIGN.md and is shown', async ({ page }) => {
  const expected = {
    ...tokensFromDesignRules(),
    ...smallerTokens(page.viewportSize().width),
  };
  // 11 colors, 2 fonts, 8 for text, 2 radii, 6 spaces, 5 sizes
  expect(Object.keys(expected)).toHaveLength(34);

  const actual = await page.evaluate((names) => {
    const root = getComputedStyle(document.documentElement);
    return Object.fromEntries(
      names.map((name) => [
        name,
        root.getPropertyValue(name).trim().replaceAll("'", '"'),
      ]),
    );
  }, Object.keys(expected));
  for (const name of Object.keys(actual)) {
    actual[name] = longColor(actual[name]);
  }
  expect(actual).toEqual(expected);

  for (const name of Object.keys(expected)) {
    if (name.startsWith('--font')) continue;
    await expect(page.getByText(name, { exact: true })).toBeVisible();
  }
});

test('the font loads in every weight used', async ({ page }) => {
  const loaded = await page.evaluate(async () => {
    await document.fonts.ready;
    const faces = [...document.fonts].filter((f) => f.status === 'loaded');
    return [
      ...new Set(
        faces.map((f) => `${f.family.replace(/["']/g, '')} ${f.weight}`),
      ),
    ].sort();
  });
  expect(loaded).toEqual(['Figtree 400', 'Figtree 600']);
});

test('keyboard focus shows the accent ring', async ({ page }) => {
  await page.keyboard.press('Tab');
  const link = page.getByRole('link', { name: 'Go to the home page' });
  await expect(link).toBeFocused();
  await expect(link).toHaveCSS('outline-color', 'rgb(28, 107, 72)');
  await expect(link).toHaveCSS('outline-style', 'solid');
  await expect(link).toHaveCSS('outline-width', '2px');
  await expect(link).toHaveCSS('outline-offset', '2px');
});

test('design page does not scroll sideways', async ({ page }) => {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
});

test('design page makes no requests to outside hosts', async ({
  page,
  baseURL,
}) => {
  const ownHost = new URL(baseURL).host;
  const hosts = new Set();
  page.on('request', (request) => {
    const { protocol, host } = new URL(request.url());
    if (protocol.startsWith('http')) hosts.add(host);
  });
  await page.reload({ waitUntil: 'networkidle' });
  expect([...hosts]).toEqual([ownHost]);
});
