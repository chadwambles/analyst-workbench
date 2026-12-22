import { defineConfig } from '@playwright/test';

// A port of its own, so tests never run against another local site.
const url = 'http://localhost:5199';

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  reporter: 'list',
  use: {
    baseURL: url,
    browserName: 'chromium',
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'desktop', use: { viewport: { width: 1280, height: 800 } } },
    { name: 'tablet', use: { viewport: { width: 900, height: 800 } } },
    { name: 'phone', use: { viewport: { width: 390, height: 844 } } },
  ],
  webServer: {
    // The site as it is published, with the test pages. React behaves
    // differently in development, which can hide a fault.
    command:
      'npm run build -- --outDir dist-e2e && npm run preview -- --outDir dist-e2e --port 5199 --strictPort',
    env: { VERCEL_ENV: 'preview' },
    url,
    reuseExistingServer: false,
  },
});
