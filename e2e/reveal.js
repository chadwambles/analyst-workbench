// The calmer look keeps some things out of sight until somebody asks for them: the
// fields of a row that wait, and what is in a menu. The tests name what they use, such
// as "Delete risk 2", and this opens the place it is in, the way a visitor would. It
// never presses the thing itself, and it opens nothing when the thing is in view.

const string = /'((?:[^'\\]|\\.)*)'/.source;
const NAMED = new RegExp(
  String.raw`getByRole\('(textbox|combobox|button)', \{ name: ${string}`,
  'g',
);

// What a locator looks for last: { role, name }, or null.
export function wantedOf(locator) {
  const all = [...String(locator).matchAll(NAMED)];
  const [, role, name] = all.at(-1) ?? [];
  return role ? { role, name: name.replaceAll(/\\(.)/g, '$1') } : null;
}

const MENUS = [
  [/^(Copy as Markdown|Copy the result|Download CSV)$/, () => 'Export'],
  [/^(Duplicate|Delete) (?!.* \d+$)/, () => 'More for this'],
  [/^(Import .*|Download backup|Restore backup)$/, () => 'More for your'],
];
export const menuFor = ({ role, name }) =>
  role === 'button'
    ? MENUS.find(([words]) => words.test(name))?.[1]()
    : undefined;

// Unfolds the closed row that a field or a "Delete" is in. True when it did.
const unfold = (page, { role, name }, isLooking = false) => {
  const row =
    role === 'button'
      ? /^(?:Delete|Close) (.+ \d+)$/.exec(name)?.[1]
      : /, ([^,]+ \d+)$/.exec(name)?.[1];
  if (!row) return false;
  return page.evaluate(
    ([words, keepsFocus]) => {
      const number = [
        ...document.querySelectorAll('[data-number][aria-expanded="false"]'),
      ].find((button) =>
        `${button.ariaLabel.toLowerCase()},`.startsWith(
          `${words.toLowerCase()},`,
        ),
      );
      const active = document.activeElement;
      number?.click();
      // Only looking leaves the focus where it was.
      if (number && keepsFocus && active.isConnected)
        active.focus({ preventScroll: true });
      return Boolean(number);
    },
    [row, isLooking],
  );
};

// Whether a test opened the sidebar over the page only to look at something in it, and
// then goes on with the page. When a visitor chose something there, it has to close by
// itself, so nothing here puts it away then.
const opened = new WeakSet();
export const noteOpened = (page) => opened.add(page);

// Without room for the sidebar, the button above the title shows it over the page.
async function showSidebar(page) {
  const { width } = page.viewportSize();
  if (width < 700 || width >= 1100) return;
  // A folded part of the page can start with the same word.
  const closed = page.locator(
    'main button[aria-expanded="false"]:not([data-fold])',
    { hasText: /^Your / },
  );
  if (!(await closed.isVisible())) return;
  await closed.click();
  noteOpened(page);
}

// Puts it away before a press on the page, which it can lie over. The way a visitor
// would, with Escape.
async function hideSidebar(locator) {
  const page = locator.page();
  if (!opened.has(page)) return;
  const close = page.locator('[data-sidebar] button:text-is("Close")');
  if ((await close.count()) === 0) return;
  const isIn = await locator
    .first()
    .evaluate((one) => Boolean(one.closest('[data-sidebar]')));
  opened.delete(page);
  if (!isIn) await page.keyboard.press('Escape');
}

const isThere = async (locator) =>
  (await locator.count()) > 0 && (await locator.first().isVisible());

// Before looking at something in a row.
export async function revealField(locator) {
  const wanted = wantedOf(locator);
  if (!wanted || (await isThere(locator))) return;
  await unfold(locator.page(), wanted, true);
}

// Before using something. Waits for it or for the place it is in, whichever is first.
// What never comes is left to Playwright, which says so.
const PATIENCE = 8000;
const IN_LIST =
  /getByRole\('list', \{ name: 'Your [^}]+\}\).*getByRole\('button'/;

export async function reveal(locator) {
  const page = locator.page();
  if (IN_LIST.test(String(locator))) {
    const { width } = page.viewportSize();
    if (width < 700 || width >= 1100) return;
    for (let left = 60; left > 0; left -= 1) {
      if (await isThere(locator)) return;
      if ((await locator.count()) > 0) break;
      await page.waitForTimeout(50);
    }
    await showSidebar(page);
    return;
  }
  const wanted = wantedOf(locator);
  if (!wanted) return;
  const menu = menuFor(wanted);
  const isRow = / \d+$/.test(wanted.name);
  const isInSidebar = wanted.role === 'button' && /^New /.test(wanted.name);
  if (!menu && !isRow && !isInSidebar) return;
  const end = Date.now() + PATIENCE;
  while (Date.now() < end) {
    if (await isThere(locator)) return;
    if (isInSidebar || menu === 'More for your') await showSidebar(page);
    if (isInSidebar) {
      await page.waitForTimeout(50);
      continue;
    }
    if (menu) {
      const button = page.locator('[data-menu]');
      const names = await button.evaluateAll((all) =>
        all.map((one) => ({
          name: one.offsetParent ? (one.ariaLabel ?? one.textContent) : '',
          isOpen: one.ariaExpanded === 'true',
        })),
      );
      const at = names.findIndex(({ name }) => name.startsWith(menu));
      if (at !== -1 && !names[at].isOpen) await button.nth(at).click();
    } else if (await unfold(page, wanted)) continue;
    await page.waitForTimeout(50);
  }
}

const ACTIONS = [
  'waitFor',
  'click',
  'dblclick',
  'fill',
  'focus',
  'hover',
  'inputValue',
  'press',
  'pressSequentially',
  'selectOption',
  'evaluate',
  'scrollIntoViewIfNeeded',
  'boundingBox',
];

let isTaught = false;
export function teachLocators(page) {
  if (isTaught) return;
  isTaught = true;
  const { prototype } = page.locator('body').constructor;
  for (const name of ACTIONS) {
    const own = prototype[name];
    prototype[name] = async function act(...args) {
      if (!['hidden', 'detached'].includes(args[0]?.state)) await reveal(this);
      if (name === 'click' || name === 'dblclick') await hideSidebar(this);
      return own.apply(this, args);
    };
  }
}

const isLocator = (value) =>
  typeof value?.page === 'function' && typeof value?.locator === 'function';

// An expect that unfolds the row of a field before it looks, and while it waits.
export function lookingInRows(expect) {
  const wrap = (matchers, locator) =>
    new Proxy(matchers, {
      get(target, name) {
        const value = target[name];
        if (name === 'not') return wrap(value, locator);
        if (typeof value !== 'function') return value;
        return async (...args) => {
          await revealField(locator);
          let isDone = false;
          const answer = value.apply(target, args).finally(() => {
            isDone = true;
          });
          const look = async () => {
            while (!isDone) {
              await new Promise((resolve) => {
                setTimeout(resolve, 100);
              });
              if (!isDone) await revealField(locator).catch(() => {});
            }
          };
          look();
          return answer;
        };
      },
    });
  return new Proxy(expect, {
    apply(target, _, [value, ...rest]) {
      const matchers = target(value, ...rest);
      return isLocator(value) && wantedOf(value)
        ? wrap(matchers, value)
        : matchers;
    },
    get(target, name) {
      return name === 'configure'
        ? (options) => lookingInRows(target.configure(options))
        : target[name];
    },
  });
}

// Unfolds every closed row, for a test that reads whole rows at once.
export const unfoldAll = (page) =>
  page.evaluate(async () => {
    // A table is drawn once it knows its width.
    for (let left = 3; left > 0; left -= 1)
      await new Promise(requestAnimationFrame);
    const active = document.activeElement;
    document
      .querySelectorAll('[data-number][aria-expanded="false"]')
      .forEach((number) => number.click());
    if (active.isConnected) active.focus({ preventScroll: true });
  });

// Every row of a table as the words in its fields, by their labels and in that order,
// also those that wait in a closed row. What isn't on the page is ''. An empty text
// gives its prompt in brackets, if asked.
export async function readFields(table, labels, { withPrompts = false } = {}) {
  await unfoldAll(table.page());
  return table.locator('[data-row]').evaluateAll(
    (rows, [names, asks]) =>
      rows.map((row) => {
        const fields = [...row.querySelectorAll('textarea, select')];
        return names.map((name) => {
          const one = fields.find(({ ariaLabel }) =>
            ariaLabel.startsWith(`${name}, `),
          );
          if (!one) return '';
          if (one.tagName === 'SELECT') return one.selectedOptions[0].text;
          return one.value || (asks ? `(${one.placeholder})` : '');
        });
      }),
    [labels, withPrompts],
  );
}
