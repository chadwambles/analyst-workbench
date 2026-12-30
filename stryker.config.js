// Mutation tests: breaks a tool's rules in small ways, and checks that a logic
// test notices. scripts/mutation.js runs it for each tool.
const tool = process.env.TOOL ?? '*';
const folder = process.env.FOLDER ?? `src/tools/${tool}`;

export default {
  testRunner: 'vitest',
  plugins: ['@stryker-mutator/vitest-runner'],
  vitest: { configFile: 'vitest.mutation.config.js' },
  // Every rule of a tool is in a .js file. Its screen is in .jsx.
  mutate: [
    `${folder}/*.js`,
    '!src/tools/random/**',
    '!src/**/*.test.js',
    '!src/**/test*.js',
    // These run in a real spreadsheet program.
    '!src/**/*.office.js',
    '!src/tools/*/resources.js',
    // Only names. src/tools/saved.test.js checks them for every tool.
    '!src/tools/*/saved.js',
    // Only tests use it.
    '!src/lib/sheet/random.js',
  ],
  coverageAnalysis: 'perTest',
  // On top of one and a half times what the tests need. mutation.js gives some tools more.
  timeoutMS: Number(process.env.PATIENCE ?? 5000),
  ignoreStatic: true,
  reporters: ['clear-text', 'json'],
  clearTextReporter: { logTests: false, allowColor: false },
  jsonReporter: {
    fileName: `reports/mutation/${tool === '*' ? 'all' : tool}.json`,
  },
  // Browser tests may be writing in these.
  ignorePatterns: ['test-results', 'playwright-report', 'dist*', 'reports'],
  tempDirName: '.stryker-tmp',
  thresholds: { high: 90, low: 80, break: null },
};
