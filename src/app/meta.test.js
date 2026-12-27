import { expect, test } from 'vitest';
import { readFileSync } from 'node:fs';
import { fillNotFound, fillPage, sitemap } from '../../scripts/page-files.js';
import { readGuide } from '../lib/guide.js';
import { toolPath, tools } from '../tools/registry.js';
import { resources } from '../tools/resources.js';
import { ADDRESS, findMeta, pageMeta } from './meta.js';
import { pages } from './pages.js';

test('every public page has a title and description of its own', () => {
  const toolPages = tools
    .filter((tool) => tool.available)
    .map(toolPath)
    .flatMap((path) => [path, `${path}/guide`, `${path}/sample`]);
  expect(pageMeta.map(({ path }) => path)).toEqual([
    '/',
    ...toolPages,
    '/your-work',
    ...pages.map(({ path }) => path),
    '/about',
  ]);
  for (const field of ['title', 'description']) {
    const texts = pageMeta.map((page) => page[field]);
    expect(new Set(texts).size).toBe(pageMeta.length);
  }
  for (const { description } of pageMeta) {
    expect(description.length).toBeLessThanOrEqual(160);
  }
});

test.each(resources)("$toolId's guide has the same title", (resource) => {
  const { title } = findMeta(`${toolPath({ id: resource.toolId })}/guide`);
  expect(title).toContain(readGuide(resource.guide)[0].text);
});

// Without an entry a page still shows, but Vercel sends it with status 404.
test('every address in App.jsx is a page in the list', () => {
  const routes = readFileSync('src/app/App.jsx', 'utf8')
    .split('\n')
    .filter((line) => !/(Layout|Design|Components)Page/.test(line))
    .flatMap((line) => line.match(/(?<=path=")\/[^"]*/g) ?? []);
  expect(routes.length).toBeGreaterThan(3);
  // App.jsx makes these three for each tool that is available.
  for (const { id } of tools.filter(({ available }) => available)) {
    routes.push(`/tools/${id}`, `/tools/${id}/guide`, `/tools/${id}/sample`);
  }
  expect(routes.filter((path) => !findMeta(path))).toEqual([]);
});

test('finds a page with or without a slash at the end', () => {
  expect(findMeta('/')).toBe(pageMeta[0]);
  expect(findMeta('/guides/').path).toBe('/guides');
  expect(findMeta('/tools/no-such-tool')).toBeUndefined();
});

test('the sitemap lists every public page, and robots.txt points to it', () => {
  const listed = [...sitemap().matchAll(/<loc>(.*?)<\/loc>/g)];
  expect(listed.map(([, address]) => address)).toEqual(
    pageMeta.map(({ path }) => ADDRESS + path),
  );
  const robots = readFileSync('public/robots.txt', 'utf8');
  expect(robots).toContain(`Sitemap: ${ADDRESS}/sitemap.xml`);
  expect(robots).not.toContain('Disallow');
});

test('the page for an unknown address stays out of search engines', () => {
  const html = fillNotFound('<head><!-- page details --></head>');
  expect(html).toContain('<title>Page not found | Analyst Workbench</title>');
  expect(html).toContain('name="robots" content="noindex"');
  expect(html).not.toContain('canonical');
});

test('fills in a page, and refuses a file without the mark', () => {
  const page = { path: '/a', title: 'A & "B" $&', description: '<b>' };
  const html = fillPage('<head><!-- page details --></head>', page);
  expect(html).toContain('<title>A &amp; &quot;B&quot; $&amp;</title>');
  expect(html).toContain('name="description" content="&lt;b>"');
  expect(html).toContain('href="https://www.analystworkbench.app/a"');
  expect(() => fillPage('<head></head>', page)).toThrow('exactly once');
});
