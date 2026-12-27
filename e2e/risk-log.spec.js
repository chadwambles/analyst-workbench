import { sheet } from '../src/tools/risk-log/logic.js';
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

// Every criterion in specs/risk-log.md has a test here. What works the same in
// every tool of this kind is checked by sheet.js.

const GOOD = `## Move to the new invoice system

| Because | This could happen | And then | Chance | Impact | Sign to watch for | Owner | Next step | Keep it because | Level | Found |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Only one person knows the old system | They leave before we've switched over | Nobody can fix the invoices in June | Medium | High | They stop planning past May | Finance lead | Spend two days in March writing it all down |  | High |  |
| The new system reads dates differently | Some invoices go out with the wrong date | Customers pay late | Low | Medium | A test invoice shows the wrong date | Tester |  |  | Low |  |
`;

const tool = toolFor(sheet, {
  id: 'risk-log',
  titleLabel: 'Name of the log',
  status: 'Add a risk',
  statuses: [
    'Add a risk',
    'Say what could happen',
    'Take out the issue',
    'Name the cause',
    'Say what it would lead to',
    'Be more specific',
    'Rate every risk',
    'Plan the next step',
    'Name the sign to watch for',
    'Give every risk an owner',
    'Remove the duplicate',
    'Ready',
  ],
  table: 'risks',
  label: 'Because',
  other: { part: 'effect', value: 'Customers pay late' },
  good: { title: 'Move to the new invoice system', text: GOOD },
  csv: {
    name: 'risks.csv',
    header:
      'log,row,because,this could happen,and then,chance,impact,sign to watch for,owner,next step,keep it because,level,found,missing,log number',
    items: [
      {
        title: 'Shop',
        rows: [
          {
            cause: 'One baker, no spare',
            event: 'The supplier has already stopped',
            effect: 'No bread',
            chance: 'high',
            impact: 'medium',
            owner: '007',
          },
          { event: 'Budget', keep: 'The board says this' },
        ],
      },
    ],
    lines: [
      'Nothing in it,,,,,,,,,,,,,Add a risk,1',
      `Shop,1,"One baker, no spare",The supplier has already stopped,No bread,High,Medium,,'007,,,High,"Already happened: ""already""",Take out the issue,2`,
      'Shop,2,,Budget,,,,,,,The board says this,,"Too vague: ""Budget""",Take out the issue,2',
    ],
  },
  skill: 'write-risk-log',
  mustSay: [
    'Never make up a risk, a chance or an owner',
    'on a list of issues',
    'what exactly could happen',
  ],
  // The example under "Exports" in the spec.
  example: { title: 'Move to the new invoice system', detail: '2 risks.' },
  stops: [
    ...[1, 2].flatMap((risk) => [
      `Because, risk ${risk}`,
      `This could happen, risk ${risk}`,
      `And then, risk ${risk}`,
      `Chance, risk ${risk}`,
      `Impact, risk ${risk}`,
      `Sign to watch for, risk ${risk}`,
      `Owner, risk ${risk}`,
      `Next step, risk ${risk}`,
      `Keep it because, risk ${risk}`,
      `Delete risk ${risk}`,
    ]),
    'Add a risk',
    'Add several at once',
    'What was found',
    'Highest risks first',
    'Copy table',
    // It can scroll, so the keyboard has to reach it.
    'Highest risks first, scrolls',
  ],
  heading: 'What could go wrong?',
  text: 'For each risk, write the cause, what could happen, and what that would lead to. The tool points out worries too vague to act on, high risks with no next step, and things that have already happened.',
  samples: 13,
});
const { check } = tool;

test('AC-1: the first log is made, open, and ready for its title', ({ page }) =>
  check.first(page));

test('AC-2: a new log goes to the top', ({ page }) => check.newOnTop(page));

test('AC-3: a deleted log comes back in its place', ({ page }) =>
  check.deleteItem(page));

test('AC-4: a copy is on top, and changes on its own', ({ page }) =>
  check.duplicate(page));

test('AC-5: a title stops at 80 characters, and is never empty', ({ page }) =>
  check.title(page));

test('AC-6: a new risk is at the end, ready to type in', ({ page }) =>
  check.addRow(page));

test('AC-7: a deleted risk comes back in its place', ({ page }) =>
  check.deleteRow(page));

test('AC-8: rows from a spreadsheet are added at once, and Undo takes them away', ({
  page,
}) => check.addSeveral(page));

test('AC-9: a pasted row that does not fit is named, and nothing is added', ({
  page,
}) => check.badSeveral(page));

test('AC-10: a log with 100 risks is full, and says so', ({ page }) =>
  check.full(page));

const NOT_AI =
  'This check looks for certain words. It isn\'t AI. It can miss things, and it can be wrong. If a finding is wrong, write why under "Keep it because".';
const NOTHING =
  'Nothing vague, and nothing that has already happened. Now ask the person who would have to fix it what you missed.';
const REASON = 'The board uses this word';
const HIGH = {
  cause: 'Only one person knows the old system',
  event: "They leave before we've switched over",
  effect: 'Nobody can fix the invoices in June',
  chance: 'medium',
  impact: 'high',
  trigger: 'They stop planning past May',
  owner: 'Finance lead',
  next: 'Two days of writing it down',
};
const LOW = {
  ...HIGH,
  event: 'Some invoices go out with the wrong date',
  chance: 'low',
  impact: 'medium',
  next: '',
};

const startRisks = (page, ...rows) =>
  tool.start(page, [{ title: 'Mine', rows }]);
async function type(page, number, label, text) {
  await tool.cell(page, number, label).fill(text);
  await tool.cell(page, number, label).press('Tab');
}
const rate = (page, number, name, label) =>
  choice(page, `${name}, risk ${number}`).selectOption({ label });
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
// All that the list says: [[number, what could happen, ...lines]]. How the parts
// are set apart is not in the spec, so spaces do not count.
const expectFound = (page, all) =>
  expect
    .poll(async () => {
      const texts = await page
        .getByRole('list', { name: 'Risks with something found' })
        .getByRole('listitem')
        .allTextContents();
      return texts.map((text) =>
        text.replace(/\s+/g, '').replace(/^(?:Risk)?(\d+)[.:]?/, '$1'),
      );
    })
    .toEqual(all.map((parts) => parts.join('').replace(/\s+/g, '')));
const happened = (word) =>
  `Sounds like it already happened: "${word}". If so, it's an issue, not a risk.`;
const vague = (word) => `Too vague: "${word}". What exactly would go wrong?`;

const highest = (page) =>
  page.getByRole('region', { name: 'Highest risks first', exact: true });
const HEADINGS = ['Risk', 'Level', 'Sign to watch for', 'Owner', 'Next step'];
// The rows of 'Highest risks first', each with the number and the text of its risk
// as "1 They leave", however the two are set apart.
const expectHighest = (page, rows) =>
  expect
    .poll(async () => {
      const [headings, ...lines] = await highest(page)
        .getByRole('table')
        .locator('tr')
        .evaluateAll((all) =>
          all.map((row) =>
            [...row.querySelectorAll('th, td')].map((cell) =>
              cell.textContent.trim().replace(/\s+/g, ' '),
            ),
          ),
        );
      return [
        headings,
        ...lines.map(([risk, ...cells]) => [
          risk.replace(/^(\d+)\W*/, '$1 '),
          ...cells,
        ]),
      ];
    })
    .toEqual([HEADINGS, ...rows]);

test('AC-11: a risk that does not say what could happen is gone to', async ({
  page,
}) => {
  await startRisks(page, HIGH, { ...LOW, event: '   ' });
  await expectCallout(
    page,
    "Risk 2 doesn't say what could happen. What are you afraid of?",
  );
  await expectStatus(page, 'Say what could happen');
  await press(page, 'Go to risk 2');
  await expect(tool.cell(page, 2, 'This could happen')).toBeFocused();
  await type(page, 2, 'This could happen', LOW.event);
  await expectReady(page);
});

test('AC-12: a risk needs a cause, and then an effect', async ({ page }) => {
  await startRisks(page, { ...HIGH, cause: '', effect: '' });
  await expectCallout(page, 'Why could risk 1 happen?');
  await expectStatus(page, 'Name the cause');
  await press(page, 'Go to risk 1');
  await expect(tool.cell(page, 1)).toBeFocused();
  await type(page, 1, 'Because', HIGH.cause);
  await expectCallout(page, 'If risk 1 happens, what would it lead to?');
  await expectStatus(page, 'Say what it would lead to');
  await press(page, 'Go to risk 1');
  await expect(tool.cell(page, 1, 'And then')).toBeFocused();
  await type(page, 1, 'And then', HIGH.effect);
  await expectReady(page);
});

test('AC-13: a risk needs a sign to watch for, and then an owner', async ({
  page,
}) => {
  await startRisks(page, { ...HIGH, trigger: '', owner: '' });
  await expectCallout(page, 'How will you see risk 1 coming?');
  await expectStatus(page, 'Name the sign to watch for');
  await press(page, 'Go to risk 1');
  await expect(tool.cell(page, 1, 'Sign to watch for')).toBeFocused();
  await type(page, 1, 'Sign to watch for', HIGH.trigger);
  await expectCallout(page, 'Who keeps an eye on risk 1?');
  await expectStatus(page, 'Give every risk an owner');
  await press(page, 'Go to risk 1');
  await expect(tool.cell(page, 1, 'Owner')).toBeFocused();
  await type(page, 1, 'Owner', HIGH.owner);
  await expectReady(page);
});

test('AC-14: two risks with the same words are named', async ({ page }) => {
  await startRisks(page, HIGH, LOW, {
    ...HIGH,
    event: "they LEAVE before we've switched OVER",
  });
  await expectCallout(
    page,
    'Risks 1 and 3 say the same thing. Which one stays?',
  );
  await expectStatus(page, 'Remove the duplicate');
  await press(page, 'Go to risk 3');
  await expect(tool.cell(page, 3, 'This could happen')).toBeFocused();
  await press(page, 'Delete risk 3');
  await expectReady(page);
});

test('AC-15: the callout asks for the chance or the impact that is missing', async ({
  page,
}) => {
  await startRisks(page, { ...HIGH, chance: '', impact: '' });
  for (const name of ['Chance', 'Impact']) {
    await expect(choice(page, `${name}, risk 1`).locator('option')).toHaveText([
      'Choose',
      'Low',
      'Medium',
      'High',
    ]);
  }
  await expectCallout(page, 'How likely is risk 1?');
  await expectStatus(page, 'Rate every risk');
  await press(page, 'Go to risk 1');
  await expect(choice(page, 'Chance, risk 1')).toBeFocused();
  await rate(page, 1, 'Chance', 'Medium');
  await expectCallout(page, 'How bad would risk 1 be?');
  await expectStatus(page, 'Rate every risk');
  await press(page, 'Go to risk 1');
  await expect(choice(page, 'Impact, risk 1')).toBeFocused();
  await rate(page, 1, 'Impact', 'High');
  await expectReady(page);
});

test('AC-16, AC-26: every pair has its level, and the highest comes first', async ({
  page,
}) => {
  const levels = ['low', 'medium', 'high'];
  // 1 is low with low, 2 is low with medium, up to 9: high with high.
  const pairs = levels.flatMap((chance) =>
    levels.map((impact) => ({ chance, impact })),
  );
  await startRisks(
    page,
    ...pairs.map((pair, index) => ({
      ...HIGH,
      ...pair,
      event: `The road floods in week ${index + 1}`,
    })),
  );
  const row = (number, level) => [
    `${number} The road floods in week ${number}`,
    level,
    HIGH.trigger,
    HIGH.owner,
    HIGH.next,
  ];
  await expectHighest(page, [
    row(9, 'High'),
    row(6, 'High'),
    row(8, 'High'),
    row(3, 'Medium'),
    row(5, 'Medium'),
    row(7, 'Medium'),
    row(2, 'Low'),
    row(4, 'Low'),
    row(1, 'Low'),
  ]);
  await expectCounts(page, ['9 risks', '3 high', '0 to change']);
});

test('AC-17: only a high risk needs a next step', async ({ page }) => {
  await startRisks(page, { ...HIGH, next: '' });
  await expectCallout(
    page,
    'Risk 1 is high. What will you do about it, and when?',
  );
  await expectStatus(page, 'Plan the next step');
  await press(page, 'Go to risk 1');
  await expect(tool.cell(page, 1, 'Next step')).toBeFocused();
  // Medium with medium is medium.
  await rate(page, 1, 'Impact', 'Medium');
  await expectReady(page);
});

test('AC-18: something that has already happened is an issue', async ({
  page,
}) => {
  const event = 'The supplier has already stopped';
  await startRisks(page, LOW, { ...HIGH, event });
  await expectCallout(
    page,
    'Risk 2 says "already". If it has happened, it\'s an issue. Take it out of this log and give it to someone who can work on it now.',
  );
  await expectStatus(page, 'Take out the issue');
  await expectFound(page, [[2, event, happened('already')]]);
  await press(page, 'Go to risk 2');
  await expect(tool.cell(page, 2, 'This could happen')).toBeFocused();
});

test('AC-19: "could already be gone" is a risk, and "has left" is an issue', async ({
  page,
}) => {
  await startRisks(page, { ...HIGH, event: 'The key could already be gone' });
  await expectReady(page);
  await type(page, 1, 'This could happen', 'The key has left');
  await expectCallout(
    page,
    'Risk 1 says "has left". If it has happened, it\'s an issue. Take it out of this log and give it to someone who can work on it now.',
  );
  await expectStatus(page, 'Take out the issue');
});

test('AC-20, AC-24: a worry nobody can act on is named, and shows with its question', async ({
  page,
}) => {
  const event = 'There could be problems';
  await startRisks(page, LOW, { ...HIGH, event });
  await expectCallout(
    page,
    'Risk 2 says "problems". What exactly would go wrong?',
  );
  await expectStatus(page, 'Be more specific');
  await expectFound(page, [[2, event, vague('problems')]]);
  await press(page, 'Go to risk 2');
  await expect(tool.cell(page, 2, 'This could happen')).toBeFocused();
});

test('AC-21: "Budget" is too vague, and a whole event is not', async ({
  page,
}) => {
  await startRisks(page, {
    ...HIGH,
    event: 'The payment provider changes its prices',
  });
  await expectReady(page);
  await type(page, 1, 'This could happen', 'Budget');
  await expectCallout(
    page,
    'Risk 1 says "Budget". What exactly would go wrong?',
  );
  await expectStatus(page, 'Be more specific');
});

test('AC-22: with a reason a finding no longer counts, and still shows', async ({
  page,
}) => {
  const issue = 'Someone finds it already sold';
  const worry = 'Lack of capacity';
  await startRisks(page, { ...HIGH, event: issue }, { ...HIGH, event: worry });
  await expectCounts(page, ['2 risks', '2 high', '2 to change']);
  await type(page, 1, 'Keep it because', REASON);
  await expectCallout(
    page,
    'Risk 2 says "capacity". What exactly would go wrong?',
  );
  await expectCounts(page, ['2 risks', '2 high', '1 to change']);

  await type(page, 2, 'Keep it because', '   ');
  await expectCounts(page, ['2 risks', '2 high', '1 to change']);
  await type(page, 2, 'Keep it because', REASON);
  await expectCounts(page, ['2 risks', '2 high', '0 to change']);
  await expectReady(page);
  await expectFound(page, [
    [1, issue, happened('already'), `Kept: ${REASON}`],
    [2, worry, vague('capacity'), `Kept: ${REASON}`],
  ]);
});

test('AC-23: a reason does not stand in for an owner', async ({ page }) => {
  await startRisks(page, {
    ...HIGH,
    event: 'Budget',
    owner: '',
    keep: REASON,
  });
  await expectCallout(page, 'Who keeps an eye on risk 1?');
  await expectStatus(page, 'Give every risk an owner');
  await expectCounts(page, ['1 risk', '1 high', '1 to change']);
});

test('AC-25: when nothing is found it says so, and always that it is not AI', async ({
  page,
}) => {
  const part = whatWasFound(page);
  await startRisks(page, { ...HIGH, event: '   ' });
  await expect(tool.cell(page, 1)).toBeVisible();
  await expect(part).toHaveCount(0);

  await type(page, 1, 'This could happen', HIGH.event);
  await expect(part.getByText(NOTHING, { exact: true })).toBeVisible();
  await expect(part.getByText(NOT_AI, { exact: true })).toBeVisible();

  await type(page, 1, 'This could happen', 'Budget');
  await expectFound(page, [[1, 'Budget', vague('Budget')]]);
  await expect(part.getByText(NOTHING, { exact: true })).toHaveCount(0);
  await expect(part.getByText(NOT_AI, { exact: true })).toBeVisible();
});

test('AC-27: a risk without a rating is named under the table', async ({
  page,
}) => {
  await startRisks(
    page,
    HIGH,
    { ...HIGH, event: 'The road floods', chance: '' },
    LOW,
    { ...HIGH, event: 'The bridge closes', impact: '' },
  );
  const high = [`1 ${HIGH.event}`, 'High', HIGH.trigger, HIGH.owner, HIGH.next];
  const low = [`3 ${LOW.event}`, 'Low', HIGH.trigger, HIGH.owner, ''];
  const line = (words) => highest(page).getByText(words, { exact: true });
  await expectHighest(page, [high, low]);
  await expect(line('Not rated yet: 2, 4.')).toBeVisible();
  await rate(page, 2, 'Chance', 'High');
  await expect(line('Not rated yet: 4.')).toBeVisible();
  await rate(page, 4, 'Impact', 'Low');
  await expect(highest(page)).not.toContainText('Not rated yet');
  await expectHighest(page, [
    ['2 The road floods', 'High', HIGH.trigger, HIGH.owner, HIGH.next],
    high,
    low,
    ['4 The bridge closes', 'Low', HIGH.trigger, HIGH.owner, HIGH.next],
  ]);
});

test('R8, R13: a rating can be taken back, and a risk without words has "None yet"', async ({
  page,
}) => {
  await startRisks(page, { ...HIGH, event: '' });
  await expectHighest(page, [
    ['1 None yet', 'High', HIGH.trigger, HIGH.owner, HIGH.next],
  ]);
  await choice(page, 'Chance, risk 1').selectOption('');
  await expect(highest(page)).toHaveCount(0);
});

test('R13: an empty sign, owner or needed next step says "None yet"', async ({
  page,
}) => {
  const nothing = { trigger: '', owner: ' ', next: '' };
  await startRisks(page, { ...LOW, ...nothing }, { ...HIGH, ...nothing });
  await expectHighest(page, [
    [`2 ${HIGH.event}`, 'High', 'None yet', 'None yet', 'None yet'],
    [`1 ${LOW.event}`, 'Low', 'None yet', 'None yet', ''],
  ]);
  // The color for "Not ready" in DESIGN.md.
  for (const cell of await highest(page)
    .getByText('None yet', { exact: true })
    .all()) {
    await expect(cell).toHaveCSS('color', 'rgb(156, 58, 18)');
  }
});

test('AC-28: "Highest risks first" is copied as a Markdown table', async ({
  page,
}) => {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await startRisks(page, LOW, HIGH);
  const text = await copied(page, 'Copy table');
  // The spec does not say what is between the number and the text.
  expect(text.trim().replace(/^\| (\d+)\W*/gm, '| $1 ')).toBe(
    `| Risk | Level | Sign to watch for | Owner | Next step |
| --- | --- | --- | --- | --- |
| 2 They leave before we've switched over | High | They stop planning past May | Finance lead | Two days of writing it down |
| 1 Some invoices go out with the wrong date | Low | They stop planning past May | Finance lead |  |`,
  );
});

test('AC-29: a complete log is ready, with nothing to change', async ({
  page,
}) => {
  await startRisks(page, HIGH, { ...LOW, owner: '' });
  await expectCounts(page, ['2 risks', '1 high', '1 to change']);
  await type(page, 2, 'Owner', 'Tester');
  await expectCounts(page, ['2 risks', '1 high', '0 to change']);
  await expectReady(page);
});

test('AC-30: a refresh keeps the work and the open log', ({ page }) =>
  check.refresh(page));

test('AC-31: a failed save says so and keeps the work', ({ page }) =>
  check.failedSave(page));

test('AC-32: in two tabs, either version can be kept', ({ page }) =>
  check.twoTabs(page));

test('AC-33: work that cannot be read is kept until "Start again"', ({
  page,
}) => check.damaged(page));

test('AC-34: a ready log is copied as Markdown', ({ page }) =>
  check.markdown(page));

test('AC-35: the CSV has a row for each risk', ({ page }) => check.csv(page));

test('AC-36: a comma, a quote and a formula stay text in the CSV', ({ page }) =>
  check.csvCell(page));

test('AC-37: a restore asks first, and cancelling changes nothing', ({
  page,
}) => check.restore(page));

test('AC-38: a file that is not a backup changes nothing', ({ page }) =>
  check.badBackup(page));

test('AC-39: an exported CSV comes back with nothing lost', ({ page }) =>
  check.csvBack(page));

test('AC-40: copied Markdown can be pasted in', ({ page }) =>
  check.markdownBack(page));

test('AC-41: an import adds to the end, and Undo takes it all back', ({
  page,
}) => check.importAdds(page));

test('AC-42: cancelling adds nothing', ({ page }) => check.cancelImport(page));

test('AC-43: a file that cannot be used says why and adds nothing', ({
  page,
}) => check.wrongFile(page));

test('AC-44: one with a problem is named, and the good one is offered', ({
  page,
}) => check.oneBad(page));

test('AC-45: a file saved by Excel, in another order, is read correctly', ({
  page,
}) => check.excelFile(page));

test('AC-46: text with no column of its own is not lost silently', ({ page }) =>
  check.strayText(page));

test('AC-47: a note in pasted text is named', ({ page }) =>
  check.strayNote(page));

test('AC-48: Undo of an import goes away once an imported log is changed', ({
  page,
}) => check.undoGone(page));

test('AC-49: the copy and the skill hold the same text', ({ page }) =>
  check.copySkill(page));

test('AC-50: none of my text is in the instructions', ({ page }) =>
  check.noWorkInSkill(page));

test('AC-51: the instructions pasted into Import give one ready log', ({
  page,
}) => check.skillExample(page));

test('AC-52: the instructions say what the agent must not do', ({ page }) =>
  check.skillRules(page));

test('AC-53: a blocked copy says so and selects the text', ({ page }) =>
  check.blockedCopy(page));

test('AC-54: the zip holds one folder with a skill agents accept', ({ page }) =>
  check.zip(page));

test('AC-55: Tab reaches everything in the editor, in order, with a full ring', ({
  page,
}) => check.tabOrder(page));

test('AC-56: a log is made, copied and deleted by keyboard alone', ({ page }) =>
  check.keyboard(page));

test('AC-57: the page does not scroll sideways, also with long words', ({
  page,
}) => check.narrow(page));

test('AC-58: the samples show every status', ({ page }) => check.samples(page));

test('AC-59: changing a sample leaves my own logs alone', ({ page }) =>
  check.ownApart(page));

test('AC-55: chance and impact can be chosen by keyboard', async ({ page }) => {
  await startRisks(page, { ...HIGH, chance: '', impact: '' });
  for (const name of ['Chance', 'Impact']) {
    await choice(page, `${name}, risk 1`).focus();
    await typeChoice(page, 'High');
    await page.keyboard.press('Tab');
    await expect(
      choice(page, `${name}, risk 1`).locator('option:checked'),
    ).toHaveText('High');
  }
  await expectReady(page);
});

test('AC-57: long words in what was found and the highest first do not widen the page', async ({
  page,
}) => {
  const long = 'x'.repeat(200);
  await startRisks(page, {
    ...HIGH,
    // 8 + 192 = 200.
    event: `already ${'x'.repeat(192)}`,
    trigger: long,
    owner: 'x'.repeat(80),
    next: long,
    keep: long,
  });
  await expect(whatWasFound(page)).toContainText(`Kept: ${long}`);
  await expect(highest(page).getByRole('table')).toBeVisible();
  expect(await extraWidth(page)).toBeLessThanOrEqual(0);
});
