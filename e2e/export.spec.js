import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';

// These tests load the file directly, to reach what no page can cause.
const copy = (page, text) =>
  page.evaluate(async (value) => {
    const { copyText } = await import('/src/lib/export.js');
    return copyText(value);
  }, text);

test.beforeEach(async ({ page }) => {
  await page.route('**/src/lib/export.js', (route) =>
    route.fulfill({
      path: 'src/lib/export.js',
      contentType: 'text/javascript',
    }),
  );
  await page.goto('/');
});

test('a download has the right name and content', async ({ page }) => {
  const waiting = page.waitForEvent('download');
  const result = await page.evaluate(async () => {
    const { downloadFile, toCsv } = await import('/src/lib/export.js');
    const csv = toCsv([{ key: 'a', label: 'a' }], [{ a: 'Café, "x"\ny' }]);
    return downloadFile('sample.csv', csv, 'text/csv;charset=utf-8');
  });
  const download = await waiting;
  expect(result).toEqual({ status: 'ok' });
  expect(download.suggestedFilename()).toBe('sample.csv');
  expect(await readFile(await download.path(), 'utf8')).toBe(
    '\uFEFFa\r\n"Café, ""x""\ny"\r\n',
  );
});

test('copied text reaches the clipboard', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  expect(await copy(page, '# Café\n\n- one')).toEqual({ status: 'ok' });
  const text = await page.evaluate(() => navigator.clipboard.readText());
  expect(text.replaceAll('\r\n', '\n')).toBe('# Café\n\n- one');
});

test('a blocked clipboard is reported', async ({ page }) => {
  await page.evaluate(() => {
    navigator.clipboard.writeText = () =>
      Promise.reject(new DOMException('Blocked', 'NotAllowedError'));
  });
  expect(await copy(page, 'x')).toEqual({ status: 'failed' });
});

test('a browser without a clipboard is reported', async ({ page }) => {
  await page.evaluate(() =>
    Object.defineProperty(navigator, 'clipboard', { value: undefined }),
  );
  expect(await copy(page, 'x')).toEqual({ status: 'failed' });
});
