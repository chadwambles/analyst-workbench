import { defineConfig } from 'vitest/config';
import { variants } from './scripts/variants.js';

// The tests that have a real spreadsheet program calculate. See scripts/office/calculate.js.
export default defineConfig({
  plugins: [variants({ isLive: false })],
  test: {
    include: ['{src,scripts}/**/*.office.js'],
    environment: 'node',
    testTimeout: 120_000,
    // One program at a time.
    fileParallelism: false,
  },
});
