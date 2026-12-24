import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { asPublished } from './scripts/as-published.js';
import { pageFiles } from './scripts/page-files.js';

const TEST_PAGES = ['/design', '/components', '/layout', '/many-tools'];

export default defineConfig(({ command }) => {
  // The test pages exist locally and on Vercel previews, never on the live site.
  const showTestPages =
    command === 'serve' || process.env.VERCEL_ENV === 'preview';
  return {
    plugins: [
      react(),
      pageFiles({ testPages: showTestPages ? TEST_PAGES : [] }),
      asPublished(),
    ],
    define: {
      'import.meta.env.SHOW_TEST_PAGES': JSON.stringify(showTestPages),
    },
  };
});
