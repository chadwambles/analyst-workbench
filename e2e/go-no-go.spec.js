import { sheet } from '../src/tools/go-no-go/logic.js';
import { callout, choice, copied, field, toolFor } from './sheet.js';
import { expect, test } from './test.js';

// Every criterion in specs/go-no-go.md has a test here. What works the same in
// every tool of this kind is checked by sheet.js.

const GOOD = `## New online store

- **The way back:** Turn the old store back on. It takes 10 minutes
- **When to go back:** More than 5 failed payments in 10 minutes
- **Result:** Ready to decide

| Condition | Kind | State | Owner | Evidence | Waived by | Reason | Counts as |
| --- | --- | --- | --- | --- | --- | --- | --- |
| A test order arrives at the warehouse | Must-have | Done | Warehouse lead | Three test orders on April 28 |  |  | Done |
| Backups are tested | Must-have | Waived | Operations lead |  | The head of sales | The old system keeps its own backups until June | Waived |
| The store works in Spanish | Nice-to-have | Open | Content lead |  |  |  | Open |
`;

const tool = toolFor(sheet, {
  id: 'go-no-go',
  titleLabel: 'Name of the checklist',
  status: 'Add a condition',
  statuses: [
    'Add a condition',
    'Write every condition',
    'Name a must-have',
    'Give every condition an owner',
    'Say who waived it, and why',
    'Show the evidence',
    'Plan the way back',
    'Not ready',
    'Finish the decision',
    'Ready to decide',
    'Decided',
  ],
  table: 'conditions',
  label: 'Condition',
  other: { part: 'evidence', value: 'Report 7' },
  good: { title: 'New online store', text: GOOD },
  csv: {
    name: 'go-no-go.csv',
    header:
      'checklist,the way back,when to go back,go or no-go,decided by,day,why,row,condition,kind,state,owner,evidence,waived by,reason,result,counts as,missing,checklist number',
    items: [
      {
        title: 'Shop',
        back: 'Turn it back, fast',
        decision: 'no',
        by: 'Ana',
        day: 'Monday',
        rows: [
          { text: 'Orders arrive', state: 'done', evidence: '=1+1' },
          { text: 'It works in French', kind: 'nice', owner: 'Ben' },
        ],
      },
    ],
    lines: [
      'Nothing in it,,,,,,,,,,,,,,,,,Add a condition,1',
      `Shop,"Turn it back, fast",,No-go,Ana,Monday,,1,Orders arrive,Must-have,Done,,'=1+1,,,"Decided: no-go. Ana, Monday",Done,,2`,
      'Shop,"Turn it back, fast",,No-go,Ana,Monday,,2,It works in French,Nice-to-have,Open,Ben,,,,"Decided: no-go. Ana, Monday",Open,,2',
    ],
  },
  skill: 'check-go-no-go',
  // The spec has the rules, not the exact words. SKILL.md has to use these.
  mustSay: [
    'Never say go or no-go',
    'Never call something done without evidence',
    'Never waive a must-have without the name of a person and a reason',
  ],
  // The example under "Exports" in the spec.
  example: { title: 'New online store', detail: '3 conditions.' },
  stops: [
    ...[1, 2, 3].flatMap((number) => [
      `Condition, condition ${number}`,
      `Kind, condition ${number}`,
      `State, condition ${number}`,
      `Owner, condition ${number}`,
      `Evidence, condition ${number}`,
      `Waived by, condition ${number}`,
      `Reason, condition ${number}`,
      `Delete condition ${number}`,
    ]),
    'Add a condition',
    'Add several at once',
    'The way back',
    'When to go back',
    'The result',
    'Copy result',
    'Go or no-go',
    'Decided by',
    'Day',
    'Why',
  ],
  absent: [
    'Waived by, condition 1',
    'Reason, condition 1',
    'Waived by, condition 3',
    'Reason, condition 3',
  ],
  heading: 'Are you ready to launch?',
  text: 'List what has to be true, who makes sure of it, and how you know. The tool shows what is still open. Go or no-go is up to you and your team.',
  samples: 13,
});
const { check } = tool;

test('AC-1: the first checklist is made, open, and ready for its title', ({
  page,
}) => check.first(page));

test('AC-2: a new checklist goes to the top', ({ page }) =>
  check.newOnTop(page));

test('AC-3: a deleted checklist comes back in its place', ({ page }) =>
  check.deleteItem(page));

test('AC-4: a copy is on top, and changes on its own', ({ page }) =>
  check.duplicate(page));

test('AC-5: a title stops at 80 characters, and is never empty', ({ page }) =>
  check.title(page));

test('AC-6: a new condition is at the end, ready to type in', ({ page }) =>
  check.addRow(page));

test('AC-7: a deleted condition comes back in its place', ({ page }) =>
  check.deleteRow(page));

test('AC-8: rows from a spreadsheet are added at once, and Undo takes them away', ({
  page,
}) => check.addSeveral(page));

test('AC-9: a pasted row that does not fit is named, and nothing is added', ({
  page,
}) => check.badSeveral(page));

test('AC-10: a checklist with 100 conditions is full, and says so', ({
  page,
}) => check.full(page));

const DONE = { text: 'Orders arrive', state: 'done', evidence: 'Report 7' };
const OPEN = { text: 'Backups are tested' };
const WAIVED = {
  ...OPEN,
  state: 'waived',
  waivedBy: 'Ben',
  reason: 'June is soon enough',
};
const NICE = { text: 'It works in French', kind: 'nice' };
const SIGNED = { by: 'Ana', day: 'May 3, 2027' };
const EARLY = "The decision is go, but this checklist isn't ready yet.";
const PEOPLE = 'The tool shows what is open. You and your team decide.';

// The checklist called "Mine", with a way back and an owner for each condition,
// unless parts or a row say otherwise.
const startLaunch = (page, rows, parts = {}) =>
  tool.start(page, [
    {
      title: 'Mine',
      back: 'Turn it off',
      ...parts,
      rows: rows.map((row) => ({ owner: 'Ana', ...row })),
    },
  ]);
const type = async (page, name, text) => {
  await field(page, name).fill(text);
  await field(page, name).press('Tab');
};
const choose = (page, name, label) =>
  choice(page, name).selectOption({ label });
const expectChoice = (page, name, words) =>
  expect(choice(page, name).locator('option:checked')).toHaveText(words);
const expectCallout = (page, message) =>
  expect(callout(page).getByText(message, { exact: true })).toBeVisible();
// The button in the callout goes to this control.
async function expectGoTo(page, action, control) {
  await callout(page)
    .getByRole('button', { name: action, exact: true })
    .click();
  await expect(control).toBeFocused();
}
async function expectStatus(page, status) {
  await tool.showList(page);
  await expect(tool.entries(page)).toHaveText([`Mine${status}`]);
  await tool.open(page, 'Mine');
}
const expectCounts = (page, words) =>
  expect(
    page.getByRole('list', { name: 'Counts' }).getByRole('listitem'),
  ).toHaveText(words);

const result = (page) =>
  page.getByRole('region', { name: 'The result', exact: true });
// The conditions in the lists of the result, each with its number. That can be
// text or the list's own.
const expectListed = (page, lines) =>
  expect
    .poll(() =>
      result(page)
        .getByRole('listitem')
        .evaluateAll((items) =>
          items.map((item) => {
            const words = item.textContent.trim().replace(/\s+/g, ' ');
            return /^\d+\. /.test(words) ? words : `${item.value}. ${words}`;
          }),
        ),
    )
    .toEqual(lines);

test('AC-11: a new condition is an open must-have', async ({ page }) => {
  await startLaunch(page, []);
  await tool.addRow(page).click();
  await expectChoice(page, 'Kind, condition 1', 'Must-have');
  await expectChoice(page, 'State, condition 1', 'Open');
  await expect(choice(page, 'Kind, condition 1').locator('option')).toHaveText([
    'Must-have',
    'Nice-to-have',
  ]);
  await expect(choice(page, 'State, condition 1').locator('option')).toHaveText(
    ['Open', 'Done', 'Waived'],
  );
  await expectCounts(page, ['1 condition', '1 must-have open', '0 waived']);
});

test('AC-12: only nice-to-haves are not enough', async ({ page }) => {
  await startLaunch(page, [{ ...DONE, kind: 'nice' }, NICE]);
  await expectCallout(
    page,
    'Nothing here is a must-have. Which one would stop the launch?',
  );
  await expectStatus(page, 'Name a must-have');
  await expectGoTo(
    page,
    'Go to condition 1',
    choice(page, 'Kind, condition 1'),
  );
  await choose(page, 'Kind, condition 1', 'Must-have');
  await expectStatus(page, 'Ready to decide');
});

test('AC-13: each condition has an owner', async ({ page }) => {
  await startLaunch(page, [DONE, { ...NICE, owner: ' ' }]);
  await expectCallout(page, 'Who owns "It works in French"?');
  await expectStatus(page, 'Give every condition an owner');
  await expectGoTo(
    page,
    'Go to condition 2',
    field(page, 'Owner, condition 2'),
  );
  await type(page, 'Owner, condition 2', 'Cas');
  await expectStatus(page, 'Ready to decide');
});

test('AC-14: done without evidence counts as open', async ({ page }) => {
  await startLaunch(page, [DONE, { ...OPEN, state: 'done' }]);
  await expectCallout(
    page,
    '"Backups are tested" is marked as done. How do you know?',
  );
  await expectStatus(page, 'Show the evidence');
  await expectCounts(page, ['2 conditions', '1 must-have open', '0 waived']);
  await expect(result(page)).toContainText('Not ready');
  await expect(result(page)).toContainText('Still open');
  await expectListed(page, ['2. Backups are tested (no evidence)']);
  await expectGoTo(
    page,
    'Go to condition 2',
    field(page, 'Evidence, condition 2'),
  );
  await type(page, 'Evidence, condition 2', 'I saw it myself on Monday');
  await expectCounts(page, ['2 conditions', '0 must-haves open', '0 waived']);
  await expectStatus(page, 'Ready to decide');
});

test('AC-15: a nice-to-have never keeps it from being ready', async ({
  page,
}) => {
  await startLaunch(page, [DONE, NICE, { ...NICE, state: 'done' }]);
  await expectStatus(page, 'Ready to decide');
  await expect(callout(page)).toHaveCount(0);
  await expectCounts(page, ['3 conditions', '0 must-haves open', '0 waived']);
  await expect(result(page)).toContainText('Nice-to-haves not done');
  await expectListed(page, ['2. It works in French']);
});

test('AC-16: waived without a name or a reason counts as open', async ({
  page,
}) => {
  await startLaunch(page, [DONE, { ...OPEN, state: 'waived' }]);
  await expectCallout(
    page,
    'Who decided to launch without "Backups are tested"?',
  );
  await expectStatus(page, 'Say who waived it, and why');
  await expectListed(page, ['2. Backups are tested (no name)']);
  await expectGoTo(
    page,
    'Go to condition 2',
    field(page, 'Waived by, condition 2'),
  );
  await type(page, 'Waived by, condition 2', 'Ben');
  await expectCallout(
    page,
    'Why is it OK to launch without "Backups are tested"?',
  );
  await expectStatus(page, 'Say who waived it, and why');
  await expectListed(page, ['2. Backups are tested (no reason)']);
  await expectCounts(page, ['2 conditions', '1 must-have open', '0 waived']);
  await expectGoTo(
    page,
    'Go to condition 2',
    field(page, 'Reason, condition 2'),
  );
});

test('AC-17: waived with a name and a reason is named in the result', async ({
  page,
}) => {
  await startLaunch(page, [DONE, { ...WAIVED, reason: '' }]);
  await expect(result(page)).not.toContainText('Waived must-haves');
  await type(page, 'Reason, condition 2', 'June is soon enough');
  await expect(result(page)).toContainText('Waived must-haves');
  await expect(result(page)).not.toContainText('Still open');
  await expectListed(page, [
    '2. Backups are tested. Waived by Ben: June is soon enough',
  ]);
  await expectCounts(page, ['2 conditions', '0 must-haves open', '1 waived']);
  await expectStatus(page, 'Ready to decide');
});

test('AC-18, AC-19: there is a way back, or a line that says there is none', async ({
  page,
}) => {
  await startLaunch(page, [DONE], { back: '' });
  await expectCallout(page, 'If the launch goes wrong, how will you undo it?');
  await expectStatus(page, 'Plan the way back');
  await expectGoTo(page, 'Go to "The way back"', field(page, 'The way back'));
  await type(page, 'The way back', 'None. The old contract ends that day');
  await expect(callout(page)).toHaveCount(0);
  await expectStatus(page, 'Ready to decide');
  await expect(result(page)).toContainText(
    'None. The old contract ends that day',
  );
  await expect(result(page)).not.toContainText('When to go back');
  await type(page, 'When to go back', 'More than 5 failed payments');
  await expect(result(page)).toContainText('More than 5 failed payments');
});

test('AC-20: an open must-have is not ready, and is named', async ({
  page,
}) => {
  await startLaunch(page, [DONE, OPEN]);
  await expectCallout(
    page,
    '"Backups are tested" is still open. What\'s left to do?',
  );
  await expectStatus(page, 'Not ready');
  await expect(result(page)).toContainText('Not ready');
  await expect(result(page)).toContainText('Still open');
  await expectListed(page, ['2. Backups are tested']);
  await expectGoTo(
    page,
    'Go to condition 2',
    choice(page, 'State, condition 2'),
  );
});

test('AC-21: with everything there, it is ready to decide', async ({
  page,
}) => {
  await startLaunch(page, [{ ...DONE, state: 'open' }, WAIVED]);
  await expectStatus(page, 'Not ready');
  await choose(page, 'State, condition 1', 'Done');
  await expect(callout(page)).toHaveCount(0);
  await expect(result(page)).toContainText('Ready to decide');
  await expectStatus(page, 'Ready to decide');
});

test('AC-22: the result is copied as text, with the title', async ({
  page,
}) => {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await startLaunch(page, [DONE, { ...WAIVED, waivedBy: 'the lead' }, NICE], {
    trigger: 'More than 5 failed payments',
    decision: 'go',
    ...SIGNED,
    why: 'The old contract ends in June',
  });
  await expect(
    result(page).getByRole('button', { name: 'Copy result', exact: true }),
  ).toBeVisible();
  const text = await copied(page, 'Copy result');
  expect(text.trimEnd().split('\n')).toEqual([
    'Mine',
    'Decided: go. Ana, May 3, 2027',
    'Why: The old contract ends in June',
    '',
    'The way back: Turn it off',
    'When to go back: More than 5 failed payments',
    '',
    'Waived must-haves:',
    '- 2. Backups are tested. Waived by the lead: June is soon enough',
    '',
    'Nice-to-haves not done:',
    '- 3. It works in French',
  ]);
});

test('AC-23: the tool never says that you should launch', async ({ page }) => {
  await startLaunch(page, []);
  // There is no result without conditions.
  await expect(result(page)).toHaveCount(0);
  for (const [rows, parts, words] of [
    [[OPEN], {}, 'Not ready'],
    [[DONE], {}, 'Ready to decide'],
    [[DONE], { decision: 'go', ...SIGNED }, 'Decided: go'],
    [[DONE], { decision: 'no', ...SIGNED }, 'Decided: no-go'],
  ]) {
    await startLaunch(page, rows, parts);
    await expect(result(page)).toContainText(words);
    await expect(page.getByText(PEOPLE, { exact: true })).toBeVisible();
    await expect(result(page)).not.toContainText(
      /should|recommend|advise|safe to launch|go ahead/i,
    );
  }
});

test('AC-24: go with an open must-have is kept, and does not count', async ({
  page,
}) => {
  await startLaunch(page, [DONE, { ...OPEN, evidence: 'Report 8' }], SIGNED);
  await expect(result(page)).not.toContainText(EARLY);
  await choose(page, 'Go or no-go', 'Go');
  await expect(result(page)).toContainText(EARLY);
  await expect(result(page)).toContainText('Not ready');
  await expect(result(page)).not.toContainText('Decided');
  await expectStatus(page, 'Not ready');
  await expectChoice(page, 'Go or no-go', 'Go');
  // It counts once the last must-have closes.
  await choose(page, 'State, condition 2', 'Done');
  await expect(result(page)).not.toContainText(EARLY);
  await expect(result(page)).toContainText('Decided: go. Ana, May 3, 2027');
  await expectStatus(page, 'Decided');
});

test('AC-25, AC-26: a decision has a name and a day', async ({ page }) => {
  await startLaunch(page, [DONE]);
  await expect(choice(page, 'Go or no-go').locator('option')).toHaveText([
    'Not decided yet',
    'Go',
    'No-go',
  ]);
  await expectChoice(page, 'Go or no-go', 'Not decided yet');
  await choose(page, 'Go or no-go', 'Go');
  await expectCallout(page, 'Who made the decision?');
  await expectStatus(page, 'Finish the decision');
  await expectGoTo(page, 'Go to the decision', field(page, 'Decided by'));
  await type(page, 'Decided by', 'Ana');
  await expectCallout(page, 'What day was it decided?');
  await expectStatus(page, 'Finish the decision');
  await expectGoTo(page, 'Go to the decision', field(page, 'Day'));
  await type(page, 'Day', 'May 3, 2027');
  await expect(callout(page)).toHaveCount(0);
  await expect(result(page)).toContainText('Decided: go. Ana, May 3, 2027');
  await expectStatus(page, 'Decided');
});

test('AC-27, AC-28: a no-go counts while something is open, and can be taken back', async ({
  page,
}) => {
  await startLaunch(page, [DONE, OPEN], SIGNED);
  await expectStatus(page, 'Not ready');
  await choose(page, 'Go or no-go', 'No-go');
  await expect(callout(page)).toHaveCount(0);
  await expect(result(page)).toContainText('Decided: no-go. Ana, May 3, 2027');
  await expect(result(page)).not.toContainText(EARLY);
  await expectListed(page, ['2. Backups are tested']);
  await expectStatus(page, 'Decided');
  await choose(page, 'Go or no-go', 'Not decided yet');
  await expect(result(page)).toContainText('Not ready');
  await expect(result(page)).not.toContainText('Decided');
  await expectStatus(page, 'Not ready');
});

test('AC-29: a refresh keeps the work and the open checklist', ({ page }) =>
  check.refresh(page));

test('AC-30: a failed save says so and keeps the work', ({ page }) =>
  check.failedSave(page));

test('AC-31: in two tabs, either version can be kept', ({ page }) =>
  check.twoTabs(page));

test('AC-32: work that cannot be read is kept until "Start again"', ({
  page,
}) => check.damaged(page));

test('AC-33: a ready checklist is copied as Markdown', ({ page }) =>
  check.markdown(page));

test('AC-34: the CSV has a row for each condition', ({ page }) =>
  check.csv(page));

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

test('AC-47: Undo of an import goes away once an imported checklist is changed', ({
  page,
}) => check.undoGone(page));

test('AC-48: the copy and the skill hold the same text', ({ page }) =>
  check.copySkill(page));

test('AC-49: none of my text is in the instructions', ({ page }) =>
  check.noWorkInSkill(page));

test('AC-50: the instructions pasted into Import give one ready checklist', ({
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

test('AC-55: a checklist is made, copied and deleted by keyboard alone', ({
  page,
}) => check.keyboard(page));

test('AC-56: the page does not scroll sideways, also with long words', ({
  page,
}) => check.narrow(page));

test('AC-57: the samples show every status', ({ page }) => check.samples(page));

test('AC-58: changing a sample leaves my own checklists alone', ({ page }) =>
  check.ownApart(page));
