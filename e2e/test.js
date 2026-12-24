// The test function that every browser test uses.
import { test as base } from '@playwright/test';

export { expect } from '@playwright/test';

// Only Chromium lets a test read the clipboard. In Firefox and WebKit the tests
// read the text that the site hands to the browser. A test that blocks copying
// still can.
function rememberCopies() {
  let copied = '';
  Object.defineProperty(navigator, 'clipboard', {
    configurable: true,
    value: {
      writeText: async (text) => {
        copied = String(text);
      },
      readText: async () => copied,
    },
  });
}

export const test = base.extend({
  context: async ({ context, browserName }, use) => {
    if (browserName !== 'chromium') {
      await context.addInitScript(rememberCopies);
      const grant = context.grantPermissions.bind(context);
      context.grantPermissions = (names, options) =>
        grant(
          names.filter((name) => !name.startsWith('clipboard-')),
          options,
        );
    }
    await use(context);
  },
  page: async ({ page, browserName }, use) => {
    if (browserName !== 'chromium') {
      const press = page.keyboard.press.bind(page.keyboard);
      page.keyboard.press = async (key, options) => {
        if (!/^Control(OrMeta)?\+v$/i.test(key)) return press(key, options);
        // Pastes what was copied, since the real clipboard is not used.
        const text = await page.evaluate(() => navigator.clipboard.readText());
        return page.keyboard.insertText(text);
      };
    }
    await use(page);
  },
});
