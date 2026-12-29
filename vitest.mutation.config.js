import { defineConfig } from 'vitest/config';
import { testProjects } from './scripts/variants.js';

// The logic tests of the tools, for stryker.config.js. Without the random work,
// which would make each of its many runs slow.
export default defineConfig({
  test: {
    projects: testProjects(
      [
        `${process.env.FOLDER ?? `src/tools/${process.env.TOOL ?? '*'}`}/*.test.js`,
      ],
      ['src/tools/random/**', 'src/lib/sheet/random.test.js'],
    ),
  },
});
