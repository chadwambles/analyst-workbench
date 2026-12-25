import { toolPath, tools } from '../src/tools/registry.js';
import { GROUPS } from './names.js';
import { expect } from './test.js';

// What Tab reaches and how it looks, for every tool's tests.

export const GREEN = 'rgb(28, 107, 72)';
const YELLOW = 'rgb(246, 214, 107)';

// The name of the control with focus, its ring, and whether all of it shows.
export const readFocus = (page) =>
  page.evaluate(() => {
    const active = document.activeElement;
    if (active === document.body) return null;
    // Some fields show the ring on the box around them.
    const ringed = [active, active.parentElement].find(
      (element) => getComputedStyle(element).outlineStyle === 'solid',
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

// Tabs through the names in order and back again. Names in dark have the
// yellow ring.
export async function expectTabOrder(page, names, dark = []) {
  const stops = names.map((name) => ({
    name,
    ring: dark.includes(name) ? YELLOW : GREEN,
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

// After the last control of a tool comes the footer, and then the page ends.
export async function expectPageEnd(page) {
  await page.keyboard.press('Tab');
  expect(await readFocus(page)).toEqual({
    name: 'Made by Chad Wambles',
    ring: GREEN,
    whole: true,
  });
  const isFirefox = await page.evaluate(() =>
    navigator.userAgent.includes('Firefox'),
  );
  await page.keyboard.press('Tab');
  // Firefox goes on to its own buttons, and at times the footer link keeps its
  // place meanwhile. Nothing else on the page may get focus.
  const last = isFirefox ? [undefined, 'Made by Chad Wambles'] : [undefined];
  expect(last).toContain((await readFocus(page))?.name);
}

// What Tab reaches after the product name and before the page. In the list on the
// left that is the tools of the group with the open tool, and the other headings.
export function headerStops(page) {
  const { width } = page.viewportSize();
  if (width < 700) return ['Tools'];
  if (width < 1100) return ['Tools', 'Guides', 'Templates'];
  const { pathname } = new URL(page.url());
  const open = tools.find((tool) =>
    `${pathname}/`.startsWith(`${toolPath(tool)}/`),
  );
  const list = GROUPS.flatMap((group) =>
    group.tools.includes(open?.name) ? group.tools : [group.name],
  );
  return ['Find a tool', 'Guides', 'Templates', ...list];
}
