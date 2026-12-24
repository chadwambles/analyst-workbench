import { defineConfig } from '@playwright/test';
import base from './playwright.config.js';

// The picture tests. They need the fonts of the machines at GitHub, so
// .github/workflows/checks.yml runs them, never a computer at home.
if (!process.env.CI) {
  throw new Error('The picture tests run on GitHub only.');
}

export default defineConfig({
  ...base,
  testDir: 'e2e/pictures',
  testIgnore: [],
  snapshotPathTemplate: '{testDir}/{arg}-{projectName}{ext}',
  // A picture that is missing is a failure, and is made for the product owner.
  // 'missing' would make it and pass.
  updateSnapshots: 'default',
  // Low enough to notice --ground or --line turning white.
  expect: { toHaveScreenshot: { maxDiffPixels: 20, threshold: 0.02 } },
  projects: base.projects.filter(({ name }) =>
    ['desktop', 'phone'].includes(name),
  ),
});
