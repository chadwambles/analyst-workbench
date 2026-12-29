import { expect, test } from './test.js';
import { pageLink, showPageLinks } from './frame.js';
import { pageMeta } from '../src/app/meta.js';

// In the sidebar, and at the very end of the home page.
const aboutLink = (page) =>
  page.getByRole('link', { name: 'Made by Chad Wambles', exact: true });

const withLink = [
  ...pageMeta
    .map(({ path }) => path)
    .filter((path) => !path.endsWith('/guide') && !path.endsWith('/sample')),
  '/tools/kpi-cards/guide',
  '/tools/kpi-cards/sample',
  '/no-such-page',
];
// In parts, so that each one is quick.
const PARTS = 5;
for (let part = 0; part < PARTS; part += 1) {
  test(`every page has the link to the About page, inside the screen, part ${part + 1} of ${PARTS}`, async ({
    page,
  }) => {
    const paths = withLink.filter((_, index) => index % PARTS === part);
    expect(paths.length).toBeGreaterThan(5);
    for (const path of paths) {
      await page.goto(path);
      await showPageLinks(page);
      await expect(aboutLink(page)).toBeVisible();
      const { x, width, height } = await aboutLink(page).boundingBox();
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x + width).toBeLessThanOrEqual(page.viewportSize().width);
      // Firefox can measure 44 pixels as 43.99994.
      expect(Number(height.toFixed(2))).toBeGreaterThanOrEqual(
        page.viewportSize().width < 700 ? 44 : 32,
      );
    }
  });
}

test('the link is the last stop of the sidebar by keyboard, and opens the About page', async ({
  page,
}) => {
  await page.goto('/guides');
  await showPageLinks(page);
  await pageLink(page, 'Templates').focus();
  await page.keyboard.press('Tab');
  await expect(aboutLink(page)).toBeFocused();
  await expect(aboutLink(page)).toHaveCSS('outline-style', 'solid');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL('/about');
  await expect(page).toHaveTitle('About | Analyst Workbench');
  await expect(
    page.getByRole('heading', { level: 1, name: 'About' }),
  ).toBeVisible();
  await showPageLinks(page);
  await expect(aboutLink(page)).toHaveAttribute('aria-current', 'page');
});

test('the About page says who made the site, and where to find more', async ({
  page,
  baseURL,
}) => {
  const outside = [];
  page.on('request', (request) => {
    if (!request.url().startsWith(baseURL)) outside.push(request.url());
  });
  await page.goto('/about', { waitUntil: 'networkidle' });
  const main = page.getByRole('main');
  await expect(main).toContainText("I'm Chad Wambles, and I made it.");
  const links = main.getByRole('link');
  expect(
    await links.evaluateAll((all) =>
      all.map((link) => [link.textContent, link.getAttribute('href')]),
    ),
  ).toEqual([
    ['chadtheanalyst.com', 'https://www.chadtheanalyst.com'],
    ['The code on GitHub', 'https://github.com/chadwambles/analyst-workbench'],
    ['JobFit', 'https://jobfit-web-bice.vercel.app'],
    ['Isla Velaluz', 'https://www.islavelaluz.com'],
    [
      "Tell me what's missing",
      'https://github.com/chadwambles/analyst-workbench/issues/new?template=missing.yml',
    ],
  ]);
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
  // The links are only followed when someone chooses one.
  expect(outside).toEqual([]);

  // The security header lets a chosen link through.
  await page.route('https://www.islavelaluz.com/**', (route) =>
    route.fulfill({ contentType: 'text/html', body: '<h1>Arrived</h1>' }),
  );
  await main.getByRole('link', { name: 'Isla Velaluz' }).click();
  await expect(page.getByRole('heading', { name: 'Arrived' })).toBeVisible();
});

test('the About page opens at its top, also from the end of a long page', async ({
  page,
}) => {
  await page.setViewportSize({ width: page.viewportSize().width, height: 500 });
  await page.goto('/tools/user-story-writer/guide');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  const scrolled = () => page.evaluate(() => window.scrollY);
  expect(await scrolled()).toBeGreaterThan(300);
  await showPageLinks(page);
  await aboutLink(page).click();
  const heading = page.getByRole('heading', { level: 1, name: 'About' });
  await expect(heading).toBeFocused();
  await expect(heading).toBeInViewport({ ratio: 1 });
  expect(await scrolled()).toBe(0);
});
