import { sheet } from '../src/tools/test-result-reader/logic.js';
import {
  HEADER,
  PAY,
  PAY_TEXT,
  resultOf,
} from '../src/tools/test-result-reader/testResult.js';
import { callout, choice, copied, field, press, toolFor } from './sheet.js';
import { expect, test } from './test.js';

// Every criterion in specs/test-result-reader.md has a test here. What works the
// same in every tool of this kind is checked by sheet.js.

const tool = toolFor(sheet, {
  id: 'test-result-reader',
  titleLabel: 'Name of the test result',
  status: 'Say what you changed',
  statuses: [
    'Say what you changed',
    'Fill in the number of people',
    'Check the planned split',
    'Add what people did',
    'Name every number',
    'Fill in the counts',
    'Check the smallest difference',
    'Pick the main number',
    'Say how many people you planned',
    'Say if anyone looked early',
    'Say when you picked the number',
    'Check the group sizes',
    'Get more people',
    'Look at how it ended',
    'Look at when you picked the number',
    'Ready',
  ],
  table: 'numbers',
  label: 'What people did',
  other: { part: 'oldCount', value: '480' },
  good: { title: PAY.title, text: PAY_TEXT },
  csv: {
    name: 'test-results.csv',
    header: HEADER,
    items: [
      resultOf(
        { title: 'Shop', changed: 'Bigger, greener button', planned: '' },
        ['Paid "now"', { what: '=1+1', oldCount: '', good: 'fewer' }],
      ),
    ],
    // The apostrophe keeps Excel from changing "4,000".
    lines: [
      `Nothing in it,,,,50${','.repeat(20)}Say what you changed,1`,
      `Shop,"Bigger, greener button","'4,000","'4,000",50,,,Nobody looked,Before the test,,,,,1,"Paid ""now""",480,560,More people,Yes,12,14,2,0.5,3.5,Fill in the counts,2`,
      `Shop,"Bigger, greener button","'4,000","'4,000",50,,,Nobody looked,Before the test,,,,,2,'=1+1,,560,Fewer people,No,,,,,,Fill in the counts,2`,
    ],
  },
  skill: 'read-test-result',
  // The spec has the rules, not the exact words. SKILL.md has to use these.
  mustSay: [
    'Never call a result proven',
    'Never make up a count',
    'Never say a difference without its range',
    'Newcombe',
    'leave the range out',
  ],
  // The example under "Exports" in the spec.
  example: { title: PAY.title, detail: '2 numbers.' },
  stops: [
    'What you changed',
    'People with the old version',
    'People with the new version',
    'Planned for the new version',
    'Smallest difference that matters',
    ...[1, 2].flatMap((number) => [
      `What people did, number ${number}`,
      `Old version, number ${number}`,
      `New version, number ${number}`,
      `Better is, number ${number}`,
      `Main number, number ${number}`,
      `Delete number ${number}`,
    ]),
    'Add a number',
    'Add several at once',
    'People you planned',
    'Did anyone look before the end',
    'When you picked the main number',
    'Why the group sizes are fine',
    'Why so few people is fine',
    'Why the end is fine',
    'Why picking it later is fine',
    'What you can say',
    'Copy result',
    'Copy as plain text',
    'The numbers side by side',
    'The numbers side by side, scrolls',
  ],
  absent: [
    'Why the group sizes are fine',
    'Why so few people is fine',
    'Why the end is fine',
    'Why picking it later is fine',
  ],
  heading: 'What does the test really say?',
  text: "Ran an A/B test? Type how many people saw each version, and how many did what you hoped for. The tool shows the difference, the range it is likely in, and what you can and can't say. It also checks how the test was run: the size of the groups, when it ended, and when you picked the number that decides.",
  samples: 20,
});
const { check } = tool;

test('AC-1: the first test result is made, open, and ready for its title', ({
  page,
}) => check.first(page));

test('AC-2: a new test result goes to the top', ({ page }) =>
  check.newOnTop(page));

test('AC-3: a deleted test result comes back in its place', ({ page }) =>
  check.deleteItem(page));

test('AC-4: a copy is on top, and changes on its own', ({ page }) =>
  check.duplicate(page));

test('AC-5: a title stops at 80 characters, and is never empty', ({ page }) =>
  check.title(page));

test('AC-6: a new number is at the end, ready to type in', ({ page }) =>
  check.addRow(page));

test('AC-7: a deleted number comes back in its place', ({ page }) =>
  check.deleteRow(page));

test('AC-8: rows from a spreadsheet are added at once, and Undo takes them away', ({
  page,
}) => check.addSeveral(page));

test('AC-9: a pasted row that does not fit is named, and nothing is added', ({
  page,
}) => check.badSeveral(page));

test('AC-10: a test result with 20 numbers is full, and says so', ({ page }) =>
  check.full(page));

const REASON = 'One server was down for a day.';
const FLAG =
  'Don\'t decide on this yet. There is a problem with how the test was run. See "Keep in mind" below.';
const MILLION = { old: '1,000,000', new: '1,000,000', planned: '2,000,000' };

// Opens a test result called "Mine". See resultOf in testResult.js.
const startResult = (page, ...parts) => tool.start(page, [resultOf(...parts)]);
async function type(page, name, text) {
  await field(page, name).fill(text);
  await field(page, name).press('Tab');
}
const choose = (page, name, label) =>
  choice(page, name).selectOption({ label });
const expectCallout = (page, message) =>
  expect(callout(page).getByText(message, { exact: true })).toBeVisible();
// The button in the callout goes to this field.
async function expectGoTo(page, name, box) {
  await callout(page).getByRole('button', { name, exact: true }).click();
  await expect(box).toBeFocused();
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
const region = (page, name) => page.getByRole('region', { name, exact: true });
const say = (page) => region(page, 'What you can say');
const points = (page) => say(page).getByRole('listitem');
const sideBySide = (page) =>
  page.getByRole('table', { name: 'The numbers side by side', exact: true });
// The rows of the table, with its headings first.
const expectTable = (page, rows) =>
  expect
    .poll(() =>
      sideBySide(page)
        .locator('tr')
        .evaluateAll((lines) =>
          lines.map((line) =>
            [...line.querySelectorAll('th, td')].map((cell) =>
              cell.textContent.trim(),
            ),
          ),
        ),
    )
    .toEqual([
      [
        'What people did',
        'Old version',
        'New version',
        'Difference',
        'Likely range',
        'What it says',
      ],
      ...rows,
    ]);

test('AC-11: it asks what changed, and then for whole people', async ({
  page,
}) => {
  await startResult(page, { changed: '  ', old: '0', new: '4.5' });
  await expectCallout(
    page,
    "What did people with the new version see that the others didn't?",
  );
  await expectStatus(page, 'Say what you changed');
  const changed = field(page, 'What you changed');
  await expectGoTo(page, 'Go to "What you changed"', changed);
  await type(page, 'What you changed', 'A new button');

  await expectCallout(
    page,
    'How many people were in the test with the old version? Use a whole number, such as 4,000. Count people, not visits.',
  );
  await expectStatus(page, 'Fill in the number of people');
  const old = field(page, 'People with the old version');
  await expectGoTo(page, 'Go to "People with the old version"', old);
  await type(page, 'People with the old version', '4,000');

  await expectCallout(
    page,
    'How many people were in the test with the new version? Use a whole number, such as 4,000. Count people, not visits.',
  );
  await expectStatus(page, 'Fill in the number of people');
  const added = field(page, 'People with the new version');
  await expectGoTo(page, 'Go to "People with the new version"', added);
  await type(page, 'People with the new version', '4,000');
  await expectReady(page);
});

test('AC-12: a split of 0 or 100 is not a test', async ({ page }) => {
  await startResult(page);
  for (const split of ['0', '100']) {
    await type(page, 'Planned for the new version', split);
    await expectCallout(
      page,
      'What percent of people were supposed to get the new version? Use a number from 1 to 99. An even split is 50.',
    );
    await expectStatus(page, 'Check the planned split');
  }
  const split = field(page, 'Planned for the new version');
  await expectGoTo(page, 'Go to "Planned for the new version"', split);
  await type(page, 'Planned for the new version', '50');
  await expectReady(page);
});

test('AC-13: no more people can do it than there were', async ({ page }) => {
  await startResult(page, {}, ['A', { newCount: '4,001' }]);
  await expectCallout(
    page,
    'How many of the 4,000 people with the new version did this: "Paid for an order"? Use a whole number, up to 4,000.',
  );
  await expectStatus(page, 'Fill in the counts');
  const count = field(page, 'New version, number 2');
  await expectGoTo(page, 'Go to number 2', count);
  await type(page, 'New version, number 2', '4,000');
  await expectReady(page);
});

test('AC-14: 4,000 with a comma is 4000', async ({ page }) => {
  await startResult(page, { old: '4,000', new: '4000' });
  await expectReady(page);
  await expect(
    page.getByRole('list', { name: 'Counts' }).getByRole('listitem').nth(1),
  ).toHaveText('8,000 people');
  await expect(say(page)).toContainText('480 of 4,000 people');
  await expect(say(page)).toContainText('560 of 4,000 with the new version');
});

test('AC-15: the smallest difference is a number, or empty', async ({
  page,
}) => {
  await startResult(page);
  for (const matters of ['0', 'one']) {
    await type(page, 'Smallest difference that matters', matters);
    await expectCallout(
      page,
      'How many points does a difference have to be before it matters to you? Use a number from 0.01 to 100, such as 1, or leave it empty. From 10 to 12 percent is 2 points.',
    );
    await expectStatus(page, 'Check the smallest difference');
  }
  const matters = field(page, 'Smallest difference that matters');
  await expectGoTo(page, 'Go to "Smallest difference that matters"', matters);
  await type(page, 'Smallest difference that matters', '');
  await expectReady(page);
});

test('AC-16: with two numbers, exactly one is the main one', async ({
  page,
}) => {
  await startResult(page, {}, [{ main: 'no' }, 'Asked for help']);
  await expectCallout(
    page,
    'Which number decides? Choose "Yes" under "Main number" for one of them.',
  );
  await expectStatus(page, 'Pick the main number');
  const first = choice(page, 'Main number, number 1');
  await expectGoTo(page, 'Go to number 1', first);
  await choose(page, 'Main number, number 1', 'Yes');
  await expectReady(page);

  await choose(page, 'Main number, number 2', 'Yes');
  await expectCallout(
    page,
    'There are 2 main numbers. Only one can decide. Which one did you pick before the test?',
  );
  await expectStatus(page, 'Pick the main number');
  const second = choice(page, 'Main number, number 2');
  await expectGoTo(page, 'Go to number 2', second);

  await press(page, 'Delete number 2');
  await choose(page, 'Main number, number 1', 'No');
  await expectReady(page);
});

test('AC-17: 480 and 560 of 4,000 is up 2 points, with a range', async ({
  page,
}) => {
  await startResult(page);
  await expect(say(page)).toContainText(
    'Paid for an order: 480 of 4,000 people with the old version (12 percent), and 560 of 4,000 with the new version (14 percent).',
  );
  await expect(say(page)).toContainText(
    'The new version did better: up 2 points. The real difference is likely a rise of 0.5 to 3.5 points.',
  );
});

test('AC-18: the table has the published range', async ({ page }) => {
  await startResult(page, { old: '80', new: '70', planned: '150' }, [
    { oldCount: '48', newCount: '56' },
  ]);
  await expectTable(page, [
    [
      'Paid for an order',
      '60 percent (48)',
      '80 percent (56)',
      '+20',
      '+5.2 to +33.4',
      'Better',
    ],
  ]);
  await expect(
    region(page, 'The numbers side by side').getByText(
      'Differences are in points: from 10 to 12 percent is 2 points. The range is a 95 percent range: if you ran the same test many times, about 95 out of 100 of those ranges would include the real difference.',
      { exact: true },
    ),
  ).toBeVisible();
});

test('AC-19: more is worse when fewer is good', async ({ page }) => {
  await startResult(page);
  await choose(page, 'Better is, number 1', 'Fewer people');
  await expect(say(page)).toContainText(
    'The new version did worse: up 2 points.',
  );
});

test('AC-20: a range that holds 0 is too close to call', async ({ page }) => {
  await startResult(page, {}, [{ newCount: '500' }]);
  await expect(say(page)).toContainText(
    'Too close to call: up 0.5 points. The real difference is likely between a drop of 0.9 points and a rise of 1.9 points.',
  );
  // That both do the same is only there as something you can't say.
  await expect(points(page)).toHaveText([
    "This test doesn't show which version is better.",
    '"Both versions perform the same."',
    '"The new version is better, because it was ahead."',
  ]);
  await expect(say(page)).toContainText(
    /which version is better\.\s*You can't say\s*"Both versions perform the same\."/,
  );
});

test('AC-21: a difference of 0.02 points is not 0', async ({ page }) => {
  await startResult(page, MILLION, [
    { oldCount: '200,000', newCount: '200,200' },
  ]);
  await expect(say(page)).toContainText('Too close to call: up 0.02 points.');
  await expectTable(page, [
    [
      'Paid for an order',
      '20 percent (200,000)',
      '20.02 percent (200,200)',
      '+0.02',
      '-0.09 to +0.13',
      'Too close to call',
    ],
  ]);
});

test('AC-22: the result says how the range compares with what matters', async ({
  page,
}) => {
  await startResult(page);
  await expect(say(page)).not.toContainText('matters to you');
  await type(page, 'Smallest difference that matters', '1');
  await expect(say(page)).toContainText(
    'It could also be less than the 1 point that matters to you.',
  );
  // 10 to 14 percent, with a range of 2.6 to 5.4.
  await type(page, 'Old version, number 1', '400');
  await expect(say(page)).toContainText(
    'Even at the low end, that is at least the 1 point that matters to you.',
  );
  await type(page, 'Old version, number 1', '560');
  await expect(say(page)).toContainText(
    'A difference that matters to you is still possible. This test was too small to rule it out.',
  );
});

test('AC-23: nothing is ever proven', async ({ page }) => {
  await startResult(page, { matters: '1' }, ['Paid for an order', 'B']);
  for (const count of ['560', '480', '9']) {
    await type(page, 'New version, number 1', count);
    await expect(say(page)).toContainText(`and ${count} of 4,000 with`);
    await expect(say(page)).not.toContainText(/proven/i);
  }
});

test('AC-24: groups of another size need a reason, and it stays in the result', async ({
  page,
}) => {
  const line =
    'The groups were not the size they should be: 4,000 and 3,600, instead of about 3,800 and 3,800.';
  await startResult(page, { new: '3,600', planned: '7,600' });
  await expectCallout(
    page,
    '4,000 people had the old version, and 3,600 had the new one. With your split it should be about 3,800 and 3,800. Chance alone rarely makes a gap that big, so something may have gone wrong. If you know why it\'s fine, say so under "Why the group sizes are fine".',
  );
  await expectStatus(page, 'Check the group sizes');
  await expect(points(page).last()).toHaveText(line);
  const why = field(page, 'Why the group sizes are fine');
  await expectGoTo(page, 'Go to "Why the group sizes are fine"', why);
  await type(page, 'Why the group sizes are fine', REASON);
  await expectReady(page);
  await expect(points(page).last()).toHaveText(`${line} Our reason: ${REASON}`);
});

test('AC-25: 5,164 and 4,836 is chance, and one more is not', async ({
  page,
}) => {
  await startResult(page, { old: '5,164', new: '4,836' });
  await expectReady(page);
  await type(page, 'People with the old version', '5,165');
  await type(page, 'People with the new version', '4,835');
  await expectStatus(page, 'Check the group sizes');
});

test('AC-26: 9 people are too few, and 10 are enough', async ({ page }) => {
  await startResult(page, {}, [{ oldCount: '9' }]);
  await expectCallout(
    page,
    '"Paid for an order" has fewer than 10 people who did it, or who didn\'t, with one of the versions. With so few, one or two more change a lot. Get more people, or say why this is enough under "Why so few people is fine".',
  );
  await expectStatus(page, 'Get more people');
  const why = field(page, 'Why so few people is fine');
  await expectGoTo(page, 'Go to "Why so few people is fine"', why);
  await type(page, 'Why so few people is fine', REASON);
  await expectReady(page);
  await type(page, 'Why so few people is fine', '');
  await expectStatus(page, 'Get more people');
  await type(page, 'Old version, number 1', '10');
  await expectReady(page);
});

test('AC-27: it asks for the plan, and 0 means there was none', async ({
  page,
}) => {
  await startResult(page, { planned: '' });
  await expectCallout(
    page,
    'How many people did you plan to include, both versions together? Use a whole number. If nobody planned it, use 0.',
  );
  await expectStatus(page, 'Say how many people you planned');
  const planned = field(page, 'People you planned');
  await expectGoTo(page, 'Go to "People you planned"', planned);
  await type(page, 'People you planned', '0');
  await expectCallout(
    page,
    'Nobody planned how many people to include, so nobody can tell if the test ran long enough. Run it again with a plan, or say why this is fine under "Why the end is fine".',
  );
  await expectStatus(page, 'Look at how it ended');
});

test('AC-28: a test that ended early needs a reason', async ({ page }) => {
  await startResult(page, { old: '3,800', new: '3,800', planned: '10,000' });
  await expectCallout(
    page,
    'You planned for 10,000 people, and there were 7,600. Let the test run to the end, or say why this is fine under "Why the end is fine".',
  );
  await expectStatus(page, 'Look at how it ended');
  // 7,600 is exactly 95 percent of 8,000.
  await type(page, 'People you planned', '8,000');
  await expectReady(page);

  await choose(
    page,
    'Did anyone look before the end',
    'We stopped because of what we saw',
  );
  await expectCallout(
    page,
    'Someone stopped the test because of what they saw. A good moment can be luck. Run it again, or say why this is fine under "Why the end is fine".',
  );
  await expectStatus(page, 'Look at how it ended');
  const why = field(page, 'Why the end is fine');
  await expectGoTo(page, 'Go to "Why the end is fine"', why);
  await type(page, 'Why the end is fine', REASON);
  await expectReady(page);
});

test('AC-29: looking and going on is only named', async ({ page }) => {
  await startResult(page, { looked: '' });
  await expectCallout(
    page,
    'Did anyone look at the results before the test ended? A test that is stopped at a good moment looks better than it is.',
  );
  await expectStatus(page, 'Say if anyone looked early');
  const looked = choice(page, 'Did anyone look before the end');
  await expectGoTo(page, 'Go to "Did anyone look before the end"', looked);
  await choose(
    page,
    'Did anyone look before the end',
    'Someone looked, and we kept going',
  );
  await expectReady(page);
  await expect(points(page).last()).toHaveText(
    'Someone looked at the results before the end, but the test kept going.',
  );
  await expect(say(page)).not.toContainText(FLAG);
});

test('AC-30: when the main number was picked matters', async ({ page }) => {
  const label = 'When you picked the main number';
  await startResult(page, { picked: '' }, ['Paid for an order', 'B']);
  await expectCallout(
    page,
    'You counted 2 numbers. When did you pick "Paid for an order" as the main one?',
  );
  await expectStatus(page, 'Say when you picked the number');
  await expectGoTo(page, `Go to "${label}"`, choice(page, label));
  await choose(page, label, 'After seeing the results');
  await expectCallout(
    page,
    'You picked "Paid for an order" after seeing the results. With 2 numbers, one can look good by luck. Test it again, or say why this is fine under "Why picking it later is fine".',
  );
  await expectStatus(page, 'Look at when you picked the number');
  const why = field(page, 'Why picking it later is fine');
  await expectGoTo(page, 'Go to "Why picking it later is fine"', why);
  await type(page, 'Why picking it later is fine', REASON);
  await expectReady(page);
});

test('AC-31: a result with a flag starts by saying not to decide yet', async ({
  page,
}) => {
  await startResult(page, { planned: '0' });
  // Right after the title.
  await expect(say(page)).toContainText(
    /Mine\s*Don't decide on this yet\. There is a problem with how the test was run\. See "Keep in mind" below\.\s*What we changed/,
  );
  await type(page, 'Why the end is fine', REASON);
  await expect(say(page)).not.toContainText("Don't decide");
});

test('AC-32: the result is copied in two ways', async ({ page }) => {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await tool.start(page, [PAY]);
  const text = await copied(page, 'Copy result');
  expect(text).toMatch(/^# Pay button at the top\n\n/);
  expect(text).toContain('\n## You can say\n\n- In this test, a larger share');
  // "Copied." can still be there from the first, so this waits for the text.
  await press(page, 'Copy as plain text');
  const plain = async () => {
    const words = await page.evaluate(() => navigator.clipboard.readText());
    return words.replaceAll('\r\n', '\n');
  };
  await expect.poll(plain).toMatch(/^Pay button at the top\n\n/);
  expect(await plain()).toContain(
    '\nYou can say\n- In this test, a larger share',
  );
  expect(await plain()).not.toMatch(/[#*]/);
});

test('AC-33: every number has a row, and another one is only a maybe', async ({
  page,
}) => {
  await startResult(page, {}, [
    'Paid for an order',
    { what: 'Came back', oldCount: '400' },
    { what: 'Asked for help', oldCount: '92', newCount: '88', good: 'fewer' },
  ]);
  await expectTable(page, [
    [
      'Paid for an order',
      '12 percent (480)',
      '14 percent (560)',
      '+2',
      '+0.5 to +3.5',
      'Better',
    ],
    [
      'Came back',
      '10 percent (400)',
      '14 percent (560)',
      '+4',
      '+2.6 to +5.4',
      'Maybe better. Test it again.',
    ],
    [
      'Asked for help',
      '2.3 percent (92)',
      '2.2 percent (88)',
      '-0.1',
      '-0.8 to +0.6',
      'Too close to call',
    ],
  ]);
});

test('AC-34: three numbers have a chance of 14 percent of a lucky one', async ({
  page,
}) => {
  await startResult(page, {}, ['Paid for an order', 'B', 'C']);
  // 1 - 0.95³ = 0.1426
  await expect(points(page).last()).toHaveText(
    'We counted 3 numbers. Only the main one decides, and the others are ideas for the next test. Even without any real difference, there is a chance of up to about 14 percent that at least one of them looks better or worse.',
  );
});

test('AC-35: a complete test result is ready, with nothing to look at', async ({
  page,
}) => {
  await startResult(page, { planned: '0' });
  const counts = page
    .getByRole('list', { name: 'Counts' })
    .getByRole('listitem');
  await expect(counts).toHaveText(['1 number', '8,000 people', '1 to look at']);
  await type(page, 'People you planned', '8,000');
  await expect(counts).toHaveText(['1 number', '8,000 people', '0 to look at']);
  await expectReady(page);
});

test('AC-36: a refresh keeps the work and the open test result', ({ page }) =>
  check.refresh(page));

test('AC-37: a failed save says so and keeps the work', ({ page }) =>
  check.failedSave(page));

test('AC-38: in two tabs, either version can be kept', ({ page }) =>
  check.twoTabs(page));

test('AC-39: work that cannot be read is kept until "Start again"', ({
  page,
}) => check.damaged(page));

test('AC-40: a ready test result is copied as Markdown', ({ page }) =>
  check.markdown(page));

test('AC-41: the CSV has a row for each number', ({ page }) => check.csv(page));

test('AC-42: a comma, a quote and a formula stay text in the CSV', ({ page }) =>
  check.csvCell(page));

test('AC-43: a restore asks first, and cancelling changes nothing', ({
  page,
}) => check.restore(page));

test('AC-44: a file that is not a backup changes nothing', ({ page }) =>
  check.badBackup(page));

test('AC-45: an exported CSV comes back with nothing lost', ({ page }) =>
  check.csvBack(page));

test('AC-46: copied Markdown can be pasted in', ({ page }) =>
  check.markdownBack(page));

test('AC-47: an import adds to the end, and Undo takes it all back', ({
  page,
}) => check.importAdds(page));

test('AC-48: cancelling adds nothing', ({ page }) => check.cancelImport(page));

test('AC-49: a file that cannot be used says why and adds nothing', ({
  page,
}) => check.wrongFile(page));

test('AC-50: one with a problem is named, and the good one is offered', ({
  page,
}) => check.oneBad(page));

test('AC-51: a file saved by Excel, in another order, is read correctly', ({
  page,
}) => check.excelFile(page));

test('AC-52: text with no column of its own is not lost silently', ({ page }) =>
  check.strayText(page));

test('AC-53: a note in pasted text is named', ({ page }) =>
  check.strayNote(page));

test('AC-54: Undo of an import goes away once an imported test result is changed', ({
  page,
}) => check.undoGone(page));

test('AC-55: the copy and the skill hold the same text', ({ page }) =>
  check.copySkill(page));

test('AC-56: none of my text is in the instructions', ({ page }) =>
  check.noWorkInSkill(page));

test('AC-57: the instructions pasted into Import give one ready test result', ({
  page,
}) => check.skillExample(page));

test('AC-58: the instructions say what the agent must not do', ({ page }) =>
  check.skillRules(page));

test('AC-59: a blocked copy says so and selects the text', ({ page }) =>
  check.blockedCopy(page));

test('AC-60: the zip holds one folder with a skill agents accept', ({ page }) =>
  check.zip(page));

test('AC-61: Tab reaches everything in the editor, in order, with a full ring', ({
  page,
}) => check.tabOrder(page));

test('AC-62: a test result is made, copied and deleted by keyboard alone', ({
  page,
}) => check.keyboard(page));

test('AC-63: the page does not scroll sideways, also with long words', ({
  page,
}) => check.narrow(page));

test('AC-64: the samples show every status', ({ page }) => check.samples(page));

test('AC-65: changing a sample leaves my own test results alone', ({ page }) =>
  check.ownApart(page));
