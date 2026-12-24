import { expect, test } from './test.js';
import { ADDRESS, NOT_FOUND_TITLE, pageMeta } from '../src/app/meta.js';

const notFound = (page) =>
  page.getByRole('heading', { level: 1, name: 'Page not found' });

test('every page has an address that answers, with or without a slash', async ({
  request,
}) => {
  for (const { path } of pageMeta) {
    for (const address of [path, `${path.replace(/\/$/, '')}/`]) {
      const answer = await request.get(address);
      expect(answer.status(), address).toBe(200);
      expect(await answer.text()).toContain(
        `<link rel="canonical" href="${ADDRESS}${path}" />`,
      );
    }
  }
});

test('a deep link opens its page, also after a refresh', async ({ page }) => {
  for (const { path, title } of [pageMeta[2], pageMeta[3], pageMeta.at(-1)]) {
    expect((await page.goto(`${path}?from=a-link`)).status()).toBe(200);
    for (let time = 0; time < 2; time += 1) {
      await expect(page.getByRole('main')).toBeVisible();
      await expect(notFound(page)).toHaveCount(0);
      await expect(page).toHaveTitle(title);
      // 304 is Firefox asking whether the page it has is still right.
      if (time === 0) {
        expect([200, 304]).toContain((await page.reload()).status());
      }
    }
  }
});

test('an unknown address says so, with status 404', async ({
  page,
  request,
}) => {
  for (const path of [
    '/no-such-page',
    '/tools',
    '/tools/no-such-tool',
    '/tools/kpi-cards/no-such-page',
    '/guides/no-such-guide',
    '/assets/no-such-file.js',
  ]) {
    expect((await request.get(path)).status(), path).toBe(404);
  }
  expect((await page.goto('/tools/kpi-cards/no-such-page')).status()).toBe(404);
  await expect(notFound(page)).toBeVisible();
  await expect(page).toHaveTitle(NOT_FOUND_TITLE);
  await page.getByRole('link', { name: 'Go to the home page' }).click();
  await expect(page).toHaveURL('/');
  await expect(notFound(page)).toHaveCount(0);
});

test('robots.txt and the sitemap are files of their own', async ({
  request,
}) => {
  const robots = await request.get('/robots.txt');
  expect(robots.headers()['content-type']).toContain('text/plain');
  expect(await robots.text()).toContain(`Sitemap: ${ADDRESS}/sitemap.xml`);

  const sitemap = await request.get('/sitemap.xml');
  expect(sitemap.headers()['content-type']).toContain('xml');
  for (const { path } of pageMeta) {
    expect(await sitemap.text()).toContain(`<loc>${ADDRESS}${path}</loc>`);
  }
});
