import js from '@eslint/js';
import prettier from 'eslint-config-prettier';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';
import { defineConfig, globalIgnores } from 'eslint/config';
import globals from 'globals';

export default defineConfig([
  globalIgnores([
    'dist',
    'dist-e2e',
    'dist-live',
    'test-results',
    'playwright-report',
    'reports',
    '.stryker-tmp',
  ]),
  {
    files: ['**/*.{js,jsx}'],
    extends: [js.configs.recommended],
    languageOptions: {
      parserOptions: { ecmaFeatures: { jsx: true } },
    },
  },
  {
    files: ['src/**/*.{js,jsx}'],
    extends: [reactHooks.configs.flat.recommended, reactRefresh.configs.vite],
    languageOptions: { globals: globals.browser },
  },
  {
    // Browser tests run in Node, but page.evaluate callbacks run in the page.
    files: ['e2e/**/*.js'],
    languageOptions: { globals: { ...globals.node, ...globals.browser } },
  },
  {
    files: ['*.config.js', '.claude/**/*.js', 'scripts/**/*.js'],
    languageOptions: { globals: globals.node },
  },
  {
    // Part of it runs in the page.
    files: ['scripts/count-screen.js', 'scripts/offline/{worker,remover}.js'],
    languageOptions: { globals: globals.browser },
  },
  {
    files: ['scripts/offline/worker.js'],
    languageOptions: { globals: { __SITE__: 'readonly' } },
  },
  prettier,
]);
