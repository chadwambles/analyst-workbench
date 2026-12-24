import { expect, test } from '@playwright/test';
import { NOT_FOUND_TITLE, pageMeta } from '../src/app/meta.js';

// What a site that previews links reads: the file as it is sent.
async function readPage(request, path) {
  // The local server only finds a page's own file with a slash at the end.
  const address = path.replace(/\/?$/, '/');
  const html = await (await request.get(address)).text();
  const find = (pattern) => html.match(pattern)?.[1].replaceAll('&quot;', '"');
  return {
    title: find(/<title>(.*?)<\/title>/),
    description: find(/<meta name="description" content="(.*?)"/),
    shareTitle: find(/<meta property="og:title" content="(.*?)"/),
    image: find(/<meta property="og:image" content="(.*?)"/),
  };
}

test('every page is sent with its own title, description and image', async ({
  request,
}) => {
  for (const { path, title, description } of pageMeta) {
    expect(await readPage(request, path)).toEqual({
      title,
      description,
      shareTitle: title,
      image: 'https://www.analystworkbench.app/share.png',
    });
  }
});

test('the share image and the icons load from our own address', async ({
  page,
}) => {
  await page.goto('/');
  const sizeOf = (src) =>
    page.evaluate(async (address) => {
      const image = new Image();
      image.src = address;
      await image.decode();
      return [image.naturalWidth, image.naturalHeight];
    }, src);
  expect(await sizeOf('/share.png')).toEqual([1200, 630]);
  const icons = await page
    .locator('link[rel="icon"], link[rel="apple-touch-icon"]')
    .evaluateAll((links) => links.map((link) => link.getAttribute('href')));
  expect(icons).toEqual(['/icon.png', '/icon.svg', '/apple-touch-icon.png']);
  for (const icon of icons) {
    const [width, height] = await sizeOf(icon);
    expect(width).toBeGreaterThan(0);
    expect(width).toBe(height);
  }
});

test('the title changes from page to page and back', async ({ page }) => {
  const [home, tool, guide] = pageMeta;
  await page.goto(home.path);
  await expect(page).toHaveTitle(home.title);
  const main = page.getByRole('main');
  await main.getByRole('link', { name: 'User story writer' }).click();
  await expect(page).toHaveTitle(tool.title);
  await page.goto(guide.path);
  await expect(page).toHaveTitle(guide.title);
  await main.getByRole('link', { name: 'Back to the' }).first().click();
  await expect(page).toHaveTitle(tool.title);
  await page.goBack();
  await expect(page).toHaveTitle(guide.title);

  await page.goto('/tools/readout-builder');
  await expect(page).toHaveTitle(NOT_FOUND_TITLE);
  await page.getByRole('link', { name: 'Go to the home page' }).click();
  await expect(page).toHaveTitle(home.title);
});
