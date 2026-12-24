import { expect, test } from 'vitest';
import { fillPage } from '../../scripts/page-files.js';
import { readGuide } from '../lib/guide.js';
import { toolPath, tools } from '../tools/registry.js';
import { resources } from '../tools/resources.js';
import { findMeta, pageMeta } from './meta.js';
import { pages } from './pages.js';

test('every public page has a title and description of its own', () => {
  const toolPages = tools
    .filter((tool) => tool.available)
    .map(toolPath)
    .flatMap((path) => [path, `${path}/guide`, `${path}/sample`]);
  expect(pageMeta.map(({ path }) => path)).toEqual([
    '/',
    ...toolPages,
    ...pages.map(({ path }) => path),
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

test('finds a page with or without a slash at the end', () => {
  expect(findMeta('/')).toBe(pageMeta[0]);
  expect(findMeta('/guides/').path).toBe('/guides');
  expect(findMeta('/tools/readout-builder')).toBeUndefined();
});

test('fills in a page, and refuses a file without the mark', () => {
  const page = { path: '/a', title: 'A & "B" $&', description: '<b>' };
  const html = fillPage('<head><!-- page details --></head>', page);
  expect(html).toContain('<title>A &amp; &quot;B&quot; $&amp;</title>');
  expect(html).toContain('name="description" content="&lt;b>"');
  expect(html).toContain('href="https://www.analystworkbench.app/a"');
  expect(() => fillPage('<head></head>', page)).toThrow('exactly once');
});
