import { defineConfig } from 'vitest/config';

// The logic tests of the tools, for stryker.config.js. Without the random work,
// which would make each of its many runs slow.
export default defineConfig({
  test: {
    environment: 'node',
    include: [
      `${process.env.FOLDER ?? `src/tools/${process.env.TOOL ?? '*'}`}/*.test.js`,
    ],
    exclude: ['src/tools/random/**', 'src/lib/sheet/random.test.js'],
  },
});
