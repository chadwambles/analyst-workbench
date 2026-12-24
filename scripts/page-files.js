import {
  ADDRESS,
  findMeta,
  NOT_FOUND_TITLE,
  pageMeta,
  SITE,
} from '../src/app/meta.js';

const MARK = '<!-- page details -->';
const IMAGE_TEXT =
  'Analyst Workbench. Working tools for analysts and product owners. A user story with a check that allows, one that refuses and an edge case.';

const escape = (text) =>
  text
    .replaceAll('&', '&amp;')
    .replaceAll('"', '&quot;')
    .replaceAll('<', '&lt;');

function fillIn(html, tags) {
  if (html.split(MARK).length !== 2) {
    throw new Error(`index.html needs "${MARK}" exactly once`);
  }
  return html.replace(MARK, () => tags.join('\n    '));
}

export function fillPage(html, { path, title, description }) {
  const meta = (kind, name, content) =>
    `<meta ${kind}="${name}" content="${escape(content)}" />`;
  const address = ADDRESS + path;
  return fillIn(html, [
    `<title>${escape(title)}</title>`,
    meta('name', 'description', description),
    `<link rel="canonical" href="${address}" />`,
    meta('property', 'og:type', 'website'),
    meta('property', 'og:site_name', SITE),
    meta('property', 'og:title', title),
    meta('property', 'og:description', description),
    meta('property', 'og:url', address),
    meta('property', 'og:image', `${ADDRESS}/share.png`),
    meta('property', 'og:image:width', '1200'),
    meta('property', 'og:image:height', '630'),
    meta('property', 'og:image:alt', IMAGE_TEXT),
    meta('name', 'twitter:card', 'summary_large_image'),
  ]);
}

// Vercel sends this file, with status 404, for an address that has no file.
export const fillNotFound = (html) =>
  fillIn(html, [
    `<title>${escape(NOT_FOUND_TITLE)}</title>`,
    '<meta name="robots" content="noindex" />',
  ]);

export const sitemap = () =>
  [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...pageMeta.map(({ path }) => `  <url><loc>${ADDRESS}${path}</loc></url>`),
    '</urlset>',
    '',
  ].join('\n');

// A Vite plugin. The build writes one index.html for each public page, and
// the local site fills in the page that was asked for. testPages: the addresses
// of the test pages, in a build that has them.
export function pageFiles({ testPages = [] } = {}) {
  return {
    name: 'page-files',
    transformIndexHtml(html, { server, originalUrl }) {
      if (!server) return html;
      const path = (originalUrl ?? '/').split(/[?#]/)[0];
      return fillPage(html, findMeta(path) ?? pageMeta[0]);
    },
    generateBundle: {
      order: 'post',
      handler(_, bundle) {
        const { source } = bundle['index.html'];
        const add = (fileName, text) =>
          this.emitFile({ type: 'asset', fileName, source: text });
        const hidden = testPages.map((path) => ({ ...pageMeta[0], path }));
        for (const page of [...pageMeta, ...hidden]) {
          const file = fillPage(String(source), page);
          if (page.path === '/') bundle['index.html'].source = file;
          else add(`${page.path.slice(1)}/index.html`, file);
        }
        add('404.html', fillNotFound(String(source)));
        add('sitemap.xml', sitemap());
      },
    },
  };
}
