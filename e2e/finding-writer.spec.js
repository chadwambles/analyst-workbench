import { sheet } from '../src/tools/finding-writer/logic.js';
import { callout, choice, copied, field, press, toolFor } from './sheet.js';
import { expect, test } from './test.js';

// Every criterion in specs/finding-writer.md has a test here. What works the same
// in every tool of this kind is checked by sheet.js.

// The example under "Exports" in the spec.
const GOOD = `## Free returns

- **Claim:** Orders with a free return come back twice as often
- **How you know:** Numbers we already had
- **What it can't tell you:** Only online orders. In March there was also a sale
- **Why it matters:** Each return costs us $9
- **What to do:** Try a $3 fee in one state for a month

| What you saw | Source |
| --- | --- |
| 18 percent of orders with a free return came back | Return list, January to March |
| 9 percent of the other orders came back | Return list, January to March |
`;

const tool = toolFor(sheet, {
  id: 'finding-writer',
  titleLabel: 'Name of the finding',
  status: 'Write the claim',
  statuses: [
    'Write the claim',
    'Say how you know',
    'Say only what you saw',
    'Say it less strongly',
    'Put a number in it',
    'Add a fact',
    'Write every fact',
    'Name the source',
    "Say what it can't tell",
    'Say why it matters',
    'Say what to do',
    'Ready',
  ],
  table: 'facts',
  label: 'What you saw',
  other: { part: 'source', value: 'Return list' },
  good: { title: 'Free returns', text: GOOD },
  csv: {
    name: 'findings.csv',
    header:
      "finding,claim,how you know,what it can't tell you,why it matters,what to do,why the claim can stay as it is,row,what you saw,source,found,missing,finding number",
    items: [
      {
        title: 'Shop',
        claim: 'Free returns caused 20 more returns',
        how: 'numbers',
        limits: 'Only online orders, not the stores',
        matters: 'Each return costs us $9',
        next: 'Try a $3 fee',
        rows: [
          { text: 'Many came back', source: 'Return list, March' },
          { text: 'Few others did', source: '007' },
        ],
      },
    ],
    lines: [
      'Nothing in it,,,,,,,,,,,Write the claim,1',
      `Shop,Free returns caused 20 more returns,Numbers we already had,"Only online orders, not the stores",Each return costs us $9,Try a $3 fee,,1,Many came back,"Return list, March","Says why: ""caused""",Say only what you saw,2`,
      `Shop,Free returns caused 20 more returns,Numbers we already had,"Only online orders, not the stores",Each return costs us $9,Try a $3 fee,,2,Few others did,'007,"Says why: ""caused""",Say only what you saw,2`,
    ],
  },
  skill: 'write-finding',
  // The spec has the rules, not the exact words. SKILL.md has to use these.
  mustSay: [
    'Never make up a number, a source or a limit',
    'only after a controlled test',
    "what the data can't tell",
  ],
  // The example under "Exports" in the spec.
  example: { title: 'Free returns', detail: '2 facts.' },
  stops: [
    'Claim',
    'How you know',
    "What it can't tell you",
    'Why it matters',
    'What to do',
    'Why the claim can stay as it is',
    ...[1, 2].flatMap((number) => [
      `What you saw, fact ${number}`,
      `Source, fact ${number}`,
      `Delete fact ${number}`,
    ]),
    'Add a fact',
    'Add several at once',
    'What was found',
    'The finding',
    'Copy finding',
    'Copy as plain text',
  ],
  heading: 'What did you find, and does it hold up?',
  text: 'Write your claim, the facts under it and what the data can\'t tell. The tool flags "caused" when there was no controlled test, a claim with no number, and a finding with no "so what".',
  samples: 14,
});
const { check } = tool;

test('AC-1: the first finding is made, open, and ready for its title', ({
  page,
}) => check.first(page));

test('AC-2: a new finding goes to the top', ({ page }) => check.newOnTop(page));

test('AC-3: a deleted finding comes back in its place', ({ page }) =>
  check.deleteItem(page));

test('AC-4: a copy is on top, and changes on its own', ({ page }) =>
  check.duplicate(page));

test('AC-5: a title stops at 80 characters, and is never empty', ({ page }) =>
  check.title(page));

test('AC-6: a new fact is at the end, ready to type in', ({ page }) =>
  check.addRow(page));

test('AC-7: a deleted fact comes back in its place', ({ page }) =>
  check.deleteRow(page));

test('AC-8: rows from a spreadsheet are added at once, and Undo takes them away', ({
  page,
}) => check.addSeveral(page));

test('AC-9: a pasted row that does not fit is named, and nothing is added', ({
  page,
}) => check.badSeveral(page));

test('AC-10: a finding with 50 facts is full, and says so', ({ page }) =>
  check.full(page));

const NOT_AI =
  'This check looks for certain words. It isn\'t AI. It can miss things, and it can be wrong. If a finding is wrong, write why under "Why the claim can stay as it is".';
const NOTHING =
  'Nothing was flagged in the claim. Before you share it, ask someone who might disagree to read it.';
const REASON = 'The law changed on that day and nothing else did';
const CAUSED = 'Free returns caused 20 more returns';
const CAUSED_LINE =
  'Says why it happened: "caused". Without a controlled test, you only know that the two things happened together.';
const FROM_NUMBERS =
  'Numbers we already had, so this shows what happened, not why';
const FACT = { text: '18 percent came back', source: 'return list, March' };
const DONE = {
  claim: 'Orders with a free return come back twice as often',
  how: 'numbers',
  limits: 'Only online orders',
  matters: 'Each return costs us $9',
  next: 'Try a $3 fee in one state',
};

// A finding with these facts, complete apart from the fields given.
const startFinding = (page, fields = {}, rows = [FACT]) =>
  tool.start(page, [{ title: 'Mine', ...DONE, ...fields, rows }]);
async function settle(box, text) {
  await box.fill(text);
  await box.press('Tab');
}
const type = (page, name, text) => settle(field(page, name), text);
const know = (page, label) =>
  choice(page, 'How you know').selectOption({ label });
const expectCallout = (page, message) =>
  expect(callout(page).getByText(message, { exact: true })).toBeVisible();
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

const whatWasFound = (page) =>
  page.getByRole('region', { name: 'What was found', exact: true });
// The claim and its lines. How they are set apart is not in the spec, so spaces do
// not count.
const expectFound = (page, claim, lines) =>
  expect
    .poll(async () => {
      const texts = await page
        .getByRole('list', { name: 'Things found in the claim', exact: true })
        .getByRole('listitem')
        .allTextContents();
      return texts.map((text) => text.replace(/\s+/g, ''));
    })
    .toEqual([['Claim', claim, ...lines].join('').replace(/\s+/g, '')]);

const theFinding = (page) =>
  page.getByRole('region', { name: 'The finding', exact: true });
const points = (page) => theFinding(page).getByRole('listitem');

test('AC-11: a claim of only spaces is none, and then it asks how you know', async ({
  page,
}) => {
  await startFinding(page, { claim: '   ', how: '' });
  await expectCallout(page, 'What did you find, in one sentence?');
  await expectStatus(page, 'Write the claim');
  await press(page, 'Go to the claim');
  await expect(field(page, 'Claim')).toBeFocused();
  await type(page, 'Claim', DONE.claim);

  await expectCallout(
    page,
    'How do you know this: from a controlled test, from numbers you already had, from what people told you, or from watching it happen?',
  );
  await expectStatus(page, 'Say how you know');
  await press(page, 'Go to "How you know"');
  await expect(choice(page, 'How you know')).toBeFocused();
  await know(page, 'People told us');
  await expectReady(page);
});

test('R7: how you know has four choices and a hint, and can go back to "Choose"', async ({
  page,
}) => {
  await startFinding(page);
  await expect(choice(page, 'How you know').locator('option')).toHaveText([
    'Choose',
    'A controlled test',
    'Numbers we already had',
    'People told us',
    'We watched it happen',
  ]);
  await expect(
    page
      .getByRole('region', { name: 'About this finding', exact: true })
      .getByText(
        'A controlled test means that chance decided who got what, such as an A/B test.',
        { exact: true },
      ),
  ).toBeVisible();
  await know(page, 'Choose');
  await expectStatus(page, 'Say how you know');
});

test('AC-12: "caused" is named when the numbers were already there', async ({
  page,
}) => {
  await startFinding(page, { claim: CAUSED });
  await expectCallout(
    page,
    'The claim says "caused", but this didn\'t come from a controlled test. Something else may be the reason. Say only what you saw.',
  );
  await expectStatus(page, 'Say only what you saw');
  await press(page, 'Go to the claim');
  await expect(field(page, 'Claim')).toBeFocused();
});

test('AC-13: after a controlled test "caused" is fine', async ({ page }) => {
  await startFinding(page, { claim: CAUSED });
  await expectFound(page, CAUSED, [CAUSED_LINE]);
  await know(page, 'A controlled test');
  await expect(
    whatWasFound(page).getByText(NOTHING, { exact: true }),
  ).toBeVisible();
  await expectReady(page);
});

test('AC-14: "increased by 5 percent" is what happened, and "increases" says why', async ({
  page,
}) => {
  await startFinding(page, { claim: 'Sales increased by 5 percent' });
  await expectReady(page);
  await type(page, 'Claim', 'The new page increases sales by 5 percent');
  await expect(callout(page)).toContainText('The claim says "increases"');
  await expectStatus(page, 'Say only what you saw');
});

test('AC-15: "proves" is too strong, also after a controlled test', async ({
  page,
}) => {
  await startFinding(page, {
    claim: 'This proves that 3 in 10 leave',
    how: 'test',
  });
  await expectCallout(
    page,
    'The claim says "proves". One exception would prove you wrong. Say how many, or how often.',
  );
  await expectStatus(page, 'Say it less strongly');
  await press(page, 'Go to the claim');
  await expect(field(page, 'Claim')).toBeFocused();
});

test('AC-16: a claim needs a number, and "half" is one', async ({ page }) => {
  await startFinding(page, { claim: 'People like the new page' });
  await expectCallout(
    page,
    'The claim has no number. How much, how many, or how often?',
  );
  await expectStatus(page, 'Put a number in it');
  await press(page, 'Go to the claim');
  await expect(field(page, 'Claim')).toBeFocused();
  await type(page, 'Claim', 'Half of the people like the new page');
  await expectReady(page);
});

test('AC-17: with a reason the claim can stay, and it still shows', async ({
  page,
}) => {
  await startFinding(page, { claim: CAUSED });
  await type(page, 'Why the claim can stay as it is', '   ');
  await expectStatus(page, 'Say only what you saw');
  await type(page, 'Why the claim can stay as it is', REASON);
  await expectFound(page, CAUSED, [CAUSED_LINE, `Kept: ${REASON}`]);
  await expectReady(page);
});

test('AC-18: a fact needs text, and then a source', async ({ page }) => {
  await startFinding(page, {}, [FACT, {}]);
  await expectCallout(page, 'Fact 2 has no text. What did you see?');
  await expectStatus(page, 'Write every fact');
  await press(page, 'Go to fact 2');
  await expect(tool.cell(page, 2)).toBeFocused();
  await settle(tool.cell(page, 2), '9 percent of the others came back');

  await expectCallout(page, 'Where does fact 2 come from?');
  await expectStatus(page, 'Name the source');
  await press(page, 'Go to fact 2');
  await expect(tool.cell(page, 2, 'Source')).toBeFocused();
  await settle(tool.cell(page, 2, 'Source'), 'Return list');
  await expectReady(page);
});

test('R3: a finding without facts can add one from the callout', async ({
  page,
}) => {
  await startFinding(page, {}, []);
  await expectCallout(page, 'What did you see that makes you say this?');
  await expectStatus(page, 'Add a fact');
  await callout(page)
    .getByRole('button', { name: 'Add a fact', exact: true })
    .click();
  await expect(tool.cell(page, 1)).toBeFocused();
});

test('AC-19: there is always something the data cannot tell', async ({
  page,
}) => {
  const limits = field(page, "What it can't tell you");
  await startFinding(page, { limits: '' });
  await expectCallout(
    page,
    'What can this data not tell you? Think of who is not in it, how long it covers, and what else changed.',
  );
  await expectStatus(page, "Say what it can't tell");
  await press(page, 'Go to "What it can\'t tell you"');
  await expect(limits).toBeFocused();
  await settle(limits, 'None');

  await expectCallout(
    page,
    '"None" can\'t be right. Who is not in the data, how long does it cover, and what else changed?',
  );
  await expectStatus(page, "Say what it can't tell");
  await press(page, 'Go to "What it can\'t tell you"');
  await expect(limits).toBeFocused();
});

test('AC-20: "None of the stores in Ohio are in it" is a limit', async ({
  page,
}) => {
  await startFinding(page, { limits: 'None' });
  await expect(callout(page)).toBeVisible();
  await type(
    page,
    "What it can't tell you",
    'None of the stores in Ohio are in it',
  );
  await expectReady(page);
});

test('AC-21: why it matters is asked for, and then what to do', async ({
  page,
}) => {
  await startFinding(page, { matters: '', next: '' });
  await expectCallout(
    page,
    'So what? What does this change for the people who read it?',
  );
  await expectStatus(page, 'Say why it matters');
  await press(page, 'Go to "Why it matters"');
  await expect(field(page, 'Why it matters')).toBeFocused();
  await type(page, 'Why it matters', DONE.matters);

  await expectCallout(page, 'What should happen now?');
  await expectStatus(page, 'Say what to do');
  await press(page, 'Go to "What to do"');
  await expect(field(page, 'What to do')).toBeFocused();
  await type(page, 'What to do', 'Nothing, we keep it as it is');
  await expectReady(page);
});

test('AC-22: each kind of finding has a line of its own, in order', async ({
  page,
}) => {
  const claim = 'This proves that free returns caused more returns';
  await startFinding(page, { claim });
  await expectFound(page, claim, [
    CAUSED_LINE,
    'Too sure: "proves". One exception would prove you wrong.',
    'No number. How much, how many, or how often?',
  ]);
});

test('AC-23: when nothing is found it says so, and always that it is not AI', async ({
  page,
}) => {
  const part = whatWasFound(page);
  await startFinding(page, { claim: '  ' });
  await expect(tool.cell(page, 1)).toBeVisible();
  await expect(part).toHaveCount(0);

  await type(page, 'Claim', DONE.claim);
  await expect(part.getByText(NOTHING, { exact: true })).toBeVisible();
  await expect(part.getByText(NOT_AI, { exact: true })).toBeVisible();

  await type(page, 'Claim', CAUSED);
  await expectFound(page, CAUSED, [CAUSED_LINE]);
  await expect(part.getByText(NOTHING, { exact: true })).toHaveCount(0);
  await expect(part.getByText(NOT_AI, { exact: true })).toBeVisible();
});

test('AC-24: the finding has its parts in order, and is copied in two ways', async ({
  page,
}) => {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await startFinding(page, {}, [FACT, { text: 'It rained', source: 'Notes' }]);
  const first = '18 percent came back. Source: return list, March.';
  const second = 'It rained. Source: Notes.';
  await expect(points(page)).toHaveText([first, second]);
  await expect(theFinding(page)).toContainText(
    /Mine.*come back twice as often\..*What we saw.*How we know.*Numbers we already had.*What it can't tell you.*Only online orders.*Why it matters.*Each return costs us \$9.*What to do.*Try a \$3 fee in one state/s,
  );
  expect(await copied(page, 'Copy finding')).toBe(`# Mine

${DONE.claim}.

## What we saw

- ${first}
- ${second}

* **How we know:** ${FROM_NUMBERS}
* **What it can't tell you:** ${DONE.limits}
* **Why it matters:** ${DONE.matters}
* **What to do:** ${DONE.next}
`);

  // "Copied." can still be there from the first, so this waits for the text.
  await press(page, 'Copy as plain text');
  await expect.poll(async () => {
    const text = await page.evaluate(() => navigator.clipboard.readText());
    return text.replaceAll('\r\n', '\n').trimEnd();
  }).toBe(`Mine

${DONE.claim}.

What we saw
- ${first}
- ${second}

How we know: ${FROM_NUMBERS}
What it can't tell you: ${DONE.limits}
Why it matters: ${DONE.matters}
What to do: ${DONE.next}`);
});

test('AC-25: what is empty is not in the finding, and neither is the reason', async ({
  page,
}) => {
  await tool.start(page, [
    { title: 'Mine', reason: REASON, rows: [{ source: 'Return list' }] },
  ]);
  await expect(tool.cell(page, 1)).toBeVisible();
  await expect(theFinding(page)).toHaveCount(0);

  await type(page, 'Claim', 'Half came back');
  await expect(
    theFinding(page).getByText('Half came back.', { exact: true }),
  ).toBeVisible();
  for (const words of [
    'What we saw',
    'Source',
    'Return list',
    'How we know',
    "What it can't tell you",
    'Why it matters',
    'What to do',
    REASON,
  ]) {
    await expect(theFinding(page)).not.toContainText(words);
  }
});

test('AC-26: numbers that were already there show what happened, not why', async ({
  page,
}) => {
  await startFinding(page);
  await expect(theFinding(page)).toContainText(FROM_NUMBERS);
  await know(page, 'A controlled test');
  await expect(theFinding(page)).toContainText('A controlled test');
  await expect(theFinding(page)).not.toContainText('and not why');
});

test('AC-27: a complete finding is ready, with nothing to change', async ({
  page,
}) => {
  await startFinding(page, {}, [FACT, { text: 'It rained' }]);
  await expectCounts(page, ['2 facts', '1 to change']);
  await settle(tool.cell(page, 2, 'Source'), 'Notes');
  await expectCounts(page, ['2 facts', '0 to change']);
  await expectReady(page);
});

test('AC-28: a refresh keeps the work and the open finding', ({ page }) =>
  check.refresh(page));

test('AC-29: a failed save says so and keeps the work', ({ page }) =>
  check.failedSave(page));

test('AC-30: in two tabs, either version can be kept', ({ page }) =>
  check.twoTabs(page));

test('AC-31: work that cannot be read is kept until "Start again"', ({
  page,
}) => check.damaged(page));

test('AC-32: a ready finding is copied as Markdown', ({ page }) =>
  check.markdown(page));

test('AC-33: the CSV has a row for each fact', ({ page }) => check.csv(page));

test('AC-34: a comma, a quote and a formula stay text in the CSV', ({ page }) =>
  check.csvCell(page));

test('AC-35: a restore asks first, and cancelling changes nothing', ({
  page,
}) => check.restore(page));

test('AC-36: a file that is not a backup changes nothing', ({ page }) =>
  check.badBackup(page));

test('AC-37: an exported CSV comes back with nothing lost', ({ page }) =>
  check.csvBack(page));

test('AC-38: copied Markdown can be pasted in', ({ page }) =>
  check.markdownBack(page));

test('AC-39: an import adds to the end, and Undo takes it all back', ({
  page,
}) => check.importAdds(page));

test('AC-40: cancelling adds nothing', ({ page }) => check.cancelImport(page));

test('AC-41: a file that cannot be used says why and adds nothing', ({
  page,
}) => check.wrongFile(page));

test('AC-42: one with a problem is named, and the good one is offered', ({
  page,
}) => check.oneBad(page));

test('AC-43: a file saved by Excel, in another order, is read correctly', ({
  page,
}) => check.excelFile(page));

test('AC-44: text with no column of its own is not lost silently', ({ page }) =>
  check.strayText(page));

test('AC-45: a note in pasted text is named', ({ page }) =>
  check.strayNote(page));

test('AC-46: Undo of an import goes away once an imported finding is changed', ({
  page,
}) => check.undoGone(page));

test('AC-47: the copy and the skill hold the same text', ({ page }) =>
  check.copySkill(page));

test('AC-48: none of my text is in the instructions', ({ page }) =>
  check.noWorkInSkill(page));

test('AC-49: the instructions pasted into Import give one ready finding', ({
  page,
}) => check.skillExample(page));

test('AC-50: the instructions say what the agent must not do', ({ page }) =>
  check.skillRules(page));

test('AC-51: a blocked copy says so and selects the text', ({ page }) =>
  check.blockedCopy(page));

test('AC-52: the zip holds one folder with a skill agents accept', ({ page }) =>
  check.zip(page));

test('AC-53: Tab reaches everything in the editor, in order, with a full ring', ({
  page,
}) => check.tabOrder(page));

test('AC-54: a finding is made, copied and deleted by keyboard alone', ({
  page,
}) => check.keyboard(page));

test('AC-55: the page does not scroll sideways, also with long words', ({
  page,
}) => check.narrow(page));

test('AC-56: the samples show every status', ({ page }) => check.samples(page));

test('AC-57: changing a sample leaves my own findings alone', ({ page }) =>
  check.ownApart(page));
