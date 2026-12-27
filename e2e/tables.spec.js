import { expect, test } from './test.js';
import { tools } from '../src/tools/registry.js';

// Each test sets its own width, so one project is enough.
test.skip(({ viewport }) => viewport.width !== 1280, 'Sets its own widths');

const items = (page) =>
  page.getByRole('main').getByRole('list').first().getByRole('button');

const open = async (page, id, width) => {
  await page.setViewportSize({ width, height: 900 });
  await page.goto(`/tools/${id}/sample`);
  await expect(items(page).first()).toBeVisible();
};

// The cells, headings and buttons that are cut off by the box of their table.
const hidden = (page) =>
  page
    .getByRole('main')
    .getByRole('table')
    .evaluateAll((tables) =>
      tables.flatMap((table) => {
        const box = table.parentElement;
        const { left, right } = box.getBoundingClientRect();
        const cut = [...table.querySelectorAll('th, td, button, select')]
          .filter((part) => {
            const place = part.getBoundingClientRect();
            return place.right > right + 1 || place.left < left - 1;
          })
          .map((part) => part.ariaLabel ?? part.textContent);
        if (box.scrollWidth > box.clientWidth) cut.push('The box scrolls');
        return cut;
      }),
    );

// These have no table.
const WITHOUT = ['kpi-cards', 'query-checker'];
for (const { id, name } of tools.filter((tool) => !WITHOUT.includes(tool.id))) {
  for (const width of [1280, 1440, 1920]) {
    test(`${name}: nothing in a table is out of view at ${width}px`, async ({
      page,
    }) => {
      await open(page, id, width);
      const count = await items(page).count();
      expect(count).toBeGreaterThan(9);
      let seen = 0;
      for (let at = 0; at < count; at += 1) {
        await items(page).nth(at).click();
        seen += await page.getByRole('main').getByRole('table').count();
        expect(await hidden(page), `item ${at + 1}`).toEqual([]);
      }
      // A sample or two has nothing in it yet.
      expect(seen).toBeGreaterThan(8);
    });
  }
}

const people = (page) => page.getByRole('table', { name: 'People' });
const HEADINGS = [
  'Person',
  'Influence',
  'Interest',
  'What you believe',
  'How to test it',
  'Result',
  'What you found',
  'Delete',
];

test('a row has two lines at 1280px, and one when there is room', async ({
  page,
}) => {
  const lines = () =>
    people(page)
      .getByRole('row')
      .nth(1)
      .getByRole('cell')
      .evaluateAll(
        (cells) =>
          new Set(cells.map((cell) => cell.getBoundingClientRect().top)).size,
      );
  await open(page, 'stakeholder-map', 1280);
  expect(await lines()).toBe(2);
  await page.setViewportSize({ width: 1920, height: 900 });
  expect(await lines()).toBe(1);
  // Below 1280px it is as it was: one line that scrolls in its own box.
  await page.setViewportSize({ width: 1279, height: 900 });
  expect(await lines()).toBe(1);
  expect(await hidden(page)).toContain('The box scrolls');
});

test('two lines are still one row of a table to a screen reader', async ({
  page,
}) => {
  await open(page, 'stakeholder-map', 1280);
  await expect(people(page).getByRole('row')).toHaveCount(13);
  const headings = people(page).getByRole('columnheader');
  await expect(headings).toHaveCount(HEADINGS.length);
  for (const [at, heading] of HEADINGS.entries()) {
    await expect(headings.nth(at)).toHaveAccessibleName(heading);
  }
  await expect(
    people(page).getByRole('row').nth(1).getByRole('cell'),
  ).toHaveCount(HEADINGS.length);
});

test('Tab goes through both lines from left to right, then to Delete', async ({
  page,
}) => {
  await open(page, 'stakeholder-map', 1280);
  const row = people(page).getByRole('row').nth(1);
  await row.getByRole('textbox', { name: 'Person, person 1' }).focus();
  const places = [];
  for (const heading of HEADINGS) {
    const focused = page.locator(':focus');
    await expect(focused).toHaveAccessibleName(
      heading === 'Delete' ? 'Delete person 1' : `${heading}, person 1`,
    );
    const { x, y } = await focused.boundingBox();
    if (heading !== 'Delete') places.push({ x, line: Math.round(y / 20) });
    await page.keyboard.press('Tab');
  }
  const top = places.slice(0, 3);
  const below = places.slice(3);
  for (const line of [top, below]) {
    const across = line.map(({ x }) => x);
    expect(across).toEqual([...across].sort((a, b) => a - b));
  }
  expect(below[0].line).toBeGreaterThan(top[0].line);
});
