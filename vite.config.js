import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { offline } from './scripts/offline/write.js';
import { asPublished } from './scripts/as-published.js';
import { pageFiles } from './scripts/page-files.js';
import { isLiveBuild, variants } from './scripts/variants.js';
import { inPreviews, toolPath } from './src/tools/registry.js';

// Whether the site keeps a copy of itself in the browser. Off removes the copy at the
// next visit of everyone who has one. Saved work stays.
const WORKS_OFFLINE = true;

const TEST_PAGES = [
  '/design',
  '/components',
  '/layout',
  ...inPreviews
    .map(toolPath)
    .flatMap((path) => [path, `${path}/guide`, `${path}/sample`]),
];

export default defineConfig(({ command }) => {
  // The test pages, and what only previews have, exist locally and on Vercel previews,
  // never on the live site.
  const isLive = command === 'build' && isLiveBuild(process.env);
  const showTestPages = !isLive;
  return {
    plugins: [
      variants({ isLive }),
      react(),
      pageFiles({ testPages: showTestPages ? TEST_PAGES : [] }),
      offline({ isOn: WORKS_OFFLINE }),
      asPublished(),
    ],
    define: {
      'import.meta.env.WORKS_OFFLINE': JSON.stringify(
        WORKS_OFFLINE && command === 'build',
      ),
      'import.meta.env.SHOW_TEST_PAGES': JSON.stringify(showTestPages),
    },
  };
});
