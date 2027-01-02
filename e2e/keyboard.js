import { toolPath, tools } from '../src/tools/registry.js';
import { GROUPS } from './names.js';
import { expect } from './test.js';

// What Tab reaches and how it looks, for every tool's tests.

export const GREEN = 'rgb(28, 107, 72)';
const WHITE = 'rgb(255, 255, 255)';

// The name of the control with focus, its ring, and whether all of it shows.
export const readFocus = (page) =>
  page.evaluate(() => {
    const active = document.activeElement;
    if (active === document.body) return null;
    // Some fields show the ring on the box around them.
    const ringed = [
      active,
      active.parentElement,
      active.closest('[data-ring]'),
      active.querySelector('code'),
    ].find(
      (element) =>
        element && getComputedStyle(element).outlineStyle === 'solid',
    );
    const label = active.labels?.[0]?.textContent.trim();
    const heading = document.getElementById(
      active.getAttribute('aria-labelledby'),
    );
    const name =
      heading?.textContent ?? active.ariaLabel ?? label ?? active.textContent;
    if (!ringed) return { name, ring: 'none' };

    const RING = 4; // 2px wide, 2px away
    const box = ringed.getBoundingClientRect();
    const fits = (area) =>
      box.left - RING >= area.left - 0.5 &&
      box.right + RING <= area.right + 0.5 &&
      box.top - RING >= area.top - 0.5 &&
      box.bottom + RING <= area.bottom + 0.5;
    const table = active.closest('table')?.parentElement;
    const screen = {
      left: 0,
      top: 0,
      right: window.innerWidth,
      bottom: window.innerHeight,
    };
    // The line at the bottom lies over the page.
    const bar = document.querySelector('[data-next]');
    if (bar && !bar.contains(active) && !active.closest('[data-sidebar]')) {
      screen.bottom = bar.getBoundingClientRect().top;
    }
    return {
      name,
      ring: getComputedStyle(ringed).outlineColor,
      whole: fits(screen) && (!table || fits(table.getBoundingClientRect())),
    };
  });

// Firefox also lets Tab stop at a box that scrolls, so that the arrow keys can
// move it. Goes past those.
export async function pressTab(page, key = 'Tab') {
  const isScrollBox = () => {
    const active = document.activeElement;
    return (
      active !== document.body &&
      active.tabIndex < 0 &&
      active.scrollWidth > active.clientWidth
    );
  };
  await page.keyboard.press(key);
  if (await page.evaluate(isScrollBox)) await page.keyboard.press(key);
}

// Types in the dropdown that has focus, to choose what starts with the text.
// WebKit on Linux takes each letter as a new search, so it gets arrow keys.
export async function typeChoice(page, text) {
  const { keyboard } = page;
  if (page.context().browser().browserType().name() !== 'webkit') {
    return keyboard.type(text);
  }
  const place = await page.evaluate((start) => {
    const { options } = document.activeElement;
    const lower = (words) => words.toLowerCase();
    const open = [...options].filter(({ disabled }) => !disabled);
    return open.findIndex(({ text: words }) =>
      lower(words).startsWith(lower(start)),
    );
  }, text);
  expect(place).toBeGreaterThan(-1);
  await keyboard.press('Home');
  for (let i = 0; i < place; i += 1) await keyboard.press('ArrowDown');
}

// Tabs through the names in order and back again.
export async function expectTabOrder(page, names) {
  const stops = names.map((name) => ({
    name,
    // It lies on a dark box.
    ring: name === 'Undo' ? WHITE : GREEN,
    whole: true,
  }));
  for (const stop of stops) {
    await pressTab(page);
    await expect.poll(() => readFocus(page)).toEqual(stop);
  }
  for (const stop of stops.slice(0, -1).reverse()) {
    await pressTab(page, 'Shift+Tab');
    await expect.poll(() => readFocus(page)).toEqual(stop);
  }
  await page
    .locator('a, button, summary')
    .filter({ hasText: names.at(-1) })
    .last()
    .focus();
}

const FOOT = ['Guides', 'Templates', 'Made by Chad Wambles'];
const hasSidebar = (page) => page.viewportSize().width >= 1100;
const isTool = (page) => new URL(page.url()).pathname.startsWith('/tools/');

// After the last control of a tool the page ends. Without room for the sidebar, the
// first screen of a tool ends with the links that are at the bottom of it.
export async function expectPageEnd(page) {
  const isOpen =
    (await page.getByRole('region', { name: 'Editor' }).count()) > 0;
  const rest = hasSidebar(page) || isOpen || !isTool(page) ? [] : FOOT;
  for (const name of rest) {
    await page.keyboard.press('Tab');
    expect(await readFocus(page)).toEqual({ name, ring: GREEN, whole: true });
  }
  const { name: end } = await readFocus(page);
  const isFirefox = await page.evaluate(() =>
    navigator.userAgent.includes('Firefox'),
  );
  await page.keyboard.press('Tab');
  // Firefox goes on to its own buttons, and at times the last link keeps its place
  // meanwhile. Nothing else on the page may get focus.
  const last = isFirefox ? [undefined, end] : [undefined];
  expect(last).toContain((await readFocus(page))?.name);
}

// Puts the focus before the first thing on the page that Tab reaches after the name
// of the site, or on that name when it shows.
export async function goToTop(page) {
  const brand = page.getByRole('link', {
    name: 'Analyst Workbench',
    exact: true,
  });
  if (await brand.isVisible()) return brand.focus();
  await page.getByRole('main').focus();
}

// What Tab reaches from there, before the page itself. On a tool that is the way to
// the other tools, and on another page the tools too. own: the visitor's items, see
// itemStops.
export function headerStops(page, own = []) {
  const { width } = page.viewportSize();
  const { pathname } = new URL(page.url());
  const open = tools.find((tool) =>
    `${pathname}/`.startsWith(`${toolPath(tool)}/`),
  );
  const isPlain = !open || pathname.endsWith('/guide');
  if (isPlain && width < 1100) return ['All tools'];
  if (isPlain) {
    const list = GROUPS.flatMap((group) =>
      group.shown.includes(open?.name) ? group.tools : [group.name],
    );
    return ['Find a tool', ...list, ...FOOT];
  }
  if (width < 1100 && own.length > 0) return [];
  return ['Find a tool', 'All tools', ...own, ...(width < 1100 ? [] : FOOT)];
}

// The stops before the title of an open item. items: such as "logs". entries: what
// each item in the list says.
export function itemStops(page, item, items, entries) {
  const { width } = page.viewportSize();
  if (width < 700) return [`Back to your ${items}`];
  if (width < 1100) return [`Your ${items}`];
  return headerStops(page, [
    `New ${item}`,
    `More for your ${items}`,
    ...entries,
  ]);
}

// The stops of a table with its rows unfolded. stops: with the fields of each row and
// then its "Delete". The number of a row comes first, then the fields in its line, then
// those that wait in the unfolded row, and last what the row can do.
export async function unfoldRows(page, stops) {
  const rowOf = (stop) =>
    typeof stop === 'string'
      ? (/^Delete (.+ \d+)$/.exec(stop)?.[1] ??
        /, ([^,]+ \d+)$/.exec(stop)?.[1])
      : undefined;
  const names = [...new Set(stops.map(rowOf).filter(Boolean))];
  const rows = new Map();
  const inLine = new Set();
  for (const row of names) {
    const start = row[0].toUpperCase() + row.slice(1);
    const number = page.getByRole('button', {
      name: new RegExp(`^${start}(,|$)`),
    });
    if ((await number.count()) === 0) continue;
    const isInLine = async (name) =>
      (await page
        .locator(`[aria-label="${name.replaceAll('"', '\\"')}"]`)
        .count()) > 0;
    // What waits only shows by first having it closed.
    if ((await number.getAttribute('aria-expanded')) === 'true')
      await number.click();
    const own = stops.filter((stop) => rowOf(stop) === row);
    const line = [];
    for (const stop of own) {
      // A folded row can cover some of its line. Unfolded, it is like the rows before it.
      const column = stop.replace(/ \d+$/, '');
      if (!inLine.has(column) && !(await isInLine(stop))) continue;
      inLine.add(column);
      line.push(stop);
    }
    await number.click();
    const last = own.filter((stop) => /^(Place,|Delete )/.test(stop));
    const waiting = own.filter(
      (stop) => !line.includes(stop) && !last.includes(stop),
    );
    rows.set(row, [
      await number.getAttribute('aria-label'),
      ...line,
      ...waiting,
      ...last,
      `Close ${row}`,
    ]);
  }
  const done = new Set();
  return stops.flatMap((stop) => {
    const row = rowOf(stop);
    if (!rows.has(row)) return [stop];
    if (done.has(row)) return [];
    done.add(row);
    return rows.get(row);
  });
}

// What the menu above the visitor's items ends with in every tool.
const FOR_ALL_WORK = ['Pin to the home page', 'Back up everything'];

// Opens a menu by keyboard, goes through its choices with the arrow keys and closes it.
export async function expectMenu(page, name, own) {
  const isOfItems = own.at(-1) === 'Restore backup';
  const choices = isOfItems ? [...own, ...FOR_ALL_WORK] : own;
  const button = page.getByRole('button', { name, exact: true });
  await button.focus();
  await page.keyboard.press('Enter');
  for (const choice of choices) {
    await expect
      .poll(() => readFocus(page))
      .toMatchObject({ ring: GREEN, whole: true });
    expect((await readFocus(page)).name.startsWith(choice)).toBe(true);
    await page.keyboard.press('ArrowDown');
  }
  expect((await readFocus(page)).name.startsWith(choices[0])).toBe(true);
  await page.keyboard.press('Escape');
  await expect(button).toBeFocused();
}

// Presses Tab until this has the focus.
export async function tabTo(page, locator, most = 15) {
  for (let left = most; left > 0; left -= 1) {
    await page.keyboard.press('Tab');
    if (await locator.evaluate((one) => one === document.activeElement)) return;
  }
  await expect(locator).toBeFocused();
}
