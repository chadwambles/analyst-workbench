import { defineConfig } from 'vitest/config';
import { testProjects } from './scripts/variants.js';

export default defineConfig({
  test: {
    projects: testProjects(['src/**/*.test.js', 'scripts/**/*.test.js']),
  },
});
