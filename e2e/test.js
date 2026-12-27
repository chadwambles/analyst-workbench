// The test function that every browser test uses.
import { expect as baseExpect, test as base } from '@playwright/test';
import { lookingInRows, teachLocators } from './reveal.js';

export const expect = lookingInRows(baseExpect);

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

// On a page that just opened, the site's font takes the place of another one, and
// everything moves a little. No person is quick enough to press in that moment, but
// a test is, and then it presses what is next to it.
async function settle(page) {
  const isThere = page.evaluate(async () => {
    const hasHeading = () => document.querySelector('main :is(h1, h2)');
    await new Promise((resolve) => {
      if (hasHeading()) return resolve();
      const observer = new MutationObserver(() => {
        if (!hasHeading()) return;
        observer.disconnect();
        resolve();
      });
      observer.observe(document, { childList: true, subtree: true });
    });
    await document.fonts.ready;
  });
  // Some pages have no heading, such as a file. The time counts here, because some
  // tests stop the clock in the page.
  let timer;
  const isLate = new Promise((resolve) => {
    timer = setTimeout(resolve, 2000);
  });
  await Promise.race([isThere.catch(() => {}), isLate]);
  clearTimeout(timer);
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
    teachLocators(page);
    for (const name of ['goto', 'reload']) {
      const own = page[name].bind(page);
      page[name] = async (...args) => {
        const answer = await own(...args);
        await settle(page);
        return answer;
      };
    }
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
