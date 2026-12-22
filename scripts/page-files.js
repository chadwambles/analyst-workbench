import { ADDRESS, findMeta, pageMeta, SITE } from '../src/app/meta.js';

const MARK = '<!-- page details -->';
const IMAGE_TEXT =
  'Analyst Workbench. Working tools for analysts and product owners. A user story with a check that allows, one that refuses and an edge case.';

const escape = (text) =>
  text
    .replaceAll('&', '&amp;')
    .replaceAll('"', '&quot;')
    .replaceAll('<', '&lt;');

export function fillPage(html, { path, title, description }) {
  if (html.split(MARK).length !== 2) {
    throw new Error(`index.html needs "${MARK}" exactly once`);
  }
  const meta = (kind, name, content) =>
    `<meta ${kind}="${name}" content="${escape(content)}" />`;
  const address = ADDRESS + path;
  const tags = [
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
  ];
  return html.replace(MARK, () => tags.join('\n    '));
}

// A Vite plugin. The build writes one index.html for each public page, and
// the local site fills in the page that was asked for.
export function pageFiles() {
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
        for (const page of pageMeta) {
          const file = fillPage(String(source), page);
          if (page.path === '/') bundle['index.html'].source = file;
          else {
            this.emitFile({
              type: 'asset',
              fileName: `${page.path.slice(1)}/index.html`,
              source: file,
            });
          }
        }
      },
    },
  };
}
