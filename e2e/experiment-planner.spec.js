import { sheet } from '../src/tools/experiment-planner/logic.js';
import { alert, callout, choice, copied, field, toolFor } from './sheet.js';
import { expect, test } from './test.js';

// Every criterion in specs/experiment-planner.md has a test here. What works the
// same in every tool of this kind is checked by sheet.js.

const GOOD = `## Shorter order form

- **What to test:** An order form without the phone number
- **What you count:** Visitors who finish their order
- **Now:** 10
- **It should go:** Up
- **Change:** 2
- **How sure:** 80 percent
- **People a day:** 600
- **Days you can wait:** 28
- **If better:** Everyone gets the short form
- **If no difference:** We keep the long form, and look at the delivery costs
- **If worse:** We keep the long form, and ask five people why
- **In each group:** 3841
- **Days it takes:** 14

| Number to watch | Stop when |
| --- | --- |
| Failed deliveries | More than 3 out of 100 orders |
`;

const tool = toolFor(sheet, {
  id: 'experiment-planner',
  titleLabel: 'Name of the plan',
  status: 'Say what to test',
  statuses: [
    'Say what to test',
    'Say what you count',
    'Fix a number',
    'Say where you are now',
    'Say what change is worth it',
    'Say how many people come',
    'Say how long you can wait',
    'It would never finish',
    'Say what you will do',
    'Skip the test',
    'Say when to stop',
    'Ready',
  ],
  table: 'watches',
  label: 'Number to watch',
  other: { part: 'stop', value: 'More than 8 of 100' },
  good: { title: 'Shorter order form', text: GOOD },
  csv: {
    name: 'test-plans.csv',
    header:
      'plan,what to test,what you count,now,it should go,change,how sure,people a day,days you can wait,if better,if no difference,if worse,row,number to watch,stop when,in each group,days it takes,missing,plan number',
    items: [
      {
        title: 'Shop',
        idea: 'A form, shorter',
        count: 'Orders',
        now: '10',
        change: '2',
        people: '50',
        days: '28',
        rows: [{ name: 'Returns, all', stop: '=1+1' }, { name: '007' }],
      },
    ],
    lines: [
      'Nothing in it,,,,Up,,80 percent,,,,,,,,,,,Say what to test,1',
      'Shop,"A form, shorter",Orders,10,Up,2,80 percent,50,28,,,,1,"Returns, all",\'=1+1,3841,154,It would never finish,2',
      'Shop,"A form, shorter",Orders,10,Up,2,80 percent,50,28,,,,2,\'007,,3841,154,It would never finish,2',
    ],
  },
  skill: 'plan-experiment',
  mustSay: [
    'Never guess how many people do it now.',
    "Work the sample size out with the formula, and say so when you can't.",
    'Ask me what happens for each result before the test starts.',
  ],
  example: { title: 'Shorter order form', detail: '1 number to watch.' },
  stops: [
    'What to test',
    'What you count',
    'Now',
    'It should go',
    'Smallest change worth acting on',
    'How sure you want to be',
    'People a day',
    'Days you can wait',
    'What it takes',
    'Copy table',
    'What it takes, scrolls',
    'If it is better',
    'If there is no clear difference',
    'If it is worse',
    'Number to watch, number to watch 1',
    'Stop when, number to watch 1',
    'Delete number to watch 1',
    'Add a number to watch',
    'Add several at once',
  ],
  heading: 'Is this test worth it?',
  text: 'Say what you want to try, and the smallest change you would act on. The tool works out how many people and days it takes, and tells you if it would never finish.',
  samples: 13,
});
const { check } = tool;

test('AC-1: the first plan is made, open, and ready for its title', ({
  page,
}) => check.first(page));

test('AC-2: a new plan goes to the top', ({ page }) => check.newOnTop(page));

test('AC-3: a deleted plan comes back in its place', ({ page }) =>
  check.deleteItem(page));

test('AC-4: a copy is on top, and changes on its own', ({ page }) =>
  check.duplicate(page));

test('AC-5: a title stops at 80 characters, and is never empty', ({ page }) =>
  check.title(page));

test('AC-6: a new number to watch is at the end, ready to type in', ({
  page,
}) => check.addRow(page));

test('AC-7: a deleted number to watch comes back in its place', ({ page }) =>
  check.deleteRow(page));

test('AC-8: rows from a spreadsheet are added at once, and Undo takes them away', ({
  page,
}) => check.addSeveral(page));

test('AC-9: a pasted row that does not fit is named, and nothing is added', ({
  page,
}) => check.badSeveral(page));

test('AC-10: a plan with 20 numbers to watch is full, and says so', ({
  page,
}) => check.full(page));

// The plan called "Mine": the one above without numbers to watch, unless parts
// say otherwise. 3,841 people in each group and 14 days.
const startPlan = (page, parts = {}) =>
  tool.start(page, [
    {
      title: 'Mine',
      idea: 'An order form without the phone number',
      count: 'Visitors who finish their order',
      now: '10',
      change: '2',
      people: '600',
      days: '28',
      better: 'Everyone gets the short form',
      same: 'We keep the long form',
      worse: 'We ask five people why',
      ...parts,
    },
  ]);

const NOW = 'Now';
const CHANGE = 'Smallest change worth acting on';
const PEOPLE = 'People a day';
const DAYS = 'Days you can wait';

const type = async (page, name, text) => {
  await field(page, name).fill(text);
  await field(page, name).press('Tab');
};
const expectCallout = (page, message) =>
  expect(callout(page).getByText(message, { exact: true })).toBeVisible();
// The button in the callout goes to this field.
async function expectGoTo(page, action, name) {
  await callout(page)
    .getByRole('button', { name: action, exact: true })
    .click();
  await expect(field(page, name)).toBeFocused();
}
async function expectStatus(page, status) {
  await tool.showList(page);
  await expect(tool.entries(page)).toHaveText([`Mine${status}`]);
  await tool.open(page, 'Mine');
}
async function expectReady(page) {
  await expect(callout(page)).toHaveCount(0);
  await expectStatus(page, 'Ready');
}

const result = (page) =>
  page.getByRole('region', { name: 'What it takes', exact: true });
// The spec doesn't say how "From and to" is written, so only its numbers count.
const numbersIn = (text) => (text.match(/\d+(\.\d+)?/g) ?? []).join(' ');
// What the table says now, without the names of the columns.
const readRows = async (page) => {
  const rows = await result(page)
    .locator('tbody tr')
    .evaluateAll((all) =>
      all.map((row) =>
        [...row.querySelectorAll('th, td')].map((cell) =>
          cell.textContent.trim(),
        ),
      ),
    );
  return rows.map(([change, fromTo = '', ...others]) => [
    change,
    numbersIn(fromTo),
    ...others,
  ]);
};
const expectRows = (page, rows) =>
  expect.poll(() => readRows(page)).toEqual(rows);
const expectCounts = (page, words) =>
  expect(
    page.getByRole('list', { name: 'Counts' }).getByRole('listitem'),
  ).toHaveText(words);

const LONG =
  'Over more than 8 weeks, many people come back on another device and see both versions. Trust the result less.';

test('AC-11: now has to be a percentage between 0 and 100', async ({
  page,
}) => {
  await startPlan(page);
  await expectReady(page);
  for (const [typed, message] of [
    ['about 10', '"about 10" isn\'t a percentage. Write it like 10 or 2.5.'],
    ['0', "0 percent won't work. It has to be more than 0 and less than 100."],
    [
      '100',
      "100 percent won't work. It has to be more than 0 and less than 100.",
    ],
  ]) {
    await type(page, NOW, typed);
    await expectCallout(page, message);
    await expectStatus(page, 'Fix a number');
    await expectGoTo(page, 'Go to now', NOW);
  }
  await type(page, NOW, '10');
  await expectReady(page);
});

test('AC-12: a change past 100 is refused, and down it is fine', async ({
  page,
}) => {
  await startPlan(page, { now: '95', change: '10' });
  await expectCallout(
    page,
    "From 95 it can't go up by 10. It has to stay under 100.",
  );
  await expectStatus(page, 'Fix a number');
  await expectGoTo(page, 'Go to the change', CHANGE);
  const way = choice(page, 'It should go');
  await expect(way.locator('option:checked')).toHaveText('Up');
  await way.selectOption({ label: 'Down' });
  await expectReady(page);
});

test('AC-13: "2.5%" is read as 2.5', async ({ page }) => {
  await startPlan(page);
  await type(page, CHANGE, '2.5%');
  await expect(result(page).locator('tbody tr').nth(1)).toContainText(
    '2.5, yours',
  );
  const [, mine] = await readRows(page);
  expect(mine).toEqual(['2.5, yours', '10 12.5', '2,507', '14']);
  await expect(field(page, CHANGE)).toHaveValue('2.5%');
  await expect(alert(page)).toHaveCount(0);
  await expectReady(page);
});

test('AC-14: a mistake shows under its field once I leave it', async ({
  page,
}) => {
  await startPlan(page);
  for (const [name, typed, problem, good] of [
    [
      NOW,
      'about 10',
      '"about 10" isn\'t a percentage. Write it like 10 or 2.5.',
      '10',
    ],
    [
      CHANGE,
      'a lot',
      '"a lot" isn\'t a percentage. Write it like 10 or 2.5.',
      '2',
    ],
    [CHANGE, '0', "A change of 0 isn't a change.", '2'],
    [
      CHANGE,
      '95',
      "From 10 it can't go up by 95. It has to stay under 100.",
      '2',
    ],
    [
      PEOPLE,
      'many',
      '"many" isn\'t a number of people. Write it like 500 or 1500.',
      '600',
    ],
    [
      DAYS,
      'a month',
      '"a month" isn\'t a number of days. Write it like 28.',
      '28',
    ],
  ]) {
    await field(page, name).fill(typed);
    // The callout says it at once, and the field waits.
    await expectCallout(page, problem);
    await expect(alert(page)).toHaveCount(0);
    await field(page, name).press('Tab');
    await expect(alert(page)).toHaveText(problem);
    // Under this field, and not another.
    await expect
      .poll(() =>
        field(page, name).evaluate((box) =>
          (box.getAttribute('aria-describedby') ?? '')
            .split(' ')
            .map((id) => document.getElementById(id)?.textContent),
        ),
      )
      .toContain(problem);
    await type(page, name, good);
    await expect(alert(page)).toHaveCount(0);
  }
  await expect(
    page.getByText('In percentage points. From 10 to 12 percent is 2.', {
      exact: true,
    }),
  ).toBeVisible();
});

test('AC-15: from 50 to 75 and 90 percent sure takes 77 in each group', async ({
  page,
}) => {
  await startPlan(page, { now: '50', change: '25' });
  await choice(page, 'How sure you want to be').selectOption({
    label: '90 percent',
  });
  // 50 + 50 = 100, so twice the change is left out.
  await expectRows(page, [
    ['12.5', '50 62.5', '329', '7'],
    ['25, yours', '50 75', '77', '7'],
  ]);
  await expectCounts(page, ['77 in each group', '7 days', '0 to watch']);
});

test('AC-16: from 30 down to 15 and 80 percent sure takes 121 in each group', async ({
  page,
}) => {
  await startPlan(page, { now: '30', change: '15' });
  await choice(page, 'It should go').selectOption({ label: 'Down' });
  await expect(
    choice(page, 'How sure you want to be').locator('option:checked'),
  ).toHaveText('80 percent');
  // 30 - 30 = 0, so twice the change is left out.
  await expectRows(page, [
    ['7.5', '30 22.5', '540', '7'],
    ['15, yours', '30 15', '121', '7'],
  ]);
  await expectCounts(page, ['121 in each group', '7 days', '0 to watch']);
});

test('AC-17: from 10 to 12 takes 3,841 in each group and 14 days', async ({
  page,
}) => {
  await startPlan(page, { people: '' });
  await type(page, PEOPLE, '600');
  await expect(
    result(page).getByRole('row').filter({ hasText: '2, yours' }),
  ).toContainText('3,841');
  const [, mine] = await readRows(page);
  expect(mine).toEqual(['2, yours', '10 12', '3,841', '14']);
  await expectCounts(page, ['3,841 in each group', '14 days', '0 to watch']);
  await expect(
    result(page).getByText(
      "Two groups of the same size. Full weeks, so that every day of the week counts the same. There is a 5 percent chance of seeing a difference that isn't there.",
    ),
  ).toBeVisible();
});

test('AC-18: the table has half, twice and three times my change', async ({
  page,
}) => {
  await startPlan(page);
  await expect(result(page).getByRole('columnheader')).toHaveText([
    'Change',
    'From and to',
    'In each group',
    'Days',
  ]);
  await expectRows(page, [
    ['1', '10 11', '14,751', '56, too long'],
    ['2, yours', '10 12', '3,841', '14'],
    ['4', '10 14', '1,035', '7'],
    ['6', '10 16', '492', '7'],
  ]);
  // It is too long only when I can't wait for it.
  await type(page, DAYS, '56');
  await expect(result(page).getByText('too long')).toHaveCount(0);
});

test('AC-19: a test of 9 weeks says to trust it less', async ({ page }) => {
  // 7682 / 137 = 56.1 days, so 63. 7682 / 138 = 55.7 days, so 56.
  await startPlan(page, { people: '137', days: '63' });
  await expect(result(page).getByText(LONG)).toBeVisible();
  await expectCounts(page, ['3,841 in each group', '63 days', '0 to watch']);
  await expectReady(page);
  await type(page, PEOPLE, '138');
  await expectCounts(page, ['3,841 in each group', '56 days', '0 to watch']);
  await expect(result(page).getByText(LONG)).toHaveCount(0);
});

test('AC-20: the table is copied as Markdown', async ({ page }) => {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await startPlan(page);
  const text = await copied(page, 'Copy table');
  const lines = text.trimEnd().split('\n');
  expect(lines.slice(0, 2)).toEqual([
    '| Change | From and to | In each group | Days |',
    '| --- | --- | --- | --- |',
  ]);
  const rows = lines.slice(2).map((line) => {
    const [change, fromTo, ...others] = line
      .replace(/^\| | \|$/g, '')
      .split(' | ');
    return [change, numbersIn(fromTo), ...others];
  });
  expect(rows).toEqual([
    ['1', '10 11', '14,751', '56, too long'],
    ['2, yours', '10 12', '3,841', '14'],
    ['4', '10 14', '1,035', '7'],
    ['6', '10 16', '492', '7'],
  ]);
});

test('AC-21: a test that takes too long names the change that fits', async ({
  page,
}) => {
  // 7682 / 50 = 153.6 days, so 154
  await startPlan(page, { people: '50' });
  await expectCallout(
    page,
    'This takes 154 days, but you can only wait 28. In that time, you can only see a change of 5 or more.',
  );
  await expectStatus(page, 'It would never finish');
  await expect(
    result(page).getByRole('row').filter({ hasText: '2, yours' }),
  ).toContainText('154, too long');
  await expectGoTo(page, 'Go to the change', CHANGE);
});

test('AC-22: the change that the callout names does fit', async ({ page }) => {
  await startPlan(page, { people: '50' });
  // 712 x 2 / 50 = 28.5 days, so 35
  await type(page, CHANGE, '4.9');
  await expectCallout(
    page,
    'This takes 35 days, but you can only wait 28. In that time, you can only see a change of 5 or more.',
  );
  // 686 x 2 / 50 = 27.4 days, so 28
  await type(page, CHANGE, '5');
  await expectReady(page);
});

test('AC-23: a test takes at least a whole week', async ({ page }) => {
  await startPlan(page, { people: '50', days: '5' });
  await expectCallout(
    page,
    'This takes 154 days, but you can only wait 5. A test takes at least one full week.',
  );
  await expectStatus(page, 'It would never finish');
  await expectGoTo(page, 'Go to the days', DAYS);
});

test('AC-24: with 1 person a day no change is large enough', async ({
  page,
}) => {
  await startPlan(page, { people: '1', days: '7' });
  await expectCallout(
    page,
    'This takes 7,686 days, but you can only wait 7. No change is large enough to see in that time.',
  );
  await expectStatus(page, 'It would never finish');
  await expectGoTo(page, 'Go to the people', PEOPLE);
});

test('AC-25: no clear difference needs something to do too', async ({
  page,
}) => {
  await startPlan(page);
  const name = 'If there is no clear difference';
  for (const nothing of ['', '   ']) {
    await type(page, name, nothing);
    await expectCallout(
      page,
      'What will you do if there is no clear difference?',
    );
    await expectStatus(page, 'Say what you will do');
    await expectGoTo(page, 'Go to that result', name);
  }
  await type(page, name, 'We keep the long form');
  await expectReady(page);
});

test('AC-26: the same for every result needs no test', async ({ page }) => {
  await startPlan(page);
  const name = 'If there is no clear difference';
  for (const same of [
    'Everyone gets the short form',
    'everyone gets  the SHORT form.',
  ]) {
    await type(page, 'If it is worse', same);
    await type(page, name, same);
    await expectCallout(
      page,
      'You would do the same thing no matter what. Do it now, or change what you will do.',
    );
    await expectStatus(page, 'Skip the test');
    await expectGoTo(page, 'Go to that result', name);
  }
  await type(page, name, 'We keep the long form');
  await expectReady(page);
});

test('AC-27: a number to watch needs a name and a point to stop', async ({
  page,
}) => {
  await startPlan(page, { rows: [{ name: 'Returns' }] });
  const name = 'Number to watch, number to watch 1';
  const stop = 'Stop when, number to watch 1';
  await expectCallout(page, 'When is "Returns" so bad that you stop?');
  await expectStatus(page, 'Say when to stop');
  await expectGoTo(page, 'Go to number to watch 1', stop);
  await type(page, stop, 'More than 8 of 100 orders');
  await expectReady(page);

  await type(page, name, '');
  await expectCallout(
    page,
    'Number to watch 1 has no name. What must not get worse?',
  );
  await expectStatus(page, 'Say when to stop');
  await expectGoTo(page, 'Go to number to watch 1', name);
});

test('AC-28: the callout leads through a new plan until it is ready', async ({
  page,
}) => {
  await tool.start(page, [{ title: 'Mine' }]);
  for (const [message, action, name, text] of [
    [
      'What will one group see that the other does not?',
      'Go to what to test',
      'What to test',
      'A form without the phone number',
    ],
    [
      'What will people do when it works? Choose one thing.',
      'Go to what you count',
      'What you count',
      'Visitors who finish their order',
    ],
    ['How many people out of 100 do it now?', 'Go to now', NOW, '10'],
    [
      'What is the smallest change that you would act on?',
      'Go to the change',
      CHANGE,
      '2',
    ],
    [
      'How many people a day can be in the test?',
      'Go to the people',
      PEOPLE,
      '600',
    ],
    ['How many days can you wait for an answer?', 'Go to the days', DAYS, '28'],
    [
      'What will you do if it is better?',
      'Go to that result',
      'If it is better',
      'Everybody gets it',
    ],
    [
      'What will you do if there is no clear difference?',
      'Go to that result',
      'If there is no clear difference',
      'We keep the long form',
    ],
    [
      'What will you do if it is worse?',
      'Go to that result',
      'If it is worse',
      'We ask five people why',
    ],
  ]) {
    await expectCallout(page, message);
    await expectGoTo(page, action, name);
    await type(page, name, text);
  }
  await expectReady(page);
});

test('AC-29: a refresh keeps the work and the open plan', ({ page }) =>
  check.refresh(page));

test('AC-30: a failed save says so and keeps the work', ({ page }) =>
  check.failedSave(page));

test('AC-31: in two tabs, either version can be kept', ({ page }) =>
  check.twoTabs(page));

test('AC-32: work that cannot be read is kept until "Start again"', ({
  page,
}) => check.damaged(page));

test('AC-33: a ready plan is copied as Markdown', ({ page }) =>
  check.markdown(page));

test('AC-34: the CSV has a row for each number to watch', ({ page }) =>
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

test('AC-47: Undo of an import goes away once an imported plan is changed', ({
  page,
}) => check.undoGone(page));

test('AC-48: the copy and the skill hold the same text', ({ page }) =>
  check.copySkill(page));

test('AC-49: none of my text is in the instructions', ({ page }) =>
  check.noWorkInSkill(page));

test('AC-50: the instructions pasted into Import give one ready plan', ({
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

test('AC-55: a plan is made, copied and deleted by keyboard alone', ({
  page,
}) => check.keyboard(page));

test('AC-56: the page does not scroll sideways, also with long words', ({
  page,
}) => check.narrow(page));

test('AC-57: the samples show every status', ({ page }) => check.samples(page));

test('AC-58: changing a sample leaves my own plans alone', ({ page }) =>
  check.ownApart(page));
