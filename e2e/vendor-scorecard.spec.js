import { sheet } from '../src/tools/vendor-scorecard/logic.js';
import { openItem } from './frame.js';
import { callout, choice, copied, field, press, toolFor } from './sheet.js';
import { expect, test } from './test.js';

// Every criterion in specs/vendor-scorecard.md has a test here. What works the same
// in every tool of this kind is checked by sheet.js.

// The example under "Exports" in the spec.
const GOOD = `## Booking software for the clinic

- **Product 1:** Blue
- **Product 2:** Green
- **When you decided what matters:** Before any score

| Need | How much it matters | Score 1 | Proof 1 | Score 2 | Proof 2 | Score 3 | Proof 3 | Score 4 | Proof 4 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Works without internet for a day | Must have | 3, does it well | Unplugged it on June 3 | 2, does it | Unplugged it on June 4 |  |  |  |  |
| Sends a text the day before | A lot | 3, does it well | Got one on my phone | 1, does part of it | Texts an hour before, not the day before |  |  |  |  |
| Shows two weeks on one screen | A little | 1, does part of it | One week at a time | 3, does it well | Seen in the demo |  |  |  |  |
`;

const tool = toolFor(sheet, {
  id: 'vendor-scorecard',
  titleLabel: 'Name of the scorecard',
  status: 'Add a need',
  statuses: [
    'Add a need',
    'Write every need',
    'Say how much it matters',
    'Name the products',
    'Rename a product',
    'Say when you decided',
    'Look at what matters again',
    'Score every product',
    'Show the proof',
    'Say what decides',
    'Ready',
  ],
  table: 'needs',
  label: 'Need',
  other: { part: 'proof1', value: 'Tried it on June 3' },
  good: { title: 'Booking software for the clinic', text: GOOD },
  csv: {
    name: 'scorecards.csv',
    header:
      'scorecard,product 1,product 2,product 3,product 4,when you decided what matters,why that is fine,what decides,row,need,how much it matters,score 1,proof 1,score 2,proof 2,score 3,proof 3,score 4,proof 4,missing,scorecard number',
    items: [
      {
        title: 'Shop',
        product1: 'Blue',
        product2: '007',
        order: 'after',
        late: 'Checked, twice',
        rows: [
          {
            need: 'Works offline, all day',
            weight: 'must',
            score1: '3',
            proof1: 'Tried it',
            score2: '0',
            proof2: '=1+1',
          },
          { need: 'Exports to Excel', weight: 'low', score1: '1' },
        ],
      },
    ],
    lines: [
      `Nothing in it${','.repeat(19)}Add a need,1`,
      `Shop,Blue,'007,,,After some scores,"Checked, twice",,1,"Works offline, all day",Must have,"3, does it well",Tried it,"0, doesn't do it",'=1+1,,,,,Score every product,2`,
      `Shop,Blue,'007,,,After some scores,"Checked, twice",,2,Exports to Excel,A little,"1, does part of it",,,,,,,,Score every product,2`,
    ],
  },
  skill: 'score-vendors',
  // The spec has the rules, not the exact words. SKILL.md has to use these.
  mustSay: [
    'Never make up a score, a proof or a price',
    'before you ask for scores',
    "can't win on points",
    'Never choose a product for me',
  ],
  // The example under "Exports" in the spec.
  example: { title: 'Booking software for the clinic', detail: '3 needs.' },
  stops: [
    'About this scorecard',
    'Product 1',
    'Product 2',
    'Product 3',
    'When you decided what matters',
    'Why that is fine',
    'What decides',
    ...[1, 2, 3].flatMap((number) => [
      `Need, need ${number}`,
      `How much it matters, need ${number}`,
      `Blue: score, need ${number}`,
      `Blue: proof, need ${number}`,
      `Green: score, need ${number}`,
      `Green: proof, need ${number}`,
      `Delete need ${number}`,
    ]),
    'Add a need',
    'Add several at once',
    'The result',
    'Totals, scrolls',
    'The summary',
    'Copy summary',
    'Copy as plain text',
  ],
  absent: ['Why that is fine', 'What decides'],
  folds: ['About this scorecard'],
  heading: 'Which one should you buy?',
  text: 'List what you need and how much it matters. Then score two to four products, with proof for each score. The tool adds up the points, and flags a score without proof, a product that misses a must-have, and totals that are too close to call.',
  samples: 14,
});
const { check } = tool;

test('AC-1: the first scorecard is made, open, and ready for its title', ({
  page,
}) => check.first(page));

test('AC-2: a new scorecard goes to the top', ({ page }) =>
  check.newOnTop(page));

test('AC-3: a deleted scorecard comes back in its place', ({ page }) =>
  check.deleteItem(page));

test('AC-4: a copy is on top, and changes on its own', ({ page }) =>
  check.duplicate(page));

test('AC-5: a title stops at 80 characters, and is never empty', ({ page }) =>
  check.title(page));

test('AC-6: a new need is at the end, ready to type in', ({ page }) =>
  check.addRow(page));

test('AC-7: a deleted need comes back in its place', ({ page }) =>
  check.deleteRow(page));

test('AC-8: rows from a spreadsheet are added at once, and Undo takes them away', ({
  page,
}) => check.addSeveral(page));

test('AC-9: a pasted row that does not fit is named, and nothing is added', ({
  page,
}) => check.badSeveral(page));

test('AC-10: a scorecard with 60 needs is full, and says so', ({ page }) =>
  check.full(page));

const OFFLINE = {
  need: 'Works offline',
  weight: 'must',
  score1: '3',
  proof1: 'Tried it on June 3',
  score2: '2',
  proof2: 'Tried it on June 4',
};
const EXCEL = { ...OFFLINE, need: 'Exports to Excel', weight: 'high' };
const NAMED = { product1: 'Blue', product2: 'Green', order: 'before' };
const RULE =
  'A total is a percentage of the most a product can get. "Must have" and "A lot" count three times, "Some" twice and "A little" once. Totals that are 5 or less apart count as a tie, which is a rule of thumb. If you can live without a must-have, choose "A lot" instead.';

// A scorecard that is complete apart from what is given.
const startNeeds = (page, rows, fields = {}) =>
  tool.start(page, [{ title: 'Mine', ...NAMED, ...fields, rows }]);
async function settle(box, text) {
  await box.fill(text);
  await box.press('Tab');
}
const type = (page, number, label, text) =>
  settle(tool.cell(page, number, label), text);
const choose = (page, name, label) =>
  choice(page, name).selectOption({ label });
const expectCallout = (page, message) =>
  expect(callout(page).getByText(message, { exact: true })).toBeVisible();
const pressCallout = (page, name) =>
  callout(page).getByRole('button', { name, exact: true }).click();
async function expectStatus(page, status) {
  await tool.showList(page);
  await expect(tool.entries(page)).toHaveText([`Mine${status}`]);
  await tool.open(page, 'Mine');
}
async function expectReady(page) {
  await expect(callout(page)).toHaveCount(0);
  await expectStatus(page, 'Ready');
}
const expectCounts = (page, words) =>
  expect(
    page.getByRole('list', { name: 'Counts' }).getByRole('listitem'),
  ).toHaveText(words);
const region = (page, name) => page.getByRole('region', { name, exact: true });
const theResult = (page) => region(page, 'The result');
const theSummary = (page) => region(page, 'The summary');
// The rows of the table, with its headings first.
const expectTotals = (page, rows) =>
  expect
    .poll(() =>
      page
        .getByRole('table', { name: 'Totals', exact: true })
        .locator('tr')
        .evaluateAll((lines) =>
          lines.map((line) =>
            [...line.querySelectorAll('th, td')].map((cell) =>
              cell.textContent.trim(),
            ),
          ),
        ),
    )
    .toEqual([['Place', 'Product', 'Total', 'Must-haves'], ...rows]);

test('AC-11: a need needs text, and then how much it matters', async ({
  page,
}) => {
  await startNeeds(page, [OFFLINE, { ...EXCEL, need: '   ', weight: '' }]);
  await expectCallout(page, 'Need 2 has no text. What do you need?');
  await expectStatus(page, 'Write every need');
  await pressCallout(page, 'Go to need 2');
  await expect(tool.cell(page, 2)).toBeFocused();
  await type(page, 2, 'Need', 'Exports to Excel');

  await expectCallout(page, 'How much does "Exports to Excel" matter?');
  await expectStatus(page, 'Say how much it matters');
  await pressCallout(page, 'Go to need 2');
  const weight = choice(page, 'How much it matters, need 2');
  await expect(weight).toBeFocused();
  await expect(weight.locator('option')).toContainText([
    'Must have',
    'A lot',
    'Some',
    'A little',
  ]);
  await weight.selectOption({ label: 'A lot' });
  await expectReady(page);
});

test('AC-12: it needs two products, with names that differ', async ({
  page,
}) => {
  await startNeeds(page, [OFFLINE], { product1: '', product2: '' });
  await expectCallout(
    page,
    'Which products are you comparing? You need at least two. Doing nothing can be one of them.',
  );
  await pressCallout(page, 'Go to product 1');
  await expect(field(page, 'Product 1')).toBeFocused();
  await settle(field(page, 'Product 1'), 'Blue');
  await expectStatus(page, 'Name the products');

  await settle(field(page, 'Product 2'), 'Blue');
  await expectCallout(
    page,
    'Two products are called "Blue". Give one of them another name.',
  );
  await expectStatus(page, 'Rename a product');
  await pressCallout(page, 'Go to product 2');
  await expect(field(page, 'Product 2')).toBeFocused();
  await settle(field(page, 'Product 2'), ' BLUE ');
  await expectStatus(page, 'Rename a product');
  await settle(field(page, 'Product 2'), 'Green');
  await expectReady(page);
});

test('AC-13: each product with a name has columns, and the next one can be named', async ({
  page,
}) => {
  await startNeeds(page, [OFFLINE], { product1: '', product2: '' });
  await expect(field(page, 'Product 2')).toBeVisible();
  await expect(field(page, 'Product 3')).toHaveCount(0);
  await settle(field(page, 'Product 1'), 'Blue');
  await settle(field(page, 'Product 2'), 'Green');
  await expect(field(page, 'Product 3')).toBeVisible();
  await expect(field(page, 'Product 4')).toHaveCount(0);
  for (const name of ['Blue', 'Green']) {
    const score = choice(page, `${name}: score, need 1`);
    await expect(score.locator('option')).toContainText([
      "0, doesn't do it",
      '1, does part of it',
      '2, does it',
      '3, does it well',
    ]);
    await expect(tool.cell(page, 1, `${name}: proof`)).toBeVisible();
  }
  // How much it matters, and a score for each of the two.
  await expect(page.getByRole('combobox', { name: /, need 1$/ })).toHaveCount(
    3,
  );

  await settle(field(page, 'Product 3'), 'Red');
  await expect(field(page, 'Product 4')).toBeVisible();
  await expect(choice(page, 'Red: score, need 1')).toBeVisible();
  await expect(tool.cell(page, 1, 'Red: proof')).toBeVisible();
  await expectCallout(page, 'How does Red do on "Works offline"?');
});

test('R7: scores stay on the page when their product loses its name', async ({
  page,
}) => {
  await startNeeds(page, [{ ...OFFLINE, score3: '1', proof3: 'Seen' }]);
  await expect(choice(page, 'Product 3: score, need 1')).toHaveValue('1');
  await expect(tool.cell(page, 1, 'Product 3: proof')).toHaveValue('Seen');
});

test('AC-14: deciding after some scores needs a reason', async ({ page }) => {
  await startNeeds(page, [OFFLINE], { order: '' });
  await expectCallout(
    page,
    'Did you decide what matters before you scored anything, or after?',
  );
  await expectStatus(page, 'Say when you decided');
  await pressCallout(page, 'Go to "When you decided what matters"');
  const order = choice(page, 'When you decided what matters');
  await expect(order).toBeFocused();
  await order.selectOption({ label: 'After some scores' });

  await expectCallout(
    page,
    "You decided what matters after some of the scoring, so the list may favor a product you already liked. Go through it again, then say why it's fine.",
  );
  await expectStatus(page, 'Look at what matters again');
  await pressCallout(page, 'Go to "Why that is fine"');
  await expect(field(page, 'Why that is fine')).toBeFocused();
  await settle(field(page, 'Why that is fine'), '   ');
  await expectStatus(page, 'Look at what matters again');
  await settle(field(page, 'Why that is fine'), 'We went through it again');
  await expectReady(page);
});

test('AC-15: a missing score is named with its product and need', async ({
  page,
}) => {
  await startNeeds(page, [OFFLINE, { ...EXCEL, score2: '' }]);
  await expectCallout(page, 'How does Green do on "Exports to Excel"?');
  await expectStatus(page, 'Score every product');
  await pressCallout(page, 'Go to need 2');
  await expect(choice(page, 'Green: score, need 2')).toBeFocused();
  await choose(page, 'Green: score, need 2', '2, does it');
  await expectReady(page);
});

test('AC-16: a score without proof is gone to', async ({ page }) => {
  await startNeeds(page, [OFFLINE, { ...EXCEL, proof2: '  ' }]);
  await expectCallout(
    page,
    'Green has a score on "Exports to Excel", but no proof. What did you see, and where?',
  );
  await expectStatus(page, 'Show the proof');
  await pressCallout(page, 'Go to need 2');
  await expect(tool.cell(page, 2, 'Green: proof')).toBeFocused();
  await type(page, 2, 'Green: proof', 'The seller said so');
  await expectReady(page);
});

test('AC-17: the example gives 90 and 57, and Blue comes first', async ({
  page,
}) => {
  await tool.startGood(page);
  // Of 21 at most, Blue has 9 + 9 + 1 = 19, and Green 6 + 3 + 3 = 12.
  await expectTotals(page, [
    ['1', 'Blue', '90', 'Has them all'],
    ['2', 'Green', '57', 'Has them all'],
  ]);
  await expect(theResult(page)).toContainText(
    'Blue comes first, 33 ahead of Green.',
  );
  await expect(theResult(page)).toContainText(RULE);
  await expect(theResult(page)).not.toContainText('count yet');
});

test('AC-18: a product without a must-have is not in the ranking', async ({
  page,
}) => {
  // The most is 4 x 9 = 36. Blue: 3 + 27 = 30. Green: 6 + 9 = 15.
  // Red: 9 + 18 = 27.
  const other = { ...EXCEL, score2: '1', score3: '2', proof3: 'Seen it' };
  await startNeeds(
    page,
    [{ ...other, ...OFFLINE, score1: '1', score3: '3' }, other, other, other],
    { product3: 'Red' },
  );
  await expectTotals(page, [
    ['1', 'Red', '75', 'Has them all'],
    ['2', 'Green', '42', 'Has them all'],
    ['Not in the ranking', 'Blue', '83', 'Misses 1: Works offline'],
  ]);
  await expect(theResult(page)).toContainText(
    'Red comes first, 33 ahead of Green.',
  );
  await expectReady(page);
});

test('AC-19: it says so when no product has every must-have', async ({
  page,
}) => {
  await startNeeds(page, [
    { ...OFFLINE, score1: '1', score2: '0' },
    { ...EXCEL, weight: 'must', score1: '0', score2: '3' },
  ]);
  // Of 18 at most, Blue has 3 and Green 9.
  await expectTotals(page, [
    [
      'Not in the ranking',
      'Blue',
      '17',
      'Misses 2: Works offline, Exports to Excel',
    ],
    ['Not in the ranking', 'Green', '50', 'Misses 1: Works offline'],
  ]);
  await expect(theResult(page)).toContainText(
    'No product has every must-have. Look at more products, or ask whether every must-have really is one.',
  );
});

test('AC-20: totals that show as 5 apart are too close, and 6 are not', async ({
  page,
}) => {
  const all = { ...EXCEL, score2: '3' };
  const six = [{ ...all, score2: '2' }, all, all, all, all, all];
  // The most is 6 x 9 + 1 x 6 = 60. Green has 57, which is 95.
  await startNeeds(page, [...six, { ...all, weight: 'medium' }]);
  await expect(theResult(page)).toContainText(
    'Blue has 100 and Green has 95. That is too close to call on points.',
  );
  await expectCallout(
    page,
    'Blue has 100 and Green has 95. That is too close to call on points. What decides?',
  );
  // Now the most is 6 x 9 = 54. Green has 51, which is 94.4.
  await press(page, 'Delete need 7');
  await expect(theResult(page)).toContainText(
    'Blue comes first, 6 ahead of Green.',
  );
  await expectReady(page);
});

test('AC-21: a tie needs something that decides, and stays a tie', async ({
  page,
}) => {
  const TIE = "Blue and Green both have 100. Points can't settle it.";
  await startNeeds(page, [{ ...OFFLINE, score2: '3' }]);
  await expectTotals(page, [
    ['1', 'Blue', '100', 'Has them all'],
    ['1', 'Green', '100', 'Has them all'],
  ]);
  await expect(theResult(page)).toContainText(TIE);
  await expectStatus(page, 'Say what decides');
  await pressCallout(page, 'Go to "What decides"');
  await expect(field(page, 'What decides')).toBeFocused();
  await settle(field(page, 'What decides'), 'Blue has a store nearby');
  await expect(theResult(page)).toContainText(TIE);
  await expect(theSummary(page)).toContainText('Blue has a store nearby');
  await expectReady(page);
});

test('AC-22: a need without every score counts for no product', async ({
  page,
}) => {
  await startNeeds(page, [
    OFFLINE,
    { ...EXCEL, score1: '0', score2: '' },
    { ...EXCEL, weight: '', score1: '0' },
  ]);
  // Only the first counts: 9 of 9, and 6 of 9.
  const totals = [
    ['1', 'Blue', '100', 'Has them all'],
    ['2', 'Green', '67', 'Has them all'],
  ];
  await expectTotals(page, totals);
  await expect(theResult(page)).toContainText(
    "2 needs don't count yet. Say how much each one matters, and score every product on it.",
  );
  await press(page, 'Delete need 3');
  await expect(theResult(page)).toContainText(
    "1 need doesn't count yet. Say how much it matters, and score every product on it.",
  );
  await expectTotals(page, totals);
});

test('R11: there is no result until a need counts', async ({ page }) => {
  await startNeeds(page, [{ ...OFFLINE, score2: '' }]);
  await expect(tool.cell(page, 1)).toBeVisible();
  await expect(theResult(page)).toHaveCount(0);
  await expect(theSummary(page)).toHaveCount(0);
  await choose(page, 'Green: score, need 1', '2, does it');
  await expect(theResult(page)).toBeVisible();
  await expect(theSummary(page)).toBeVisible();
});

test('AC-23: without must-haves nobody fails', async ({ page }) => {
  await startNeeds(page, [{ ...EXCEL, score2: '0' }]);
  await expectTotals(page, [
    ['1', 'Blue', '100', 'None listed'],
    ['2', 'Green', '0', 'None listed'],
  ]);
});

test('AC-24: the only one left in the ranking is named', async ({ page }) => {
  await startNeeds(page, [{ ...OFFLINE, score2: '1' }]);
  await expectTotals(page, [
    ['1', 'Blue', '100', 'Has them all'],
    ['Not in the ranking', 'Green', '33', 'Misses 1: Works offline'],
  ]);
  await expect(theResult(page)).toContainText('Only Blue has every must-have.');
  await expectReady(page);
});

test('AC-25: the summary has the lines, the totals and the weak points', async ({
  page,
}) => {
  await startNeeds(page, [
    { ...OFFLINE, score2: '1', proof2: 'Stops after an hour' },
    { ...EXCEL, score1: '0', proof1: 'No button', score2: '3' },
    { ...EXCEL, need: 'Sends a text', score1: '' },
  ]);
  const summary = theSummary(page);
  for (const words of [
    'Mine',
    'Only Blue has every must-have.',
    "1 need doesn't count yet. Say how much it matters, and score every product on it.",
  ]) {
    await expect(summary).toContainText(words);
  }
  await expect(summary).not.toContainText('rule of thumb');
  for (const name of ['Totals', 'Blue: weak points', 'Green: weak points']) {
    await expect(
      summary.getByRole('heading', { name, exact: true }),
    ).toBeVisible();
  }
  // Of 18 at most, Blue has 9, and Green 3 + 9 = 12.
  await expect(summary.getByRole('listitem')).toHaveText([
    'Blue: 50 of 100. Has every must-have.',
    'Green: 67 of 100. Not in the ranking. Misses: Works offline.',
    "Exports to Excel: 0, doesn't do it. No button.",
    'Works offline: 1, does part of it. Stops after an hour.',
  ]);
});

test('AC-26: a product without a weak point has no heading', async ({
  page,
}) => {
  await startNeeds(page, [OFFLINE, { ...EXCEL, score2: '1' }]);
  await expect(theSummary(page)).toContainText('Green: weak points');
  await expect(theSummary(page)).not.toContainText('Blue: weak points');
  await choose(page, 'Green: score, need 2', '2, does it');
  await expect(theSummary(page)).not.toContainText('weak points');
});

test('AC-27: the summary is copied in two ways', async ({ page }) => {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await tool.startGood(page);
  expect(await copied(page, 'Copy summary'))
    .toBe(`# Booking software for the clinic

Blue comes first, 33 ahead of Green.

## Totals

- Blue: 90 of 100. Has every must-have.
- Green: 57 of 100. Has every must-have.

## Blue: weak points

- Shows two weeks on one screen: 1, does part of it. One week at a time.

## Green: weak points

- Sends a text the day before: 1, does part of it. Texts an hour before, not the day before.
`);
  // "Copied." can still be there from the first, so this waits for the text.
  await press(page, 'Copy as plain text');
  await expect.poll(async () => {
    const text = await page.evaluate(() => navigator.clipboard.readText());
    return text.replaceAll('\r\n', '\n').trimEnd();
  }).toBe(`Booking software for the clinic

Blue comes first, 33 ahead of Green.

Totals
- Blue: 90 of 100. Has every must-have.
- Green: 57 of 100. Has every must-have.

Blue: weak points
- Shows two weeks on one screen: 1, does part of it. One week at a time.

Green: weak points
- Sends a text the day before: 1, does part of it. Texts an hour before, not the day before.`);
});

test('AC-28: a complete scorecard is ready, with nothing to change', async ({
  page,
}) => {
  await startNeeds(page, [OFFLINE, { ...EXCEL, proof1: '' }]);
  await expectCounts(page, ['2 needs', '1 must-have', '1 to change']);
  await type(page, 2, 'Blue: proof', 'Made a file on June 3');
  await expectCounts(page, ['2 needs', '1 must-have', '0 to change']);
  await expectReady(page);
});

test('AC-29: a refresh keeps the work and the open scorecard', ({ page }) =>
  check.refresh(page));

test('AC-30: a failed save says so and keeps the work', ({ page }) =>
  check.failedSave(page));

test('AC-31: in two tabs, either version can be kept', ({ page }) =>
  check.twoTabs(page));

test('AC-32: work that cannot be read is kept until "Start again"', ({
  page,
}) => check.damaged(page));

test('AC-33: a ready scorecard is copied as Markdown', ({ page }) =>
  check.markdown(page));

test('AC-34: the CSV has a row for each need', ({ page }) => check.csv(page));

test('AC-35: a comma, a quote and a formula stay text in the CSV', ({ page }) =>
  check.csvCell(page));

test('AC-36: a restore asks first, and cancelling changes nothing', ({
  page,
}) => check.restore(page));

test('AC-37: a file that is not a backup changes nothing', ({ page }) =>
  check.badBackup(page));

test('AC-38: an exported CSV comes back with nothing lost', ({ page }) =>
  check.csvBack(page));

test('AC-39: copied Markdown can be pasted in', ({ page }) =>
  check.markdownBack(page));

test('AC-40: an import adds to the end, and Undo takes it all back', ({
  page,
}) => check.importAdds(page));

test('AC-41: cancelling adds nothing', ({ page }) => check.cancelImport(page));

test('AC-42: a file that cannot be used says why and adds nothing', ({
  page,
}) => check.wrongFile(page));

test('AC-43: one with a problem is named, and the good one is offered', ({
  page,
}) => check.oneBad(page));

test('AC-44: a file saved by Excel, in another order, is read correctly', ({
  page,
}) => check.excelFile(page));

test('AC-45: text with no column of its own is not lost silently', ({ page }) =>
  check.strayText(page));

test('AC-46: a note in pasted text is named', ({ page }) =>
  check.strayNote(page));

test('AC-47: Undo of an import goes away once an imported scorecard is changed', ({
  page,
}) => check.undoGone(page));

test('AC-48: the copy and the skill hold the same text', ({ page }) =>
  check.copySkill(page));

test('AC-49: none of my text is in the instructions', ({ page }) =>
  check.noWorkInSkill(page));

test('AC-50: the instructions pasted into Import give one ready scorecard', ({
  page,
}) => check.skillExample(page));

test('AC-51: the instructions say what the agent must not do', ({ page }) =>
  check.skillRules(page));

test('AC-52: a blocked copy says so and selects the text', ({ page }) =>
  check.blockedCopy(page));

test('AC-53: the zip holds one folder with a skill agents accept', ({ page }) =>
  check.zip(page));

test('AC-54: Tab reaches everything in the editor, in order, with a full ring', ({
  page,
}) => check.tabOrder(page));

test('AC-55: a scorecard is made, copied and deleted by keyboard alone', ({
  page,
}) => check.keyboard(page));

test('AC-56: the page does not scroll sideways, also with long words', ({
  page,
}) => check.narrow(page));

test('AC-57: the samples show every status', ({ page }) => check.samples(page));

test('AC-58: changing a sample leaves my own scorecards alone', ({ page }) =>
  check.ownApart(page));

test('the callout unfolds "About this scorecard" for a field in it', async ({
  page,
}) => {
  await startNeeds(page, [OFFLINE], { product1: 'Blue', product2: 'Blue' });
  await expectStatus(page, 'Rename a product');
  await page.waitForTimeout(600); // Long enough to be saved.
  await page.reload();
  if (page.viewportSize().width < 700) await openItem(page, 0);
  const fold = page.getByRole('button', { name: 'About this scorecard' });
  await expect(fold).toHaveAttribute('aria-expanded', 'false');
  await pressCallout(page, 'Go to product 2');
  await expect(field(page, 'Product 2')).toBeFocused();
});

test('unfolding "About this scorecard" by keyboard goes to what is missing there', async ({
  page,
}) => {
  await startNeeds(page, [OFFLINE], { product1: 'Blue', product2: 'Red' });
  await page.waitForTimeout(600); // Long enough to be saved.
  await page.reload();
  if (page.viewportSize().width < 700) await openItem(page, 0);
  const fold = page.getByRole('button', { name: 'About this scorecard' });
  await expect(fold).toHaveAttribute('aria-expanded', 'false');
  // Now the two are level, so the folded section has something to ask.
  await choice(page, 'Red: score, need 1').selectOption('3');
  await expectStatus(page, 'Say what decides');
  await fold.press('Enter');
  await expect(field(page, 'What decides')).toBeFocused();
});
