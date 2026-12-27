import { readFileSync } from 'node:fs';
import { sheet } from '../src/tools/business-case/logic.js';
import { alert, callout, choice, copied, field, toolFor } from './sheet.js';
import { expect, test } from './test.js';

// Every criterion in specs/business-case.md has a test here. What works the same
// in every tool of this kind is checked by sheet.js.

const GOOD = `## Online booking for the clinic

- **What you want:** Patients book their own appointment online
- **If you do nothing:** The front desk keeps answering 90 calls a day
- **Look ahead:** 3 years
- **Months until it works:** 4
- **Worst difference:** -400
- **Likely difference:** 25200
- **Best difference:** 45200
- **Pays back after:** 18 months

| Amount | Kind | When | Low | Likely | High | Source |
| --- | --- | --- | --- | --- | --- | --- |
| Building it | Cost | Once | 14000 | 18000 | 26000 | Quote from May 3 |
| License | Cost | Each month | 150 | 150 | 200 | Price list |
| Hours at the front desk | Benefit | Each month | 700 | 1100 | 1500 | Counted for two weeks in April |
| Phone contract | Cost of doing nothing | Each month | 300 | 400 | 500 | March invoice |
`;

// The spec doesn't say which case the skill has as its example, so its title and
// the number of its amounts come from the file.
const skillExample = () => {
  const [, text] = readFileSync(
    'src/tools/business-case/SKILL.md',
    'utf8',
  ).match(/```\r?\n(## [\s\S]*?)```/);
  const amounts = text.split('\n').filter((line) => line.startsWith('|'));
  return {
    title: text.match(/^## (.*?)\r?$/m)[1],
    detail: `${amounts.length - 2} amounts.`,
  };
};

const tool = toolFor(sheet, {
  id: 'business-case',
  titleLabel: 'Name of the case',
  status: 'Say what you want to do',
  statuses: [
    'Say what you want to do',
    'Say what doing nothing means',
    'Add an amount',
    'Name every amount',
    'Add a cost',
    'Add a benefit',
    'Fix a number',
    'Put them in order',
    'Give a range',
    'Say where it comes from',
    'It does not pay back',
    'Ready',
  ],
  table: 'amounts',
  label: 'Amount',
  other: { part: 'source', value: 'Quote from May 3' },
  good: { title: 'Online booking for the clinic', text: GOOD },
  csv: {
    name: 'business-cases.csv',
    header:
      'case,what you want,if you do nothing,look ahead,months until it works,another reason,row,amount,kind,when,low,likely,high,source,worst difference,likely difference,best difference,pays back after,missing,case number',
    items: [
      {
        title: 'Shop',
        what: 'Sell, online',
        nothing: 'Nothing changes',
        years: '1',
        months: '0',
        rows: [
          {
            name: 'Shop, first',
            low: '900',
            likely: '1000',
            high: '1500',
            source: 'Quote',
          },
          {
            name: '=1+1',
            kind: 'gain',
            when: 'month',
            low: '100',
            likely: '100',
            high: '100',
          },
        ],
      },
    ],
    // 1200 - 1500, 1200 - 1000 and 1200 - 900. 10 x 100 = 1000
    lines: [
      'Nothing in it,,,3 years,,,,,,,,,,,,,,,Say what you want to do,1',
      'Shop,"Sell, online",Nothing changes,1 year,0,,1,"Shop, first",Cost,Once,900,1000,1500,Quote,-300,200,300,10 months,Say where it comes from,2',
      'Shop,"Sell, online",Nothing changes,1 year,0,,2,\'=1+1,Benefit,Each month,100,100,100,,-300,200,300,10 months,Say where it comes from,2',
    ],
  },
  skill: 'write-business-case',
  mustSay: [
    'Never make up a number.',
    'Ask me for a low, a likely and a high number, and where each one comes from.',
    'Ask me what doing nothing costs.',
  ],
  get example() {
    return skillExample();
  },
  stops: [
    'What you want to do',
    'If you do nothing',
    'Look ahead',
    'Months until it works',
    ...[1, 2, 3, 4].flatMap((number) => [
      `Amount, amount ${number}`,
      `Kind, amount ${number}`,
      `When, amount ${number}`,
      `Low, amount ${number}`,
      `Likely, amount ${number}`,
      `High, amount ${number}`,
      `Source, amount ${number}`,
      `Delete amount ${number}`,
    ]),
    'Add an amount',
    'Add several at once',
    'Does it pay back?',
    'Copy table',
    'Does it pay back?, scrolls',
    'Which guess matters most?',
    'Which guess matters most?, scrolls',
    'Another reason to do it',
  ],
  heading: 'What does doing nothing cost?',
  text: 'Give a low, a likely and a high number for what a plan costs and what it brings in. The tool shows when it pays back, and which guess changes the answer most.',
  samples: 14,
});
const { check } = tool;

test('AC-1: the first case is made, open, and ready for its title', ({
  page,
}) => check.first(page));

test('AC-2: a new case goes to the top', ({ page }) => check.newOnTop(page));

test('AC-3: a deleted case comes back in its place', ({ page }) =>
  check.deleteItem(page));

test('AC-4: a copy is on top, and changes on its own', ({ page }) =>
  check.duplicate(page));

test('AC-5: a title stops at 80 characters, and is never empty', ({ page }) =>
  check.title(page));

test('AC-6: a new amount is at the end, ready to type in', ({ page }) =>
  check.addRow(page));

test('AC-7: a deleted amount comes back in its place', ({ page }) =>
  check.deleteRow(page));

test('AC-8: rows from a spreadsheet are added at once, and Undo takes them away', ({
  page,
}) => check.addSeveral(page));

test('AC-9: a pasted row that does not fit is named, and nothing is added', ({
  page,
}) => check.badSeveral(page));

test('AC-10: a case with 50 amounts is full, and says so', ({ page }) =>
  check.full(page));

// One amount. numbers: [low, likely, high], or one number for all three.
const amount = (name, kind, when, numbers, parts = {}) => {
  const [low, likely, high] = Array.isArray(numbers)
    ? numbers
    : [numbers, numbers, numbers];
  return {
    name,
    kind,
    when,
    low: `${low}`,
    likely: `${likely}`,
    high: `${high}`,
    source: 'A guess',
    ...parts,
  };
};
// The case called "Mine", over 1 year, with a plan that works at once.
const startCase = (page, rows, parts = {}) =>
  tool.start(page, [
    {
      title: 'Mine',
      what: 'Patients book online',
      nothing: 'Nothing changes',
      years: '1',
      months: '0',
      ...parts,
      rows,
    },
  ]);
const BUILDING = amount('Building it', 'cost', 'once', [900, 1000, 1100]);
const HOURS = amount('Hours', 'gain', 'month', 100);
const LICENSE = amount('License', 'cost', 'month', [1, 2, 3]);

const type = async (page, name, text) => {
  await field(page, name).fill(text);
  await field(page, name).press('Tab');
};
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
const payback = (page) => region(page, 'Does it pay back?');
const guesses = (page) => region(page, 'Which guess matters most?');
// What the table in there says: [[cell, ...], ...], with its columns first.
const expectTable = (inside, rows) =>
  expect
    .poll(() =>
      inside
        .getByRole('table')
        .locator('tr')
        .evaluateAll((lines) =>
          lines.map((line) =>
            [...line.querySelectorAll('th, td')].map((cell) =>
              cell.textContent.trim(),
            ),
          ),
        ),
    )
    .toEqual(rows);
const expectResult = (page, rows) =>
  expectTable(payback(page), [
    [
      'Case',
      'If you do it',
      'If you do nothing',
      'Difference',
      'Pays back after',
    ],
    ...rows,
  ]);
const expectGuesses = (page, rows) =>
  expectTable(guesses(page), [
    ['Amount', 'If it is low', 'If it is high', 'Difference'],
    ...rows,
  ]);
const expectWords = (inside, words) =>
  expect(inside.getByText(words, { exact: true })).toBeVisible();
async function expectNoResult(page) {
  await expect(field(page, 'What you want to do')).toBeVisible();
  await expect(payback(page)).toHaveCount(0);
  await expect(guesses(page)).toHaveCount(0);
}

test('AC-11: a case says what it is for, and what doing nothing means', async ({
  page,
}) => {
  await startCase(page, [BUILDING, HOURS], { what: ' ', nothing: '' });
  await expectCallout(page, 'What do you want to do? One line is enough.');
  await expectStatus(page, 'Say what you want to do');
  await pressCallout(page, 'Go to what you want');
  await expect(field(page, 'What you want to do')).toBeFocused();
  await type(page, 'What you want to do', 'Patients book online');

  await expectCallout(page, 'What happens if nobody does anything?');
  await expectStatus(page, 'Say what doing nothing means');
  await pressCallout(page, 'Go to doing nothing');
  await expect(field(page, 'If you do nothing')).toBeFocused();
  await type(page, 'If you do nothing', '   ');
  await expectStatus(page, 'Say what doing nothing means');
  await type(page, 'If you do nothing', 'Nothing changes');
  await expectReady(page);
});

test('AC-12: a mistake in the months shows under the field once I leave it', async ({
  page,
}) => {
  const problem = '"soon" isn\'t a number of months. Write it like 6.';
  const months = field(page, 'Months until it works');
  await startCase(page, [BUILDING, HOURS]);
  await months.fill('soon');
  // The callout says it at once, and the field waits.
  await expectCallout(page, problem);
  await expect(alert(page)).toHaveCount(0);
  await months.press('Tab');
  await expect(alert(page)).toHaveText(problem);
  // Under this field, and not another.
  await expect
    .poll(() =>
      months.evaluate((box) =>
        (box.getAttribute('aria-describedby') ?? '')
          .split(' ')
          .map((id) => document.getElementById(id)?.textContent),
      ),
    )
    .toContain(problem);
  await expectStatus(page, 'Fix a number');
  await expectNoResult(page);
  await pressCallout(page, 'Go to the months');
  await expect(months).toBeFocused();
  await type(page, 'Months until it works', '1');
  await expect(alert(page)).toHaveCount(0);
  await expectReady(page);
});

test('AC-13: it has to work before the time I look ahead is over', async ({
  page,
}) => {
  const problem =
    'It works after 12 months, but you only look 1 year ahead. You would get nothing back.';
  await startCase(page, [BUILDING, HOURS], { reason: 'The law asks for it' });
  await type(page, 'Months until it works', '12');
  await expectCallout(page, problem);
  await expect(alert(page)).toHaveText(problem);
  await expectStatus(page, 'Fix a number');
  await expectNoResult(page);
  await type(page, 'Months until it works', '11');
  await expect(alert(page)).toHaveCount(0);
  await expectReady(page);

  // Looking further ahead puts it right too.
  await type(page, 'Months until it works', '12');
  await expectCallout(page, problem);
  const years = choice(page, 'Look ahead');
  await expect(years.locator('option:checked')).toHaveText('1 year');
  await years.selectOption({ label: '2 years' });
  await expectReady(page);
});

test('AC-14: a number that is missing is named, and the callout goes to it', async ({
  page,
}) => {
  await startCase(page, [HOURS, { ...LICENSE, likely: '' }]);
  await expectCallout(
    page,
    '"License" has no likely number. What do you expect?',
  );
  await expectStatus(page, 'Fix a number');
  await expectNoResult(page);
  await pressCallout(page, 'Go to amount 2');
  const likely = field(page, 'Likely, amount 2');
  await expect(likely).toBeFocused();

  await type(page, 'Likely, amount 2', '18,00');
  await expectCallout(
    page,
    '"18,00" isn\'t an amount. Write it like 1500 or 12.50.',
  );
  await expectStatus(page, 'Fix a number');
  await pressCallout(page, 'Go to amount 2');
  await expect(likely).toBeFocused();
  await type(page, 'Likely, amount 2', '2.50');
  await expectReady(page);
  await expect(payback(page)).toBeVisible();
});

test('AC-58: commas between groups of three count, and stay as typed', async ({
  page,
}) => {
  const likely = field(page, 'Likely, amount 1');
  await startCase(page, [
    { ...BUILDING, low: '18,000', likely: '18,00', high: '1,250,000' },
    HOURS,
  ]);
  await expectCallout(
    page,
    '"18,00" isn\'t an amount. Write it like 1500 or 12.50.',
  );
  await expectStatus(page, 'Fix a number');
  await expectNoResult(page);
  await type(page, 'Likely, amount 1', '20,000');
  await expect(likely).toHaveValue('20,000');
  // A large amount stays on one line, as high as a small one.
  const height = (one) => one.evaluate((element) => element.clientHeight);
  const high = field(page, 'High, amount 1');
  const low = await height(field(page, 'Low, amount 1'));
  expect(await height(high)).toBe(low);
  for (const large of ['2,400,000', '999,999,999.99', '12,500,000']) {
    await high.fill(large);
    expect(await height(high)).toBe(low);
  }
  // In the results too, also on a phone.
  const inResults = page.getByRole('cell', { name: '-12,498,800' }).first();
  await expect(inResults).toBeVisible();
  expect(
    await inResults.evaluate((cell) => {
      const words = document.createRange();
      words.selectNodeContents(cell);
      return words.getClientRects().length;
    }),
  ).toBe(1);
  await high.fill('1,250,000');
  // 12 x 100, less the cost.
  await expectResult(page, [
    ['Worst', '-1,248,800', '0', '-1,248,800', 'Not in 1 year'],
    ['Likely', '-18,800', '0', '-18,800', 'Not in 1 year'],
    ['Best', '-16,800', '0', '-16,800', 'Not in 1 year'],
  ]);
});

test('AC-15: a low number above the likely one is out of order', async ({
  page,
}) => {
  await startCase(page, [HOURS, { ...LICENSE, low: '2.01' }]);
  await expectCallout(
    page,
    'In "License", the low number is higher than the likely one.',
  );
  await expectStatus(page, 'Put them in order');
  await expectNoResult(page);
  await pressCallout(page, 'Go to amount 2');
  // The spec doesn't say to which of the two.
  await expect(page.locator(':focus')).toHaveAttribute(
    'aria-label',
    /^(Low|Likely), amount 2$/,
  );
  // The same number is in order.
  await type(page, 'Low, amount 2', '2');
  await expectReady(page);
  await type(page, 'High, amount 2', '1');
  await expectCallout(
    page,
    'In "License", the likely number is higher than the high one.',
  );
  await expectStatus(page, 'Put them in order');
});

test('AC-16: when every amount is exact, one needs a range', async ({
  page,
}) => {
  await startCase(page, [amount('Building it', 'cost', 'once', 1000), HOURS]);
  await expectCallout(
    page,
    'Every amount is exact. Which one are you least sure of?',
  );
  await expectStatus(page, 'Give a range');
  // It can be worked out, but no guess matters.
  await expect(payback(page)).toBeVisible();
  await expect(guesses(page)).toHaveCount(0);
  await pressCallout(page, 'Go to amount 1');
  // The spec doesn't say to which of its cells.
  await expect(page.locator(':focus')).toHaveAttribute(
    'aria-label',
    /, amount 1$/,
  );
  await type(page, 'High, amount 1', '1100');
  await expectReady(page);
  await expect(guesses(page)).toBeVisible();
});

test('AC-17: every amount says where it comes from', async ({ page }) => {
  await startCase(page, [HOURS, { ...LICENSE, source: '' }]);
  await expectCallout(
    page,
    'Where does "License" come from? A guess is fine, as long as you say whose it is.',
  );
  await expectStatus(page, 'Say where it comes from');
  await pressCallout(page, 'Go to amount 2');
  await expect(field(page, 'Source, amount 2')).toBeFocused();
  await type(page, 'Source, amount 2', 'Guess of the front desk');
  await expectReady(page);
});

test('AC-18: a case with only costs asks for a benefit, and adds one', async ({
  page,
}) => {
  const kind = (number) =>
    choice(page, `Kind, amount ${number}`).locator('option:checked');
  await startCase(page, []);
  await expectCallout(page, 'What will it cost?');
  await expectStatus(page, 'Add an amount');
  await expectNoResult(page);
  await expectCounts(page, ['0 costs', '0 benefits', '0 of doing nothing']);

  await startCase(page, [BUILDING]);
  await expectCallout(
    page,
    'What does it bring in, or what does doing nothing cost?',
  );
  await expectStatus(page, 'Add a benefit');
  await expect(payback(page)).toBeVisible();
  await expectCounts(page, ['1 cost', '0 benefits', '0 of doing nothing']);
  await pressCallout(page, 'Add an amount');
  await expect(field(page, 'Amount, amount 2')).toBeFocused();
  await expect(kind(2)).toHaveText('Benefit');
  await expect(
    choice(page, 'When, amount 2').locator('option:checked'),
  ).toHaveText('Once');
  await expectCounts(page, ['1 cost', '1 benefit', '0 of doing nothing']);

  await startCase(page, [HOURS]);
  await expectCallout(page, 'Nothing costs money yet. What will it cost?');
  await expectStatus(page, 'Add a cost');
  await pressCallout(page, 'Add an amount');
  await expect(field(page, 'Amount, amount 2')).toBeFocused();
  await expect(kind(2)).toHaveText('Cost');
});

test('AC-19: 1000 once and 100 each month pays back after 10 months', async ({
  page,
}) => {
  await startCase(page, [BUILDING, HOURS]);
  // 12 x 100 = 1200, less 1100, 1000 or 900.
  await expectResult(page, [
    ['Worst', '100', '0', '100', '11 months'],
    ['Likely', '200', '0', '200', '10 months'],
    ['Best', '300', '0', '300', '9 months'],
  ]);
  await expectWords(
    payback(page),
    'Compared with doing nothing, over 1 year. Money later counts the same as money now.',
  );
  await expectReady(page);
});

test('AC-20: the same plan that works 2 months later just pays back', async ({
  page,
}) => {
  await startCase(page, [BUILDING, HOURS]);
  await type(page, 'Months until it works', '2');
  // 10 x 100 = 1000. In the best case, 9 x 100 = 900 is there after 2 + 9 months.
  await expectResult(page, [
    ['Worst', '-100', '0', '-100', 'Not in 1 year'],
    ['Likely', '0', '0', '0', '12 months'],
    ['Best', '100', '0', '100', '11 months'],
  ]);
  await expectReady(page);
  // A difference below zero looks different.
  const color = (row) =>
    payback(page)
      .getByRole('row')
      .nth(row)
      .locator('th, td')
      .nth(3)
      .evaluate((cell) => getComputedStyle(cell).color);
  expect(await color(1)).not.toBe(await color(3));
  expect(await color(2)).toBe(await color(3));
});

test('AC-21: what doing nothing costs is money that is saved', async ({
  page,
}) => {
  await startCase(page, [
    amount('Moving', 'cost', 'once', [100, 200, 300]),
    amount('Old contract', 'nothing', 'month', 50),
  ]);
  // 12 x 50 = 600, and 6, 4 or 2 x 50 pays for the move.
  await expectResult(page, [
    ['Worst', '-300', '-600', '300', '6 months'],
    ['Likely', '-200', '-600', '400', '4 months'],
    ['Best', '-100', '-600', '500', '2 months'],
  ]);
  await expectCounts(page, ['1 cost', '0 benefits', '1 of doing nothing']);
  await expectReady(page);
  // Until it works, 6 x 50 = 300 is paid either way.
  await type(page, 'Months until it works', '6');
  await expectResult(page, [
    ['Worst', '-600', '-600', '0', '12 months'],
    ['Likely', '-500', '-600', '100', '10 months'],
    ['Best', '-400', '-600', '200', '8 months'],
  ]);
});

test('AC-22: the worst case has the high costs and the low benefits', async ({
  page,
}) => {
  await startCase(page, [
    amount('Building it', 'cost', 'once', [1000, 2000, 4000]),
    amount('Hours', 'gain', 'month', [100, 200, 300]),
    amount('Old contract', 'nothing', 'month', [10, 20, 30]),
  ]);
  // Worst: 1200 - 4000, and 12 x 10. Likely: 2400 - 2000, and 12 x 20.
  // Best: 3600 - 1000, and 12 x 30. 10 x 220 = 2200, and 4 x 330 = 1320.
  await expectResult(page, [
    ['Worst', '-2,800', '-120', '-2,680', 'Not in 1 year'],
    ['Likely', '400', '-240', '640', '10 months'],
    ['Best', '2,600', '-360', '2,960', '4 months'],
  ]);
});

test('AC-23: a plan that does not pay back needs another reason', async ({
  page,
}) => {
  await startCase(
    page,
    [amount('Building it', 'cost', 'once', [5000, 6000, 7000]), HOURS],
    { years: '3' },
  );
  // 36 x 100 = 3600
  await expectResult(page, [
    ['Worst', '-3,400', '0', '-3,400', 'Not in 3 years'],
    ['Likely', '-2,400', '0', '-2,400', 'Not in 3 years'],
    ['Best', '-1,400', '0', '-1,400', 'Not in 3 years'],
  ]);
  await expectCallout(
    page,
    "In the likely case, it doesn't pay back in 3 years. Is there another reason to do it?",
  );
  await expectStatus(page, 'It does not pay back');
  await pressCallout(page, 'Go to the reason');
  await expect(field(page, 'Another reason to do it')).toBeFocused();
  await type(page, 'Another reason to do it', 'The law asks for it');
  await expectReady(page);
});

test('AC-24: the result is copied as a Markdown table', async ({ page }) => {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await startCase(page, [
    amount('Building it', 'cost', 'once', [0, 2000, 4000]),
    HOURS,
  ]);
  await expect(
    payback(page).getByRole('button', { name: 'Copy table', exact: true }),
  ).toBeVisible();
  const text = await copied(page, 'Copy table');
  expect(text.trimEnd().split('\n')).toEqual([
    '| Case | If you do it | If you do nothing | Difference | Pays back after |',
    '| --- | --- | --- | --- | --- |',
    '| Worst | -2,800 | 0 | -2,800 | Not in 1 year |',
    '| Likely | -800 | 0 | -800 | Not in 1 year |',
    '| Best | 1,200 | 0 | 1,200 | Right away |',
  ]);
});

test('AC-25: the guess that changes the answer most is on top, and named', async ({
  page,
}) => {
  await startCase(page, [
    amount('Building it', 'cost', 'once', [900, 1000, 1200]),
    amount('Hours', 'gain', 'month', [90, 100, 140]),
    amount('Exact', 'gain', 'once', 0),
  ]);
  // Hours: 12 x 90 - 1000, and 12 x 140 - 1000. Building: 1200 - 900, 1200 - 1200.
  await expectGuesses(page, [
    ['Hours', '80', '680', '600'],
    ['Building it', '300', '0', '300'],
  ]);
  await expectWords(
    guesses(page),
    'Look into "Hours" first. It changes the answer most.',
  );
});

test('AC-26: a guess that decides if it pays back is named', async ({
  page,
}) => {
  await startCase(page, [
    amount('Building it', 'cost', 'once', 1000),
    amount('Hours', 'gain', 'month', [50, 100, 140]),
  ]);
  // 12 x 50 - 1000, and 12 x 140 - 1000
  await expectGuesses(page, [['Hours', '-400', '680', '1,080']]);
  await expectWords(
    guesses(page),
    '"Hours" alone decides if this pays back. Look into that one first.',
  );

  // Back from above zero, by a cost.
  await startCase(page, [
    amount('Building it', 'cost', 'once', [500, 1000, 2000]),
    HOURS,
  ]);
  await expectGuesses(page, [['Building it', '700', '-800', '1,500']]);
  await expectWords(
    guesses(page),
    '"Building it" alone decides if this pays back. Look into that one first.',
  );
});

test('AC-27: a small range each month can matter more than a large one once', async ({
  page,
}) => {
  await startCase(
    page,
    [
      amount('Building it', 'cost', 'once', [1000, 1200, 1500]),
      amount('License', 'cost', 'month', [10, 20, 30]),
      HOURS,
    ],
    { years: '3' },
  );
  // The likely difference is 36 x 100 - 1200 - 36 x 20 = 1680.
  // The license changes it by 36 x 10 each way.
  await expectGuesses(page, [
    ['License', '2,040', '1,320', '720'],
    ['Building it', '1,880', '1,380', '500'],
  ]);
  await expectWords(
    guesses(page),
    'Look into "License" first. It changes the answer most.',
  );
  // With 6 months left it is 600 - 1200 - 120 = -720, and 6 x 10 each way.
  await type(page, 'Months until it works', '30');
  await expectGuesses(page, [
    ['Building it', '-520', '-1,020', '500'],
    ['License', '-660', '-780', '120'],
  ]);
});

test('AC-28: a refresh keeps the work and the open case', ({ page }) =>
  check.refresh(page));

test('AC-29: a failed save says so and keeps the work', ({ page }) =>
  check.failedSave(page));

test('AC-30: in two tabs, either version can be kept', ({ page }) =>
  check.twoTabs(page));

test('AC-31: work that cannot be read is kept until "Start again"', ({
  page,
}) => check.damaged(page));

test('AC-32: a ready case is copied as Markdown', ({ page }) =>
  check.markdown(page));

test('AC-33: the CSV has a row for each amount', ({ page }) => check.csv(page));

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

test('AC-46: Undo of an import goes away once an imported case is changed', ({
  page,
}) => check.undoGone(page));

test('AC-47: the copy and the skill hold the same text', ({ page }) =>
  check.copySkill(page));

test('AC-48: none of my text is in the instructions', ({ page }) =>
  check.noWorkInSkill(page));

test('AC-49: the instructions pasted into Import give one ready case', ({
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

test('AC-54: a case is made, copied and deleted by keyboard alone', ({
  page,
}) => check.keyboard(page));

test('AC-55: the page does not scroll sideways, also with long words', ({
  page,
}) => check.narrow(page));

test('AC-56: the samples show every status', ({ page }) => check.samples(page));

test('AC-57: changing a sample leaves my own cases alone', ({ page }) =>
  check.ownApart(page));
