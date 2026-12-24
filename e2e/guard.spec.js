import { pageMeta } from '../src/app/meta.js';
import { tools } from '../src/tools/registry.js';
import { expect, test } from './test.js';

// Holds for every page of the site, so a new tool is covered without new code.
// tables.spec.js looks closer at the tables, and privacy.spec.js at what the
// browser refuses.

const paths = pageMeta.map(({ path }) => path);

test('every tool that is ready has its pages in the list', () => {
  const wanted = tools
    .filter(({ available }) => available)
    .flatMap(({ id }) =>
      ['', '/guide', '/sample'].map((end) => `/tools/${id}${end}`),
    );
  expect(paths).toEqual(expect.arrayContaining(wanted));
});

// What is wrong with the page as it is now, in words.
const problems = (page) =>
  page.evaluate(() => {
    const { scrollWidth, clientWidth } = document.documentElement;
    const found = [];
    if (scrollWidth > clientWidth) {
      found.push(`The page scrolls sideways by ${scrollWidth - clientWidth}px`);
    }
    if (window.innerWidth >= 1280) {
      for (const table of document.querySelectorAll('main table')) {
        const box = table.parentElement;
        if (box.scrollWidth > box.clientWidth) {
          found.push(`A table is wider than its box: ${table.ariaLabel ?? ''}`);
        }
      }
    }
    return found;
  });

for (const path of paths) {
  test(`${path} fits the screen and asks nothing of other sites`, async ({
    page,
    baseURL,
  }) => {
    const outside = [];
    page.on('request', (request) => {
      const url = new URL(request.url());
      if (/^https?:$/.test(url.protocol) && url.origin !== baseURL) {
        outside.push(url.href);
      }
    });
    await page.goto(path);
    await expect(
      page.getByRole('heading', { level: 1 }).first(),
    ).toBeAttached();
    await page.evaluate(() => document.fonts.ready);
    expect(await problems(page)).toEqual([]);

    if (path.endsWith('/sample')) {
      const items = page
        .getByRole('main')
        .getByRole('list', { includeHidden: true })
        .first()
        .getByRole('button', { includeHidden: true });
      const count = await items.count();
      expect(count).toBeGreaterThan(9);
      for (let at = 0; at < count; at += 1) {
        if (!(await items.nth(at).isVisible())) {
          await page.getByRole('button', { name: /^Back to your/ }).click();
        }
        await items.nth(at).click();
        await expect(
          page.getByRole('region', { name: 'Editor' }),
        ).toBeVisible();
        expect(await problems(page), `sample ${at + 1}`).toEqual([]);
      }
    }
    expect(outside).toEqual([]);
  });
}

for (const { id, name } of tools.filter(({ available }) => available)) {
  test(`${name} is laid out again in a moment, as after each key`, async ({
    page,
  }) => {
    await page.goto(`/tools/${id}/sample`);
    const items = page.getByRole('main').getByRole('list').first();
    await items.getByRole('button').first().click();
    await expect(page.getByRole('region', { name: 'Editor' })).toBeVisible();
    const times = await page.evaluate(() =>
      [1, 2, 3, 4, 5].map((width) => {
        document.body.style.paddingRight = `${width}px`;
        const start = performance.now();
        document.body.getBoundingClientRect();
        return performance.now() - start;
      }),
    );
    // The best of five, so that a busy computer doesn't fail it.
    expect(Math.min(...times)).toBeLessThan(150);
  });
}

for (const { id, name } of tools.filter(({ available }) => available)) {
  test(`${name}: a double click deletes one thing, and Undo brings it back`, async ({
    page,
  }) => {
    await page.goto(`/tools/${id}/sample`);
    // On a phone the list is out of sight while the editor shows.
    const items = page
      .getByRole('main')
      .getByRole('list', { includeHidden: true })
      .first();
    const all = items.getByRole('button', { includeHidden: true });
    await expect(all.first()).toBeVisible();
    const before = await all.allTextContents();
    await all.nth(1).click();
    const editor = page.getByRole('region', { name: 'Editor' });
    await editor
      .getByRole('button', { name: /^Delete [a-z ]+$/ })
      .last()
      .dblclick();
    await expect(all).toHaveCount(before.length - 1);
    await page.getByRole('button', { name: 'Undo', exact: true }).click();
    await expect(all).toHaveText(before);

    // The same for a row, where the next one moves up. Not every tool has rows.
    const rows = editor.getByRole('button', { name: /^Delete .+ 1$/ });
    if ((await rows.count()) === 0) return;
    const others = editor.getByRole('button', { name: /^Delete .+ \d+$/ });
    const count = await others.count();
    await rows.first().dblclick();
    await expect(others).toHaveCount(count - 1);
    await page.getByRole('button', { name: 'Undo', exact: true }).click();
    await expect(others).toHaveCount(count);
  });
}

test('the guard notices a page and a table that are too wide', async ({
  page,
}) => {
  await page.goto('/tools/stakeholder-map/sample');
  await expect(page.getByRole('main')).toBeVisible();
  await page.getByRole('main').evaluate((main) => {
    const wide = document.createElement('div');
    wide.style.cssText = 'width: 3000px; height: 1px';
    main.append(wide);
    const table = main.querySelector('table');
    if (table) table.style.minWidth = '4000px';
  });
  const found = (await problems(page)).join();
  expect(found).toContain('The page scrolls sideways');
  if (page.viewportSize().width >= 1280) {
    expect(found).toContain('A table is wider than its box');
  }
});
