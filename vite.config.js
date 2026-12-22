import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { pageFiles } from './scripts/page-files.js';

export default defineConfig(({ command }) => ({
  plugins: [react(), pageFiles()],
  define: {
    // The test pages exist locally and on Vercel previews, never on the live site.
    'import.meta.env.SHOW_TEST_PAGES': JSON.stringify(
      command === 'serve' || process.env.VERCEL_ENV === 'preview',
    ),
  },
}));
