import { readFileSync } from 'node:fs';
import { GUESSES, WHATS } from '../src/tools/ai-cost/guesses.js';
import { sheet, STATUS } from '../src/tools/ai-cost/logic.js';
import { newAmounts } from '../src/tools/ai-cost/sheet.js';
import {
  callout,
  canAdd,
  choice,
  copied,
  field,
  isPhone,
  pasteText,
  press,
  toolFor,
} from './sheet.js';
import { expectOpen, LIVE } from './live.js';
import { expect, test } from './test.js';

// Every criterion in specs/ai-cost.md has a test here or in the tool's own folder. What
// works the same in every tool of this kind is checked by sheet.js.

// The example of the skill.
const GOOD = readFileSync('src/tools/ai-cost/SKILL.md', 'utf8').match(
  /```\n(## [\s\S]*?\n)```/,
)[1];
const TITLE = 'Returns helper';

// The 11 guesses, with these numbers in them: one for all three, or [low, likely, high].
function guesses(numbers = {}) {
  let nr = 0;
  return newAmounts(() => `g${(nr += 1)}`).map((row) => {
    const own = numbers[row.what];
    if (own === undefined) return row;
    const [low, likely, high] = Array.isArray(own) ? own : ['', own, ''];
    return { ...row, low, likely, high };
  });
}
const DAY = 86_400_000;
const daysAgo = (days) =>
  new Date(Date.now() - days * DAY).toISOString().slice(0, 10);
const cells = (...names) =>
  names.flatMap((name) => [
    `Low, ${name}`,
    `Likely, ${name}`,
    `High, ${name}`,
    `Where it comes from, ${name}`,
  ]);

const tool = toolFor(sheet, {
  id: 'ai-cost',
  titleLabel: 'Name of the estimate',
  status: STATUS.pay,
  statuses: Object.values(STATUS),
  main: 'what',
  more: { amounts: guesses(), checked: '100' },
  cell: (page) => field(page, 'What it is for'),
  heading: 'What will the AI cost?',
  good: { title: TITLE, text: GOOD },
  csv: {
    name: 'ai-costs.csv',
    header:
      'estimate,what it is for,how you pay,words or tokens,several steps,currency,price in,price out,price from the cache,price to write to the cache,price for each person,found at,on,why the price is fine,cost of an hour,answers that are checked,guess,low,likely,high,where it comes from,cost of one use,cost of the AI in a month,cost of the time to check,cost of a month,missing,estimate number',
    items: [
      {
        title: 'Writing, all',
        rows: ['=The "new" one'],
        pay: 'person',
        currency: 'USD',
        pricePerson: '20',
        source: 'Contract',
        day: '2027-01-02',
        keep: 'Fixed',
        hour: '30',
        checked: '100',
        amounts: guesses({ people: '10', uses: '100', minutes: '3' }),
      },
    ],
    lines: [
      `Nothing in it,,,Words,,,,,,,,,,,,100,People,,,,,,,,,${STATUS.pay},1`,
      `Nothing in it,,,Words,,,,,,,,,,,,100,Minutes to check one answer,,,,,,,,,${STATUS.pay},1`,
      ...[
        ['People', 10],
        ['Uses', 100],
        ['Minutes to check one answer', 3],
      ].map(
        ([name, likely]) =>
          `"Writing, all","'=The ""new"" one",For each person and month,Words,,USD,,,,,20,Contract,'2027-01-02,Fixed,30,100,${name},,${likely},,,,USD 200.00,"USD 1,500.00","USD 1,700.00",,2`,
      ),
    ],
  },
  skill: 'estimate-ai-cost',
  mustSay: [
    'Never name a price from memory',
    'Always ask for the price with its source and its day',
    'Count every step',
    'Count what the model thinks as what comes out',
    'Always add the time that somebody needs to check',
  ],
  example: { title: TITLE, detail: '8 guesses.' },
  // On a phone each guess is a row that opens first.
  stops: (page) => [
    'What it is for',
    'How do you pay?',
    'Does one use have several steps?',
    'Counted in',
    ...WHATS.map((what) => GUESSES[what].name)
      .filter(
        (name) =>
          !['Tokens for 100 words', 'Steps', 'Added with each step'].includes(
            name,
          ),
      )
      .flatMap((name) => (isPhone(page) ? [name] : cells(name))),
    'Answers that somebody checks',
    'Cost of an hour',
    'Currency',
    'Going in',
    'Coming out',
    'Read from a cache',
    'Written to a cache',
    'Found at',
    'On',
    "Why it's still right",
    'What it costs',
    'Copy table',
    'What it costs, scrolls',
    "What isn't in it",
    'Which guess matters most',
    'How this was worked out',
  ],
  text: 'Type your guesses and the prices that you found. You get the cost of a month as low, likely and high, with every sum. The tool knows no prices. These are written rules, not AI. Nothing here is sent anywhere.',
  samples: 8,
});
const { check, start } = tool;

const NUMBERS = {
  people: ['500', '1,000', '3,000'],
  uses: ['1', '1.5', '3'],
  in: '500',
  out: '500',
  instructions: '1,500',
  cached: '0',
  again: '0',
  minutes: '4',
};
const DONE = {
  title: 'Mine',
  pay: 'tokens',
  unit: 'tokens',
  several: 'no',
  currency: 'USD',
  priceIn: '2',
  priceOut: '8',
  source: 'Our contract',
  day: daysAgo(1),
  hour: '40',
  checked: '10',
};
const mine = (page, { numbers, ...more } = {}) =>
  start(page, [
    { ...DONE, amounts: guesses({ ...NUMBERS, ...numbers }), ...more },
  ]);
const part = (page, name) => page.getByRole('region', { name, exact: true });
const go = (page) => callout(page).getByRole('button').click();
// The cells of a row of the costs.
const costs = (page, name) =>
  part(page, 'What it costs')
    .getByRole('row')
    .filter({ hasText: name })
    .getByRole('cell');
const matters = (page) =>
  part(page, 'Which guess matters most').getByRole('listitem');

test('AC-1: the first estimate is made, open, and ready for its title', ({
  page,
}) => check.first(page));
test('AC-2: a new estimate goes to the top', ({ page }) =>
  check.newOnTop(page));
test('AC-3: a deleted estimate comes back in its place', ({ page }) =>
  check.deleteItem(page));
test('AC-4: a copy is on top, and changes on its own', ({ page }) =>
  check.duplicate(page));
test('AC-5: a title stops at 80 characters, and is never empty', ({ page }) =>
  check.title(page));

// The examples that were worked out by hand, and random numbers, are in
// src/tools/ai-cost/cost.test.js. Here the same sums on the page.
test('AC-6, AC-7: ten steps send 52,500 tokens, and cost what they should', async ({
  page,
}) => {
  await mine(page, {
    several: 'yes',
    priceIn: '2',
    priceOut: '10',
    numbers: {
      people: '100',
      uses: '10',
      in: '400',
      out: '300',
      instructions: '800',
      steps: '10',
      added: '600',
      minutes: '0',
    },
  });
  await press(page, 'How this was worked out');
  await expect(part(page, 'How this was worked out')).toContainText('52,500');
  // 52,500 tokens in for 2 a million and 3,000 out for 10: 0.135 for a use.
  await expect(costs(page, 'The AI, in a month')).toContainText([
    'The AI, in a month',
    '135.00',
    '135.00',
    '135.00',
  ]);
  await expect(
    page.getByText('Here 10 steps cost 2.5 times as much as 10 single uses.'),
  ).toBeVisible();
});

test('AC-8: nobody, all of it from the cache and a price of 0 give numbers', async ({
  page,
}) => {
  await mine(page, {
    priceIn: '0',
    priceCached: '0',
    numbers: { people: '0', cached: '100' },
  });
  await expect(costs(page, 'A month, together')).toContainText([
    'A month, together',
    '0.00',
    '0.00',
    '0.00',
  ]);
  await expect(page.locator('main')).not.toContainText(/NaN|Infinity/);
});

test('AC-9: the low cost takes the highest share from the cache', async ({
  page,
}) => {
  await mine(page, {
    priceCached: '0.2',
    numbers: { people: '1,000', uses: '1', cached: ['0', '50', '90'] },
  });
  const words = await costs(page, 'The AI, in a month').allInnerTexts();
  const [low, likely, high] = words.slice(-3).map(Number);
  expect(low).toBeLessThan(likely);
  expect(likely).toBeLessThan(high);
});

test('AC-10: an empty price gives no result, and names none', async ({
  page,
}) => {
  await mine(page, { priceOut: '' });
  await expect(part(page, 'What it costs')).toHaveCount(0);
  await expect(callout(page)).toContainText(
    'What does a million tokens that come out cost?',
  );
  // Nothing in its place either, such as a price for an example.
  for (const label of ['Going in', 'Coming out'])
    await expect(field(page, label)).not.toHaveAttribute('placeholder');
  await expect(page.locator('main')).not.toContainText(
    /OpenAI|Anthropic|Google|Claude|GPT|Gemini|Mistral|Llama/i,
  );
  await field(page, 'Coming out').fill('0');
  await expect(part(page, 'What it costs')).toBeVisible();
});

test('AC-11: an old price asks to look again, and a reason closes it', async ({
  page,
}) => {
  await mine(page, { day: daysAgo(89) });
  await expect(callout(page)).toHaveCount(0);
  await expect(field(page, "Why it's still right")).toHaveCount(0);
  await field(page, 'On').fill(daysAgo(92));
  await expect(callout(page)).toContainText('Is it still the same?');
  await go(page);
  await expect(field(page, 'Found at')).toBeFocused();
  await field(page, "Why it's still right").fill('A fixed price');
  await expect(callout(page)).toHaveCount(0);
});

test('AC-12: the guess that changes the cost most is on top', async ({
  page,
}) => {
  await mine(page);
  await expect(matters(page)).toHaveText([
    /^People: between USD .* a month\.$/,
    /^Uses: between USD /,
  ]);
  await expect(part(page, 'Which guess matters most')).toContainText(
    "These aren't in this list, because their low and high are the same or make no difference: Goes in",
  );
});

test('AC-13: each sum is there, with its numbers', async ({ page }) => {
  await mine(page);
  await press(page, 'How this was worked out');
  const rows = part(page, 'How this was worked out').getByRole('row');
  // 500 and 1,500 in for 2, and 500 out for 8, for a million: 0.008.
  await expect(rows.filter({ hasText: /^One use/ })).toContainText('0.008');
  // 1,000 people with 1.5 uses.
  await expect(rows.filter({ hasText: 'The AI, in a month' })).toContainText(
    '12',
  );
  await expect(rows.filter({ hasText: 'A month, together' })).toContainText(
    '412',
  );
});

test('AC-14, AC-15: the time to check stands apart, and is in the total', async ({
  page,
}) => {
  await mine(page);
  await expect(costs(page, 'The AI, in a month')).toContainText(['12.00'], {
    useInnerText: true,
  });
  await expect(costs(page, 'The time to check')).toContainText(['400.00']);
  await expect(costs(page, 'A month, together')).toContainText(['412.00']);
  await expect(
    page.getByText(
      'With twice as many people, 2,000, a month costs USD 824.00, likely, with the time to check.',
    ),
  ).toBeVisible();
  await expect(
    page.getByRole('list', { name: 'Counts' }).getByRole('listitem'),
  ).toContainText([
    'USD 412 a month, likely, with the time to check',
    'USD 137',
  ]);
});

test('the table of the costs can be copied', async ({ page }) => {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await mine(page);
  const text = await copied(page, 'Copy table');
  expect(text).toContain('| USD | Low | Likely | High |');
  expect(text).toMatch(/\| A month, together \| .* \| 412\.00 \| .* \|/);
});

test('AC-16: each status has its words, and its button goes there', async ({
  page,
}) => {
  await start(page, [{ title: 'Mine' }]);
  const asks = (words) => expect(callout(page)).toContainText(words);
  const type = async (label, words) => {
    await go(page);
    await expect(field(page, label)).toBeFocused();
    await page.keyboard.type(words);
  };
  await asks('Do you pay for what goes in and out, or for each person');
  await go(page);
  await expect(choice(page, 'How do you pay?')).toBeFocused();
  await choice(page, 'How do you pay?').selectOption(
    'For what goes in and out',
  );
  await expect(page.getByText('who use the AI, in a month')).toBeVisible();
  await choice(page, 'How do you pay?').selectOption(
    'For each person and month',
  );
  await asks('How many people will use it? A guess is fine.');
  await type('Likely, People', '10');
  await field(page, 'Low, People').fill('12');
  await asks('For "People", low is higher than likely.');
  await go(page);
  await expect(field(page, 'Low, People')).toBeFocused();
  await field(page, 'Low, People').fill('8');
  await asks('What does one person cost in a month?');
  await expect(
    page.getByText('who have an account', { exact: true }),
  ).toBeVisible();
  await type('Price for one person in a month', '20');
  await asks('Which currency are these prices in?');
  await type('Currency', 'EUR');
  await asks('Where did you find this price, and when?');
  await type('Found at', 'The offer');
  await field(page, 'On').fill(daysAgo(200));
  await asks('Is it still the same?');
  await field(page, 'On').fill(daysAgo(1));
  await asks(
    'How many minutes does somebody need to check one answer? If nobody does, type 0.',
  );
  await type('Likely, Minutes to check one answer', '2');
  await asks('How often does one person use it in a month?');
  await type('Likely, Uses', '30');
  await asks('What does an hour of the person who checks cost?');
  await type('Cost of an hour', '30');
  await expect(callout(page)).toHaveCount(0);
});
test('AC-17: with everything there, no callout shows', async ({ page }) => {
  await tool.startGood(page);
  await expect(callout(page)).toHaveCount(0);
});

test('a number that is no number says so, and a comma is never guessed', async ({
  page,
}) => {
  await mine(page);
  await field(page, 'Going in').fill('0,15');
  await field(page, 'Going in').press('Tab');
  await expect(
    page.getByText('"0,15" has a comma where a point should be. Write 0.15.'),
  ).toBeVisible();
  await expect(part(page, 'What it costs')).toHaveCount(0);
  await page.goto(tool.path);
  await tool.openImport(page);
  await pasteText(page, GOOD.replace('3.10', '3,15'));
  await expect(canAdd(page)).toContainText(
    '"3,15" under "Price in" has a comma where a point should be.',
  );
});

test('a guess with something in it stays, and says that it does not count', async ({
  page,
}) => {
  await mine(page, {
    several: 'yes',
    numbers: { steps: '4', added: '100' },
  });
  const table = part(page, 'Your guesses');
  await expect(
    page.getByText(/^More steps cost more than the same number of single uses/),
  ).toBeVisible();
  await choice(page, 'Does one use have several steps?').selectOption(
    'No, one question and one answer',
  );
  await expect(
    table.getByText("This doesn't count now, because one use has one step."),
  ).toHaveCount(2);
});

test('R7: a new estimate has every answer checked', async ({ page }) => {
  test.skip(page.viewportSize().width < 700, 'A phone opens a row first');
  await page.goto(tool.path);
  await page.getByRole('button', { name: 'Start your first estimate' }).click();
  await choice(page, 'How do you pay?').selectOption(
    'For each person and month',
  );
  const table = part(page, 'Your guesses');
  for (const [name, typed] of [
    ['People', '10'],
    ['Minutes to check one answer', '4'],
  ])
    await table.getByLabel(`Likely, ${name}`, { exact: true }).fill(typed);
  await expect(field(page, 'Answers that somebody checks')).toHaveValue('100');
});

test('a press is not missed when an emptied guess goes', async ({ page }) => {
  test.skip(page.viewportSize().width < 700, 'A phone opens a row first');
  await mine(page, {
    pay: 'person',
    pricePerson: '20',
    numbers: { uses: '5', minutes: '0' },
  });
  const uses = part(page, 'Your guesses').getByLabel('Likely, Uses', {
    exact: true,
  });
  for (const column of ['Low', 'High'])
    await expect(
      part(page, 'Your guesses').getByLabel(`${column}, Uses`, { exact: true }),
    ).toHaveValue('');
  await uses.fill('');
  await expect(uses).toBeVisible();
  const sums = page.getByRole('button', { name: 'How this was worked out' });
  await expect(sums).toHaveAttribute('aria-expanded', 'false');
  await sums.scrollIntoViewIfNeeded();
  const { x, y, width, height } = await sums.boundingBox();
  await page.mouse.move(x + width / 2, y + height / 2);
  await page.mouse.down();
  await page.mouse.up();
  await expect(sums).toHaveAttribute('aria-expanded', 'true');
  await expect(uses).toHaveCount(0);
});

test('AC-18: a refresh keeps the work and the open estimate', ({ page }) =>
  check.refresh(page));
test('AC-19: when saving fails, a message says so', ({ page }) =>
  check.failedSave(page));
test('AC-20: a change in another tab is never saved over', ({ page }) =>
  check.twoTabs(page));
test('AC-21: saved work that cannot be read is left alone', ({ page }) =>
  check.damaged(page));
test('AC-22: Copy as Markdown gives the layout of the spec', ({ page }) =>
  check.markdown(page));
test('AC-23: the CSV has its columns in order', ({ page }) => check.csv(page));
test('AC-24: a cell with a comma, quotes and "=" stays one cell', ({ page }) =>
  check.csvCell(page));
test('AC-25: a backup asks before it replaces anything', ({ page }) =>
  check.restore(page));
test('AC-26: a file that is no backup changes nothing', ({ page }) =>
  check.badBackup(page));
test('AC-27: a downloaded CSV comes back whole', ({ page }) =>
  check.csvBack(page));
test('AC-28: copied Markdown comes back whole', ({ page }) =>
  check.markdownBack(page));
test('AC-29: import adds, and Undo takes only that back', ({ page }) =>
  check.importAdds(page));
test('AC-30: cancelling an import adds nothing', ({ page }) =>
  check.cancelImport(page));
test('AC-31: a file without the column is refused', ({ page }) =>
  check.wrongFile(page));
test('AC-32: one bad estimate leaves the good one', ({ page }) =>
  check.oneBad(page));
test('AC-33: a file saved by Excel imports', ({ page }) =>
  check.excelFile(page));
test('AC-34: text outside the columns is named', ({ page }) =>
  check.strayText(page));
test('AC-35: a note under the estimate is named', ({ page }) =>
  check.strayNote(page));
test('AC-36: after a change, Undo of an import is gone', ({ page }) =>
  check.undoGone(page));

test('AC-37: the instructions are the skill without its settings', ({ page }) =>
  check.copySkill(page));
test('AC-38: none of my work is in the skill', ({ page }) =>
  check.noWorkInSkill(page));
test('AC-39: the example in the skill imports', ({ page }) =>
  check.skillExample(page));
test('AC-40: the skill says what the tool does', ({ page }) =>
  check.skillRules(page));
test('AC-41: when copying is blocked, the text is selected', ({ page }) =>
  check.blockedCopy(page));
test('AC-42: the skill is one file in a zip', ({ page }) => check.zip(page));
test('AC-43: Tab reaches everything', ({ page }) => check.tabOrder(page));
test('AC-44: everything works with only a keyboard', ({ page }) =>
  check.keyboard(page));
test('AC-45: the longest texts never scroll the page sideways', ({ page }) =>
  check.narrow(page));
test('AC-47: the samples show every status', ({ page }) => check.samples(page));
test('AC-48: the samples leave my own estimates alone', ({ page }) =>
  check.ownApart(page));

// The same work on a build like the live one. What works the same everywhere is tested
// above, on a preview.
test.describe('the live site', () => {
  test.use({ baseURL: LIVE });
  test('AC-46: everything of this tool is there', ({ page }) =>
    expectOpen(page, {
      id: 'ai-cost',
      name: 'AI cost estimator',
      need: 'token cost',
    }));
  test('AC-46: the samples open', ({ page }) => check.samples(page));
  test('AC-46: a CSV comes back whole', ({ page }) => check.csvBack(page));
  test('AC-46: copied Markdown comes back whole', ({ page }) =>
    check.markdownBack(page));
  test('AC-46: import adds, and Undo takes only that back', ({ page }) =>
    check.importAdds(page));
  test('AC-46: the example in the skill imports', ({ page }) =>
    check.skillExample(page));
  test('AC-46: everything works with only a keyboard', ({ page }) =>
    check.keyboard(page));
  test('AC-46: the longest texts never scroll the page sideways', ({ page }) =>
    check.narrow(page));
});
