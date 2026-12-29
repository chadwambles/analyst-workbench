import { defineConfig } from '@playwright/test';

// A port of its own, so tests never run against another local site.
const url = 'http://localhost:5199';
// The site as it is live. For the tests of what only previews have, see e2e/live.js.
const live = 'http://localhost:5198';

// Vite starts one preview of a project, unless they have different modes. The mode is only
// for that: the build is the normal one.
const site = (url, folder, env) => ({
  command: `npm run build -- --outDir ${folder} && npm run preview -- --outDir ${folder} --mode ${folder} --port ${new URL(url).port} --strictPort`,
  env,
  url,
  reuseExistingServer: false,
});

const WIDTHS = {
  desktop: { width: 1280, height: 800 },
  tablet: { width: 900, height: 800 },
  phone: { width: 390, height: 844 },
};
// Chromium keeps the short names, such as "phone". The others are
// "phone-firefox" and "phone-webkit".
const projects = ['chromium', 'firefox', 'webkit'].flatMap((browserName) =>
  Object.entries(WIDTHS).map(([width, viewport]) => ({
    name: browserName === 'chromium' ? width : `${width}-${browserName}`,
    use: { browserName, viewport },
  })),
);

export default defineConfig({
  testDir: 'e2e',
  // These have a file of their own, playwright.pictures.config.js.
  testIgnore: 'pictures/**',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  // The milestone report reads the second one, from GitHub.
  reporter: process.env.CI
    ? [['list'], ['json', { outputFile: 'reports/results.json' }]]
    : 'list',
  use: {
    baseURL: url,
    trace: 'retain-on-failure',
    // Only one part of easy-to-come-back.spec.js is about the copy of the site. In the
    // other tests it would answer what a test wants to answer itself.
    serviceWorkers: 'block',
  },
  projects,
  // The site as it is published. React behaves differently in development, which can
  // hide a fault. The first one also has the test pages.
  webServer: [
    site(url, 'dist-e2e', { VERCEL_ENV: 'preview' }),
    site(live, 'dist-live', { VERCEL_ENV: 'production' }),
  ],
});
