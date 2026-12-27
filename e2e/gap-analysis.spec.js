import { sheet } from '../src/tools/gap-analysis/logic.js';
import { typeChoice } from './keyboard.js';
import {
  callout,
  choice,
  copied,
  extraWidth,
  press,
  toolFor,
} from './sheet.js';
import { expect, test } from './test.js';

// Every criterion in specs/gap-analysis.md has a test here. What works the same in
// every tool of this kind is checked by sheet.js.

// The example under "Exports" in the spec.
const GOOD = `## Visitors at the front desk

| Part of the work | How it works now | How it should work | How you know | The gap | What to do | What closes it | Who owns it | Reason | Found |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Signing in | Visitors write their name in a book | The guard can see who is inside | Two mornings at the desk | In a fire, nobody knows who is inside | Close it | Visitors sign in on a tablet, and the guard has the list | Front desk |  |  |
| Badges | Visitors have no badge | Everyone can see who is a visitor | Two mornings at the desk | Staff can't tell visitors from new people | Leave it |  |  | Someone always walks with a visitor |  |
`;

const tool = toolFor(sheet, {
  id: 'gap-analysis',
  titleLabel: 'Name of the gap analysis',
  status: 'Add a part',
  statuses: [
    'Add a part',
    'Name every part',
    'Say how it works now',
    'Say how you know',
    'Say how it should work',
    'Find the difference',
    'Name the gap',
    'Name the problem',
    'Decide what to do',
    'Say what closes it',
    'Say who owns it',
    'Say why you leave it',
    'Ready',
  ],
  table: 'parts',
  label: 'Part of the work',
  other: { part: 'source', value: 'Two mornings at the desk' },
  good: { title: 'Visitors at the front desk', text: GOOD },
  csv: {
    name: 'gap-analyses.csv',
    header:
      'gap analysis,row,part of the work,how it works now,how it should work,how you know,the gap,what to do,what closes it,who owns it,reason,found,missing,gap analysis number',
    items: [
      {
        title: 'Shop',
        rows: [
          {
            area: 'Signing in',
            now: 'Visitors sign a book',
            wanted: 'The visitors should sign a book.',
            source: 'Two mornings, at the desk',
            gap: 'Buy a booking app',
            plan: 'close',
            owner: '007',
          },
          { area: 'Badges' },
        ],
      },
    ],
    lines: [
      'Nothing in it,,,,,,,,,,,,Add a part,1',
      `Shop,1,Signing in,Visitors sign a book,The visitors should sign a book.,"Two mornings, at the desk",Buy a booking app,Close it,,'007,,"""Now"" and ""should"" say the same; Sounds like a solution: ""Buy""",Say how it works now,2`,
      'Shop,2,Badges,,,,,,,,,,Say how it works now,2',
    ],
  },
  skill: 'write-gap-analysis',
  // The spec has the rules, not the exact words. SKILL.md has to use these.
  mustSay: [
    'Never make up how the work goes now',
    'how I know it',
    'not as a product',
    'is a real answer',
  ],
  example: { title: 'Visitors at the front desk', detail: '2 parts.' },
  stops: [
    ...[1, 2].flatMap((number) => [
      `Part of the work, part ${number}`,
      `How it works now, part ${number}`,
      `How it should work, part ${number}`,
      `How you know, part ${number}`,
      `The gap, part ${number}`,
      `What to do, part ${number}`,
      `What closes it, part ${number}`,
      `Who owns it, part ${number}`,
      `Reason, part ${number}`,
      `Delete part ${number}`,
    ]),
    'Add a part',
    'Add several at once',
    'What was found',
    'The summary',
    'Copy summary',
    'Copy as plain text',
  ],
  absent: ['What closes it, part 2'],
  heading: 'How does it work now, and how should it?',
  text: 'Take the work one part at a time. Write what happens now and what should happen, then name what goes wrong because of the difference. The tool flags a "now" with no source, a gap that\'s really a solution, and a gap with no owner.',
  samples: 15,
});
const { check } = tool;

test('AC-1: the first gap analysis is made, open, and ready for its title', ({
  page,
}) => check.first(page));

test('AC-2: a new gap analysis goes to the top', ({ page }) =>
  check.newOnTop(page));

test('AC-3: a deleted gap analysis comes back in its place', ({ page }) =>
  check.deleteItem(page));

test('AC-4: a copy is on top, and changes on its own', ({ page }) =>
  check.duplicate(page));

test('AC-5: a title stops at 80 characters, and is never empty', ({ page }) =>
  check.title(page));

test('AC-6: a new part is at the end, ready to type in', ({ page }) =>
  check.addRow(page));

test('AC-7: a deleted part comes back in its place', ({ page }) =>
  check.deleteRow(page));

test('AC-8: rows from a spreadsheet are added at once, and Undo takes them away', ({
  page,
}) => check.addSeveral(page));

test('AC-9: a pasted row that does not fit is named, and nothing is added', ({
  page,
}) => check.badSeveral(page));

test('AC-10: a gap analysis with 100 parts is full, and says so', ({ page }) =>
  check.full(page));

const NOT_AI = `This check compares words. It isn't AI. It can miss things, and it can be wrong. If it flags something that's right as it is, write why under "Reason".`;
const NOTHING =
  'Nothing was flagged. Now show "How it works now" to someone who does the work, and ask if it\'s right.';
const SAME_LINE = '"Now" and "should" say the same. What\'s the difference?';
const solution = (words) =>
  `Sounds like a solution: "${words}". What goes wrong today without it?`;
const REASON = 'The fire service asked for it';
const NOW = 'How it works now';
const SHOULD = 'How it should work';
const SIGN = {
  area: 'Signing in',
  now: 'Visitors write their name in a book',
  source: 'Two mornings at the desk',
  wanted: 'The guard can see who is inside',
  gap: 'In a fire, nobody knows who is inside',
  plan: 'close',
  fix: 'Visitors sign in on a tablet',
  owner: 'Front desk',
};
const BADGE = {
  area: 'Badges',
  now: 'Visitors have no badge',
  source: 'Two mornings at the desk',
  wanted: 'Everyone can see who is a visitor',
  gap: "Staff can't tell visitors from new people",
  plan: 'leave',
  reason: 'Someone always walks with them',
};
const SAME = {
  now: 'Visitors sign a book',
  wanted: 'The visitors should sign a book.',
};

const startParts = (page, ...rows) =>
  tool.start(page, [{ title: 'Mine', rows }]);
async function type(page, number, label, text) {
  await tool.cell(page, number, label).fill(text);
  await tool.cell(page, number, label).press('Tab');
}
const plan = (page, number) => choice(page, `What to do, part ${number}`);
const decide = (page, number, label) =>
  plan(page, number).selectOption({ label });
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
// How the parts of a line are set apart is not in the spec, so spaces do not count.
const packed = (text) => text.replace(/\s+/g, '');
// All that the list says: [[number, name, ...lines]].
const expectFound = (page, all) =>
  expect
    .poll(async () => {
      const texts = await page
        .getByRole('list', { name: 'Parts with something found' })
        .getByRole('listitem')
        .allTextContents();
      return texts.map((text) =>
        packed(text).replace(/^(?:Part)?(\d+)[.:]?/, '$1'),
      );
    })
    .toEqual(all.map((parts) => packed(parts.join(''))));

const theSummary = (page) =>
  page.getByRole('region', { name: 'The summary', exact: true });
// These lines are there, right after each other.
const expectSummary = (page, lines) =>
  expect
    .poll(async () => packed((await theSummary(page).textContent()) ?? ''))
    .toContain(packed(lines.join('')));

test('AC-11: a part with only spaces for a name is gone to', async ({
  page,
}) => {
  await startParts(page, SIGN, { ...BADGE, area: '   ' });
  await expectCallout(
    page,
    'Part 2 has no name. Which part of the work is it?',
  );
  await expectStatus(page, 'Name every part');
  await press(page, 'Go to part 2');
  await expect(tool.cell(page, 2)).toBeFocused();
  await type(page, 2, 'Part of the work', 'Badges');
  await expectReady(page);
});

test('AC-12, AC-13: a part needs now, then how you know it, then should', async ({
  page,
}) => {
  await startParts(page, { area: 'Signing in' });
  await expectCallout(page, 'How does "Signing in" work now?');
  await expectStatus(page, 'Say how it works now');
  await press(page, 'Go to part 1');
  await expect(tool.cell(page, 1, NOW)).toBeFocused();
  await type(page, 1, NOW, SIGN.now);
  await expectCallout(
    page,
    'How do you know that "Signing in" works like this now? Did you see it, or did someone tell you?',
  );
  await expectStatus(page, 'Say how you know');
  await press(page, 'Go to part 1');
  await expect(tool.cell(page, 1, 'How you know')).toBeFocused();
  await type(page, 1, 'How you know', SIGN.source);
  await expectCallout(page, 'How should "Signing in" work?');
  await expectStatus(page, 'Say how it should work');
  await press(page, 'Go to part 1');
  await expect(tool.cell(page, 1, SHOULD)).toBeFocused();
});

test('AC-14: now and should that say the same are flagged', async ({
  page,
}) => {
  await startParts(page, SIGN, { ...BADGE, ...SAME, reason: '' });
  await expectCallout(
    page,
    '"Badges" has the same text for now and for should. What\'s the difference? If there isn\'t one, choose "There is no gap".',
  );
  await expectStatus(page, 'Find the difference');
  await press(page, 'Go to part 2');
  await expect(tool.cell(page, 2, SHOULD)).toBeFocused();
});

test('AC-15: with "There is no gap" nothing is flagged, and no gap is asked for', async ({
  page,
}) => {
  await startParts(page, {
    area: 'Signing in',
    ...SAME,
    source: SIGN.source,
  });
  await expectStatus(page, 'Find the difference');
  await decide(page, 1, 'There is no gap');
  await expect(
    whatWasFound(page).getByText(NOTHING, { exact: true }),
  ).toBeVisible();
  await expectReady(page);
});

test('AC-16, AC-19: a part needs a gap, and then a decision', async ({
  page,
}) => {
  await startParts(page, { ...SIGN, gap: '', plan: '' });
  await expectCallout(
    page,
    'What goes wrong with "Signing in" because of the difference?',
  );
  await expectStatus(page, 'Name the gap');
  await press(page, 'Go to part 1');
  await expect(tool.cell(page, 1, 'The gap')).toBeFocused();
  await type(page, 1, 'The gap', SIGN.gap);
  await expectCallout(
    page,
    'Will you close the gap in "Signing in", or leave it?',
  );
  await expectStatus(page, 'Decide what to do');
  await press(page, 'Go to part 1');
  await expect(plan(page, 1)).toBeFocused();
  await expect(plan(page, 1).locator('option')).toHaveText([
    'Choose',
    'Close it',
    'Leave it',
    'There is no gap',
  ]);
  await decide(page, 1, 'Close it');
  await expectReady(page);
  await decide(page, 1, 'Choose');
  await expectStatus(page, 'Decide what to do');
});

test('AC-17, AC-18: a gap that is only a solution is named, and a problem is a gap', async ({
  page,
}) => {
  await startParts(page, { ...SIGN, gap: 'Buy a booking app' });
  await expectCallout(
    page,
    'The gap in "Signing in" sounds like a solution: "Buy". What goes wrong today without it?',
  );
  await expectStatus(page, 'Name the problem');
  await press(page, 'Go to part 1');
  await expect(tool.cell(page, 1, 'The gap')).toBeFocused();
  await type(page, 1, 'The gap', 'There is no booking app');
  // The spec does not say whether "There is" is part of the words.
  await expect(callout(page)).toContainText(
    /The gap in "Signing in" sounds like a solution: "(There is )?no booking app"\. What goes wrong today without it\?/,
  );
  await expectStatus(page, 'Name the problem');
  await type(page, 1, 'The gap', 'Two people book the same room');
  await expectReady(page);
});

test('AC-20: a gap to close needs what closes it, and then an owner', async ({
  page,
}) => {
  await startParts(page, { ...SIGN, fix: '', owner: '' });
  await expectCallout(page, 'What will close the gap in "Signing in"?');
  await expectStatus(page, 'Say what closes it');
  await press(page, 'Go to part 1');
  await expect(tool.cell(page, 1, 'What closes it')).toBeFocused();
  await type(page, 1, 'What closes it', SIGN.fix);
  await expectCallout(
    page,
    'Who will make sure the gap in "Signing in" gets closed?',
  );
  await expectStatus(page, 'Say who owns it');
  await press(page, 'Go to part 1');
  await expect(tool.cell(page, 1, 'Who owns it')).toBeFocused();
  await type(page, 1, 'Who owns it', SIGN.owner);
  await expectReady(page);
});

test('AC-21: a gap can stay with a reason', async ({ page }) => {
  await startParts(page, SIGN, { ...BADGE, reason: '' });
  await expectCallout(page, 'Why are you leaving the gap in "Badges"?');
  await expectStatus(page, 'Say why you leave it');
  await press(page, 'Go to part 2');
  await expect(tool.cell(page, 2, 'Reason')).toBeFocused();
  await type(page, 2, 'Reason', '   ');
  await expectStatus(page, 'Say why you leave it');
  await type(page, 2, 'Reason', BADGE.reason);
  await expectReady(page);
});

test('AC-22, AC-23: a finding has its line, and with a reason it still shows but no longer counts', async ({
  page,
}) => {
  const both = { ...SIGN, ...SAME, gap: 'Buy a booking app' };
  await startParts(page, BADGE, both, {
    ...SIGN,
    area: 'Mail',
    gap: 'The mail room needs a booking app',
  });
  await expectCounts(page, ['3 parts', '2 to close', '2 to change']);
  const mail = [3, 'Mail', solution('needs a booking app')];
  await expectFound(page, [
    [2, 'Signing in', SAME_LINE, solution('Buy')],
    mail,
  ]);
  await type(page, 2, 'Reason', REASON);
  await expectCounts(page, ['3 parts', '2 to close', '1 to change']);
  await expectFound(page, [
    [2, 'Signing in', SAME_LINE, solution('Buy'), `Kept: ${REASON}`],
    mail,
  ]);
  await type(page, 3, 'Reason', REASON);
  await expectReady(page);
});

test('AC-24: when nothing is found it says so, and always that it is not AI', async ({
  page,
}) => {
  const part = whatWasFound(page);
  await startParts(page, { ...SIGN, area: '   ' });
  await expect(tool.cell(page, 1)).toBeVisible();
  await expect(part).toHaveCount(0);
  await expect(theSummary(page)).toHaveCount(0);

  await type(page, 1, 'Part of the work', 'Signing in');
  await expect(part.getByText(NOTHING, { exact: true })).toBeVisible();
  await expect(part.getByText(NOT_AI, { exact: true })).toBeVisible();

  await type(page, 1, 'The gap', 'Buy a booking app');
  await expectFound(page, [[1, 'Signing in', solution('Buy')]]);
  await expect(part.getByText(NOTHING, { exact: true })).toHaveCount(0);
  await expect(part.getByText(NOT_AI, { exact: true })).toBeVisible();
});

const SIGN_LINE =
  'Signing in: In a fire, nobody knows who is inside. What closes it: Visitors sign in on a tablet. Owner: Front desk.';
const BADGE_LINE =
  "Badges: Staff can't tell visitors from new people. Why: Someone always walks with them.";
const PARKING = { area: 'Parking', gap: 'The gate stays shut' };
const PARKING_LINE = 'Parking: The gate stays shut.';

test('AC-25: the summary has each part under what was decided', async ({
  page,
}) => {
  await startParts(page, { area: 'Lunch', plan: 'none' }, PARKING, BADGE, SIGN);
  for (const name of [
    'Gaps to close',
    'Gaps to leave',
    'Not decided yet',
    'No gap',
  ]) {
    await expect(
      theSummary(page).getByRole('heading', { name, exact: true }),
    ).toBeVisible();
  }
  await expectSummary(page, [
    'Gaps to close',
    SIGN_LINE,
    'Gaps to leave',
    BADGE_LINE,
    'Not decided yet',
    PARKING_LINE,
    'No gap',
    'Lunch',
  ]);
  await decide(page, 1, 'Leave it');
  await expect(
    theSummary(page).getByRole('heading', { name: 'No gap', exact: true }),
  ).toHaveCount(0);
});

test('AC-26: what is empty is not in the summary, nor the words in front of it', async ({
  page,
}) => {
  await startParts(
    page,
    { ...SIGN, fix: '', owner: '  ' },
    { ...BADGE, reason: '' },
    { gap: 'Nobody named this one' },
  );
  await expectSummary(page, [
    'Gaps to close',
    'Signing in: In a fire, nobody knows who is inside.',
    'Gaps to leave',
    "Badges: Staff can't tell visitors from new people.",
  ]);
  for (const words of [
    'What closes it',
    'Owner:',
    'Why:',
    'Not decided yet',
    'Nobody named this one',
  ]) {
    await expect(theSummary(page)).not.toContainText(words);
  }
});

test('AC-27: the summary is copied as Markdown, and without marks', async ({
  page,
}) => {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await startParts(page, PARKING, BADGE, SIGN);
  // Empty lines make no difference to what it says.
  const linesIn = (text) =>
    text
      .split('\n')
      .map((line) => line.trimEnd())
      .filter(Boolean);
  expect(linesIn(await copied(page, 'Copy summary'))).toEqual([
    '# Mine',
    '## Gaps to close',
    `- ${SIGN_LINE}`,
    '## Gaps to leave',
    `- ${BADGE_LINE}`,
    '## Not decided yet',
    `- ${PARKING_LINE}`,
  ]);
  // The spec does not say whether a dash or a colon is a mark.
  const plain = linesIn(await copied(page, 'Copy as plain text'));
  expect(
    plain.map((line) => line.replace(/^- /, '').replace(/:$/, '')),
  ).toEqual([
    'Mine',
    'Gaps to close',
    SIGN_LINE,
    'Gaps to leave',
    BADGE_LINE,
    'Not decided yet',
    PARKING_LINE,
  ]);
});

test('AC-28: with everything filled in it is ready, with nothing to change', async ({
  page,
}) => {
  await startParts(page, SIGN, { ...BADGE, source: '' });
  await expectCounts(page, ['2 parts', '1 to close', '1 to change']);
  await type(page, 2, 'How you know', BADGE.source);
  await expectCounts(page, ['2 parts', '1 to close', '0 to change']);
  await expectReady(page);
});

test('R7: what closes a gap stays when it is left after all', async ({
  page,
}) => {
  await startParts(page, { ...SIGN, reason: REASON });
  await decide(page, 1, 'Leave it');
  await expectReady(page);
  await decide(page, 1, 'Close it');
  await expect(tool.cell(page, 1, 'What closes it')).toHaveValue(SIGN.fix);
  await expect(tool.cell(page, 1, 'Who owns it')).toHaveValue(SIGN.owner);
});

test('AC-54: what to do can be chosen by keyboard', async ({ page }) => {
  await startParts(page, { ...BADGE, plan: '' });
  await plan(page, 1).focus();
  await typeChoice(page, 'Leave');
  await page.keyboard.press('Tab');
  await expect(plan(page, 1).locator('option:checked')).toHaveText('Leave it');
  await expectReady(page);
});

test('AC-56: long words in what was found and the summary do not widen the page', async ({
  page,
}) => {
  const long = 'x'.repeat(200);
  const name = 'x'.repeat(80);
  await startParts(
    page,
    {
      ...SIGN,
      area: name,
      // 4 + 196 = 200.
      gap: `Buy ${'x'.repeat(196)}`,
      fix: long,
      owner: name,
      reason: long,
    },
    { ...BADGE, area: name, gap: long, reason: long },
  );
  await expect(whatWasFound(page)).toContainText(`Kept: ${long}`);
  await expect(theSummary(page)).toContainText(long);
  expect(await extraWidth(page)).toBeLessThanOrEqual(0);
});

test('AC-29: a refresh keeps the work and the open gap analysis', ({ page }) =>
  check.refresh(page));

test('AC-30: a failed save says so and keeps the work', ({ page }) =>
  check.failedSave(page));

test('AC-31: in two tabs, either version can be kept', ({ page }) =>
  check.twoTabs(page));

test('AC-32: work that cannot be read is kept until "Start again"', ({
  page,
}) => check.damaged(page));

test('AC-33: a ready gap analysis is copied as Markdown', ({ page }) =>
  check.markdown(page));

test('AC-34: the CSV has a row for each part', ({ page }) => check.csv(page));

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

test('AC-47: Undo of an import goes away once an imported gap analysis is changed', ({
  page,
}) => check.undoGone(page));

test('AC-48: the copy and the skill hold the same text', ({ page }) =>
  check.copySkill(page));

test('AC-49: none of my text is in the instructions', ({ page }) =>
  check.noWorkInSkill(page));

test('AC-50: the instructions pasted into Import give one ready gap analysis', ({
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

test('AC-55: a gap analysis is made, copied and deleted by keyboard alone', ({
  page,
}) => check.keyboard(page));

test('AC-56: the page does not scroll sideways, also with long words', ({
  page,
}) => check.narrow(page));

test('AC-57: the samples show every status', ({ page }) => check.samples(page));

test('AC-58: changing a sample leaves my own gap analyses alone', ({ page }) =>
  check.ownApart(page));
