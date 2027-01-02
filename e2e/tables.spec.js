import { itemsIn, samplesOf } from './frame.js';
import { expect, test } from './test.js';
import { withPages } from '../src/tools/registry.js';

// Each test sets its own width, so one project is enough.
test.skip(({ viewport }) => viewport.width !== 1280, 'Sets its own widths');

const items = itemsIn;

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
        const cut = [
          ...table.querySelectorAll(
            'th, td, [role="cell"], [role="columnheader"], button, select',
          ),
        ]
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
const WITHOUT = [
  'kpi-cards',
  'prompt-checker',
  'ai-fit',
  'query-checker',
  'formula-explainer',
  'formula-error',
  'workbook-checker',
];
for (const { id, name } of withPages.filter(
  (tool) => !WITHOUT.includes(tool.id),
)) {
  for (const width of [1280, 1440, 1920]) {
    test(`${name}: nothing in a table is out of view at ${width}px`, async ({
      page,
    }) => {
      await open(page, id, width);
      const count = await items(page).count();
      expect(count).toBe(samplesOf(id));
      let seen = 0;
      for (let at = 0; at < count; at += 1) {
        await items(page).nth(at).click();
        // A slow browser needs a moment to draw it.
        await expect(items(page).nth(at)).toHaveAttribute(
          'aria-current',
          'true',
        );
        // A part of the page can be folded.
        const folded = page.locator('main [data-fold][aria-expanded="false"]');
        while ((await folded.count()) > 0) await folded.first().click();
        // A table is drawn once its room is known, so in the frame after it opens.
        await page.evaluate(
          () =>
            new Promise((done) => {
              requestAnimationFrame(() => requestAnimationFrame(done));
            }),
        );
        seen += await page.getByRole('main').getByRole('table').count();
        expect(await hidden(page), `item ${at + 1}`).toEqual([]);
      }
      // A sample or two has nothing in it yet. Of the lookups, five of twelve wait for
      // something, and have no result. Of the pivots too, one for each thing it can wait for.
      // An answer without claims has none, and neither has a text without anything private.
      const least =
        {
          'lookup-builder': 6,
          'pivot-planner': 6,
          'answer-checker': 7,
          'safe-to-paste': 4,
        }[id] ?? 8;
      expect(seen).toBeGreaterThan(least);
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
];

// The names of the headings, and those of the fields that show in the first row.
const headings = async (page) =>
  (await people(page).getByRole('columnheader').allTextContents()).slice(1);
const fieldsOf = (page, row = 1) =>
  people(page)
    .getByRole('row')
    .nth(row)
    .locator('textarea, select')
    .evaluateAll((all) => all.map((one) => one.ariaLabel.split(', ')[0]));

test('what has no room waits in the row, and nothing scrolls sideways', async ({
  page,
}) => {
  await open(page, 'stakeholder-map', 1280);
  // The last one waits at first, and more of them on a narrower screen.
  expect(await headings(page)).toEqual(HEADINGS.slice(0, -1));
  expect(await fieldsOf(page)).toEqual(HEADINGS.slice(0, -1));
  await page.setViewportSize({ width: 1920, height: 900 });
  await expect.poll(() => headings(page)).toEqual(HEADINGS);
  expect(await fieldsOf(page)).toEqual(HEADINGS);
  await page.setViewportSize({ width: 1100, height: 900 });
  await expect
    .poll(async () => (await headings(page)).length)
    .toBeLessThan(HEADINGS.length - 1);
  expect(await hidden(page)).toEqual([]);
  // Unfolded, the row has all of them.
  await page.getByRole('button', { name: /^Person 1(,|$)/ }).click();
  expect((await fieldsOf(page)).sort()).toEqual([...HEADINGS].sort());
  expect(await hidden(page)).toEqual([]);
});

test('an unfolded row is still one row of a table to a screen reader', async ({
  page,
}) => {
  await open(page, 'stakeholder-map', 1280);
  const number = page.getByRole('button', { name: /^Person 1(,|$)/ });
  // What waits with words in it is in the name of the number.
  await expect(number).toHaveAccessibleName('Person 1, What you found');
  await number.click();
  await expect(number).toHaveAccessibleName('Person 1');
  await expect(number).toHaveAttribute('aria-expanded', 'true');
  await expect(people(page).getByRole('row')).toHaveCount(13);
  await expect(
    people(page).getByRole('row').nth(1).getByRole('rowheader'),
  ).toHaveCount(1);
  const names = people(page).getByRole('columnheader');
  for (const [at, heading] of ['Number', ...HEADINGS.slice(0, -1)].entries()) {
    await expect(names.nth(at)).toHaveAccessibleName(heading);
  }
});

test('Tab goes through the line from left to right, then to what waits and Delete', async ({
  page,
}) => {
  await open(page, 'stakeholder-map', 1280);
  await page.getByRole('button', { name: /^Person 1(,|$)/ }).click();
  const places = [];
  for (const heading of [...HEADINGS, 'Delete', 'Close']) {
    await page.keyboard.press('Tab');
    const focused = page.locator(':focus');
    await expect(focused).toHaveAccessibleName(
      ['Delete', 'Close'].includes(heading)
        ? `${heading} person 1`
        : `${heading}, person 1`,
    );
    const { x, y } = await focused.boundingBox();
    places.push({ x, y });
  }
  const line = places.slice(0, HEADINGS.length - 1).map(({ x }) => x);
  expect(line).toEqual([...line].sort((a, b) => a - b));
  const [found, remove] = places.slice(HEADINGS.length - 1);
  expect(found.y).toBeGreaterThan(places[0].y);
  expect(remove.y).toBeGreaterThan(found.y);
});

test('Enter never goes to a field behind the line at the bottom', async ({
  page,
}) => {
  for (const width of [1280, 390]) {
    await page.setViewportSize({ width, height: 700 });
    await page.goto('/tools/stakeholder-map/sample');
    if (width < 700) await items(page).first().click();
    const number = page.getByRole('button', { name: /^Person 1(,|$)/ });
    if (width < 700) await number.click();
    await page
      .getByRole('textbox', { name: 'Person, person 1', exact: true })
      .focus();
    for (let left = 15; left > 0; left -= 1) {
      await page.keyboard.press('Enter');
      const [end, top] = await page.evaluate(() => [
        document.activeElement.getBoundingClientRect().bottom,
        document.querySelector('[data-next]').getBoundingClientRect().top,
      ]);
      expect(end).toBeLessThanOrEqual(top);
    }
  }
});

// Whether the headings above the rows show, or are only read out.
const expectHeadings = (page, isShown) =>
  expect
    .poll(() =>
      page
        .locator('[data-row-heads] > div')
        .first()
        .evaluate((one) => one.offsetHeight > 1),
    )
    .toBe(isShown);

test('turning a phone keeps the field that is being typed in', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/tools/traceability-matrix/sample');
  await items(page).first().click();
  await page.getByRole('button', { name: /^Requirement 1(,|$)/ }).click();
  const field = page.getByRole('textbox', {
    name: 'Reference, requirement 1',
    exact: true,
  });
  // It only changes when the visitor leaves it, so its text is nowhere else yet.
  await field.fill('NEW-1');
  // A sign that the table is drawn for the new width.
  await page.setViewportSize({ width: 844, height: 390 });
  await expectHeadings(page, true);
  await expect(field).toBeFocused();
  await expect(field).toHaveValue('NEW-1');
  await page.setViewportSize({ width: 390, height: 844 });
  await expectHeadings(page, false);
  await expect(field).toBeFocused();
  await expect(field).toHaveValue('NEW-1');

  // The other way, from a row that was never unfolded.
  await page.setViewportSize({ width: 844, height: 390 });
  await expectHeadings(page, true);
  const second = page.getByRole('textbox', {
    name: 'Reference, requirement 2',
    exact: true,
  });
  await second.evaluate((one) => one.focus());
  await page.keyboard.press('End');
  await page.keyboard.type('-B');
  const typed = await second.inputValue();
  await page.setViewportSize({ width: 390, height: 844 });
  await expectHeadings(page, false);
  await expect(second).toBeFocused();
  await expect(second).toHaveValue(typed);
});

test('turning a phone leaves the cursor in the title, also after a new row', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/tools/risk-log/sample');
  await items(page).first().click();
  await page.getByRole('button', { name: 'Add a risk', exact: true }).click();
  await page.keyboard.type('Rain');
  const title = page.getByRole('textbox', { name: 'Name of the log' });
  await title.focus();
  for (const [width, height] of [
    [844, 390],
    [390, 844],
  ]) {
    await page.setViewportSize({ width, height });
    await expectHeadings(page, width >= 700);
    await expect(title).toBeFocused();
  }
});

test('a closed row on a phone says what tells it apart', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  for (const [tool, words, more] of [
    // "Place" comes first there, and is what the number of the row says already.
    ['process-map', 'Offer another date', 'Front counter'],
    ['table-diagram', 'joined_on', 'customers'],
    ['test-case-generator', 'the booking is confirmed', 'hours: 1'],
    ['business-case', 'Building it', 'Likely: 18000'],
  ]) {
    await page.goto(`/tools/${tool}/sample`);
    await items(page).first().click();
    await expect(
      page.locator('[data-row]').filter({ hasText: words }).filter({
        hasText: more,
      }),
    ).not.toHaveCount(0);
  }
});

test('a double tap on "Delete" deletes one row', async ({
  browser,
  browserName,
  baseURL,
}) => {
  test.skip(browserName === 'firefox', 'It has no phones in Playwright');
  const context = await browser.newContext({
    baseURL,
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });
  const page = await context.newPage();
  await page.goto('/tools/risk-log/sample');
  await items(page).first().click();
  // Risk 2 is open too, so its "Delete" takes the place of the first one.
  for (const number of [2, 1]) {
    await page
      .getByRole('button', { name: new RegExp(`^Risk ${number}(,|$)`) })
      .click();
  }
  const remove = page.getByRole('button', { name: 'Delete risk 1' });
  await remove.scrollIntoViewIfNeeded();
  const { x, y, width, height } = await remove.boundingBox();
  for (let left = 2; left > 0; left -= 1) {
    await page.touchscreen.tap(x + width / 2, y + height / 2);
  }
  await expect(page.locator('[data-row]')).toHaveCount(3);
  await context.close();
});

test('a press on "Close" is not missed when a field of the row goes', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/tools/csv-masker/sample');
  await items(page).first().click();
  const number = page.getByRole('button', { name: /^Column 5(,|$)/ });
  await number.click();
  const named = (name) => page.locator(`[aria-label="${name}, column 5"]`);
  await named('What to do with it').selectOption({ label: 'Mask' });
  // It stays while it has text, and goes once it is empty and left.
  await named('Why it can stay').fill('');
  await expect(named('Why it can stay')).toBeVisible();
  const close = page.getByRole('button', { name: 'Close column 5' });
  await close.scrollIntoViewIfNeeded();
  const { x, y, width, height } = await close.boundingBox();
  await page.mouse.move(x + width / 2, y + height / 2);
  await page.mouse.down();
  await page.mouse.up();
  await expect(number).toHaveAttribute('aria-expanded', 'false');
});
