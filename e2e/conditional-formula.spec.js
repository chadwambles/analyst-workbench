import { readFileSync } from 'node:fs';
import { sheet, STATUS } from '../src/tools/conditional-formula/logic.js';
import { expectOpen, LIVE } from './live.js';
import {
  callout,
  choice,
  extraWidth,
  field,
  isPhone,
  opened,
  press,
  status,
  toolFor,
} from './sheet.js';
import { expect, test } from './test.js';

// Every criterion in specs/conditional-formula.md has a test here or in the tool's own
// folder. What works the same in every tool of this kind is checked by sheet.js. AC-25 is
// in formulas.office.js, which needs a real spreadsheet program.

const GOOD = readFileSync(
  'src/tools/conditional-formula/SKILL.md',
  'utf8',
).match(/```\w*\n(## [\s\S]*?\n)```/)[1];
const IFS =
  '=IFS(B2="","No total yet",B2<100,"Small",AND(B2>=100,B2<=500),"Middle",B2>500,"Large",TRUE,"Check")';
const IF =
  '=IF(B2="","No total yet",IF(B2<100,"Small",IF(AND(B2>=100,B2<=500),"Middle",IF(B2>500,"Large","Check"))))';
// The tool puts its formulas between the choices and the tables.
const WHOLE = GOOD.replace(
  '\n| Column',
  () => `\n1. IFS: \`${IFS}\`\n2. IF in IF: \`${IF}\`\n\n| Column`,
);
const FREE = { op: 'any', a: '', b: '' };
const rule = (id, answer, ...conditions) => ({
  id,
  answer,
  answerKind: 'text',
  ...Object.fromEntries(
    [0, 1, 2].flatMap((at) =>
      Object.entries({ ...FREE, ...conditions[at] }).map(([part, value]) => [
        `${part}${at + 1}`,
        value,
      ]),
    ),
  ),
});
const column = (id, name, cell, kind = 'number') => ({ id, name, kind, cell });
const is = (op, a = '', b = '') => ({ op, a, b });
const TOTAL = [column('c1', 'Total', 'B2')];
const REGION = column('c2', 'Region', 'C2', 'text');
const SIZES = [
  rule('r0', 'None', is('blank')),
  rule('r1', 'Small', is('under', '100')),
  rule('r2', 'Large', is('over', '100')),
];

const tool = toolFor(sheet, {
  id: 'conditional-formula',
  titleLabel: 'Name of the rule set',
  status: STATUS.columns,
  statuses: Object.values(STATUS),
  main: 'otherwise',
  more: {
    otherwiseKind: 'text',
    columns: TOTAL,
    rules: [rule('r1', 'Small', is('under', '100'))],
  },
  filled: 'Small',
  cell: (page) => field(page, 'Otherwise'),
  good: { title: 'Size of an order', text: WHOLE },
  csv: {
    name: 'rule-sets.csv',
    header:
      "name,for,what,total,add up,column 1,kind 1,cell 1,column 2,kind 2,cell 2,column 3,kind 3,cell 3,condition 1,condition 2,condition 3,answer,otherwise,that's fine because,copied,same cell,uses ;,not covered,formula,missing,rule set number",
    items: [
      {
        title: 'Sizes, all',
        rows: ['=Look'],
        keep: 'It is "fine"',
        columns: [...TOTAL, REGION],
        rules: [
          rule('r1', 'Q1', is('under', '100'), is('is', 'North')),
          rule('r2', '=2', is('between', '100', '200')),
        ],
      },
      {
        title: 'No rules',
        rows: [''],
        otherwiseKind: 'empty',
        kind: 'total',
        total: 'count',
        columns: [column('c1', 'Total', 'B2:B9')],
        rules: [],
      },
    ],
    lines: [
      `Nothing in it,Excel,Give each row a label or a number,,,Total,Number,B2,,,,,,,under 100,,,Small,,,,,,2,"'=IFS(B2<100,""Small"")",Say what happens otherwise,1`,
      `"Sizes, all",Excel,Give each row a label or a number,,,Total,Number,B2,Region,Text,C2,,,,under 100,is North,,"""Q1""",'=Look,"It is ""fine""",,,,,"'=IFS(AND(B2<100,C2=""North""),""Q1"",AND(B2>=100,B2<=200),""=2"",TRUE,""=Look"")",,2`,
      `"Sizes, all",Excel,Give each row a label or a number,,,Total,Number,B2,Region,Text,C2,,,,between 100 and 200,anything,,'=2,'=Look,"It is ""fine""",,,,,"'=IFS(AND(B2<100,C2=""North""),""Q1"",AND(B2>=100,B2<=200),""=2"",TRUE,""=Look"")",,2`,
      'No rules,Excel,Add up or count the rows that fit,Count,,Total,Number,B2:B9,,,,,,,,,,,,,,,,,,Add a rule,3',
    ],
  },
  skill: 'build-conditional-formula',
  mustSay: [
    'Write the rules as a table first',
    'Look for a case that no rule covers',
    'Look for a rule that is never reached',
    'Ask what an empty cell gets',
    'the answers on both sides of each limit',
  ],
  example: {
    title: 'Size of an order',
    detail: '1 column, 4 rules.',
  },
  stops: [
    'What do you want?',
    'For',
    'The columns',
    ...[0, 1, 2, 1].flatMap((values, at) => [
      `Condition on Total, rule ${at + 1}`,
      ...['Value', 'Second value']
        .slice(0, values)
        .map((words) => `${words} of Total, rule ${at + 1}`),
      `Answer, rule ${at + 1}`,
      `The answer is, rule ${at + 1}`,
      `Place, rule ${at + 1}`,
      `Delete rule ${at + 1}`,
    ]),
    'Otherwise',
    'Add a rule',
    'Not covered',
    'Try it',
    'Try it, scrolls',
    'Total, in a row of your own',
    'The formula',
    'Copy the IFS formula',
    'IF in IF',
    'My sheet uses ;',
  ],
  heading: 'If this, then that',
  text: 'Fill in your rules as a small table, such as "under 100 is Small". You get one formula, and you see the case that no rule covers and the rule that never counts, before someone else finds them.',
  samples: 14,
});
const { check } = tool;
test('AC-1: the first rule set is made, open, and ready for its title', ({
  page,
}) => check.first(page));
test('AC-2: a new rule set goes to the top', ({ page }) =>
  check.newOnTop(page));
test('AC-3: a deleted rule set comes back in its place', ({ page }) =>
  check.deleteItem(page));
test('AC-4: a copy is on top, and changes on its own', ({ page }) =>
  check.duplicate(page));
test('AC-5: a title stops at 80 characters, and is never empty', ({ page }) =>
  check.title(page));

const part = (page, name) => page.getByRole('region', { name, exact: true });
const rules = (page) => part(page, 'The rules');
const gaps = (page) => part(page, 'Not covered');
const tries = (page) => part(page, 'Try it');
const formula = (page) => part(page, 'The formula');
const formulas = (page) => formula(page).locator('pre').allTextContents();
const rows = async (page) =>
  (await tries(page).getByRole('row').allInnerTexts()).map((row) =>
    row
      .split('\t')
      .map((cell) => cell.trim())
      .join('|'),
  );
const mine = (page, more) =>
  tool.start(page, [
    { title: 'Mine', otherwiseKind: 'empty', columns: TOTAL, ...more },
  ]);
const label = (page, more) => mine(page, { rules: SIZES, ...more });
const expectStatus = async (page, words) => {
  await tool.showList(page);
  await expect(tool.entries(page)).toHaveText([`Mine${words}`]);
  await tool.open(page, 'Mine');
};
test('AC-6: each condition can be chosen for its kind, in three columns and 20 rules', async ({
  page,
}) => {
  await mine(page, {
    columns: [
      column('c1', 'Total', 'B2'),
      column('c3', 'Sent', 'D2', 'date'),
      REGION,
    ],
    rules: Array.from({ length: 19 }, (_, at) =>
      rule(`r${at}`, 'x', is('is', `${at}`)),
    ),
  });
  await press(page, 'Add a rule');
  const options = (name) =>
    choice(page, `Condition on ${name}, rule 20`)
      .locator('option')
      .allTextContents();
  expect(await options('Total')).toEqual([
    'anything',
    'is',
    'is not',
    'under',
    'at most',
    'over',
    'at least',
    'between',
    'is empty',
    'is filled in',
  ]);
  expect(await options('Sent')).toEqual([
    'anything',
    'is',
    'is not',
    'before',
    'up to and including',
    'after',
    'from',
    'between',
    'is empty',
    'is filled in',
  ]);
  expect(await options('Region')).toEqual([
    'anything',
    'is',
    'is not',
    'is empty',
    'is filled in',
  ]);
});

test('AC-7: a rule or a column too many is not added, and a line says the limit', async ({
  page,
}) => {
  await mine(page, {
    columns: [TOTAL[0], REGION, column('c3', 'Weight', 'D2')],
    rules: Array.from({ length: 20 }, (_, at) =>
      rule(`r${at}`, 'x', is('is', `${at}`)),
    ),
  });
  await expect(
    page.getByText('This is full. The limit is 20 rules.'),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Add a rule', exact: true }),
  ).toBeDisabled();
  await page.getByRole('button', { name: 'The columns' }).click();
  await expect(
    page.getByText('This is full. The limit is 3 columns.'),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Add a column' }),
  ).toBeDisabled();
});

test('AC-8: a number or a date that is not one gets a message how to write it', async ({
  page,
}) => {
  await mine(page, { rules: [rule('r1', 'Small', is('under', '$1,200'))] });
  await expect(callout(page)).toContainText('1200');
  await mine(page, {
    columns: [column('c1', 'Sent', 'B2', 'date')],
    rules: [rule('r1', 'Early', is('under', 'Marhc 3'))],
  });
  await expect(callout(page)).toContainText('"Marhc 3"');
  await expect(callout(page)).toContainText('2027-03-03');
  await expectStatus(page, STATUS.condition);
});

test('AC-9: moving a rule changes which one wins, with the mouse and the keyboard', async ({
  page,
}) => {
  await label(page, {
    rules: [
      rule('r1', 'First', is('least', '50')),
      rule('r2', 'Second', is('least', '80')),
    ],
    otherwise: 'None',
    otherwiseKind: 'text',
  });
  await expect(callout(page)).toContainText('Rule 2 is never reached');
  await choice(page, 'Place, rule 2').selectOption('1');
  await page.keyboard.press('Tab');
  await expect
    .poll(() => formulas(page))
    .toContain('=IFS(B2>=80,"Second",B2>=50,"First",TRUE,"None")');
  await expect(rules(page)).not.toContainText('Never reached');
  // And back, with only the keyboard.
  const place = choice(page, 'Place, rule 1');
  await place.focus();
  await page.keyboard.press('2');
  await page.keyboard.press('Tab');
  await expect
    .poll(() => formulas(page))
    .toContain('=IFS(B2>=50,"First",B2>=80,"Second",TRUE,"None")');
});

test('AC-10: a date with a time still fits the day itself', async ({
  page,
}) => {
  await mine(page, {
    columns: [column('c1', 'Sent', 'B2', 'date')],
    rules: [rule('r1', 'Early', is('most', '2027-03-04'))],
    otherwise: 'Late',
    otherwiseKind: 'text',
  });
  expect((await formulas(page))[0]).toBe(
    '=IFS(B2<DATE(2027,3,5),"Early",TRUE,"Late")',
  );
});

test('AC-11, AC-13: what no rule covers is named, until "Otherwise" catches it', async ({
  page,
}) => {
  await label(page);
  await expect(gaps(page)).toContainText('No rule covers exactly 100.');
  await expect(callout(page)).toContainText(
    'No rule covers exactly 100. What should it get?',
  );
  await expectStatus(page, STATUS.otherwise);
  await press(page, 'Go to "Otherwise"');
  await expect(field(page, 'Otherwise')).toBeFocused();
  await page.keyboard.type('Check');
  await page.keyboard.press('Tab');
  await expect(gaps(page)).not.toContainText('No rule covers');
  await expect
    .poll(async () => (await formulas(page))[0])
    .toBe('=IFS(B2="","None",B2<100,"Small",B2>100,"Large",TRUE,"Check")');
  await expectStatus(page, STATUS.ready);
});

test('AC-12: a combination of two columns is named with a value for both', async ({
  page,
}) => {
  await mine(page, {
    columns: [...TOTAL, REGION],
    rules: [
      rule('r0', 'None', is('blank')),
      rule('r1', 'Small', is('under', '100')),
      rule('r2', 'Large', is('least', '100'), is('is', 'North')),
    ],
  });
  await expect(gaps(page)).toContainText(/total .*100.* region/i);
});

test('AC-14: a rule that is never reached is named under the rule', async ({
  page,
}) => {
  await label(page, {
    rules: [
      ...SIZES,
      rule('r3', 'Never', is('between', '150', '200')),
      rule('r4', 'Rest', is('is', '100')),
    ],
  });
  await expect(callout(page)).toContainText('Rule 4 is never reached.');
  await expect(rules(page)).toContainText('Never reached.');
  await expectStatus(page, STATUS.never);
  await press(page, 'Go to rule 4');
  await expect(choice(page, 'Place, rule 4')).toBeFocused();
});

test('AC-15: of two rules that both fit, a line says that the first one wins', async ({
  page,
}) => {
  await label(page, {
    rules: [
      SIZES[0],
      rule('r1', 'Small', is('most', '100')),
      rule('r2', 'Large', is('least', '100')),
    ],
  });
  await expect(gaps(page)).toContainText(
    /fits rule 2 and rule 3\. The first one wins, so it gets "?Small/,
  );
});

test('AC-16: an empty cell gets the answer of "under 100", and the tool says so', async ({
  page,
}) => {
  await label(page, {
    rules: [SIZES[1], rule('r2', 'Large', is('least', '100'))],
  });
  const own = part(page, 'Empty cells');
  await expect(own).toContainText(
    'An empty cell counts as 0, so it gets "Small".',
  );
  await expectStatus(page, STATUS.empty);
  await press(page, 'Go to "Empty cells"');
  const add = own.getByRole('button', { name: 'Add a rule for empty cells' });
  await expect(add).toBeFocused();
  await add.click();
  await expect(field(page, 'Answer, rule 1')).toBeFocused();
  await page.keyboard.type('None');
  await page.keyboard.press('Tab');
  await expect(own).toHaveCount(0);
  await expectStatus(page, STATUS.ready);
});

test('or a reason says why that is fine', async ({ page }) => {
  await label(page, {
    rules: [SIZES[1], rule('r2', 'Large', is('least', '100'))],
  });
  await field(page, "That's fine because").fill('None in stock');
  await expectStatus(page, STATUS.ready);
  await field(page, "That's fine because").fill('');
  await expectStatus(page, STATUS.empty);
});

test('AC-17, AC-23: "Try it" has both sides of each limit, an empty cell and a text', async ({
  page,
}) => {
  await label(page, { otherwise: 'Check', otherwiseKind: 'text' });
  expect(await rows(page)).toEqual([
    'Total|Fits|Gets',
    '99|Rule 2|Small',
    '100|Otherwise|Check',
    '101|Rule 3|Large',
    'empty|Rule 1|None',
    'a text|Rule 3|Large',
    '"100" as a text|Rule 3|Large',
  ]);
  const own = field(page, 'Total, in a row of your own');
  await own.fill('12.5');
  await expect(tries(page)).toContainText('It fits rule 2, so it gets');
  await own.fill('100');
  await expect(tries(page)).toContainText('No rule fits, so it gets');
  // Written another way, it can be a number in the sheet.
  await own.fill('1,200');
  await expect(tries(page)).toContainText('Write it as 1200');
  await expect(tries(page)).not.toContainText('so it gets');
});

test('AC-18: a label gives IFS and IF in IF, with the versions they need', async ({
  page,
}) => {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await tool.startGood(page);
  const own = formula(page);
  await expect(own).toContainText(
    'Excel 2019 or newer, Microsoft 365, Google Sheets',
  );
  await expect(own).toContainText('Excel 2007 or newer, Google Sheets.');
  await own.getByRole('button', { name: 'IF in IF' }).click();
  expect(await formulas(page)).toEqual([IFS, IF]);
  await press(page, 'Copy the IF in IF formula');
  await expect(status(page)).toContainText('Copied.');
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(IF);
});

const SALES = {
  kind: 'total',
  total: 'sum',
  add: 'C2:C500',
  columns: [
    column('c1', 'Sold on', 'A2:A500', 'date'),
    column('c2', 'Region', 'B2:B500', 'text'),
  ],
  rules: [
    rule(
      'r1',
      '',
      is('between', '2027-03-01', '2027-03-31'),
      is('is', 'North'),
    ),
  ],
};
test('AC-19: a total gives SUMIFS, COUNTIFS or AVERAGEIFS', async ({
  page,
}) => {
  await mine(page, SALES);
  const conditions =
    'A2:A500,">="&DATE(2027,3,1),A2:A500,"<"&DATE(2027,4,1),B2:B500,"North")';
  const first = async () => (await formulas(page))[0];
  await expect.poll(first).toBe(`=SUMIFS(C2:C500,${conditions}`);
  await choice(page, 'Which total').selectOption('average');
  await expect.poll(first).toBe(`=AVERAGEIFS(C2:C500,${conditions}`);
  await choice(page, 'Which total').selectOption('count');
  await expect.poll(first).toBe(`=COUNTIFS(${conditions}`);
  await expectStatus(page, STATUS.ready);
  await page.getByLabel('I will copy it').check();
  await expect.poll(first).toContain('$A$2:$A$500');
});

test('AC-20: ranges of another size give no formula, and both are named', async ({
  page,
}) => {
  await mine(page, { ...SALES, add: 'C2:C400' });
  await expect(callout(page)).toContainText('C2:C400');
  await expect(callout(page)).toContainText('A2:A500');
  await expect(formula(page)).toContainText(
    'The formula comes once the ranges have the same size.',
  );
  expect(await formulas(page)).toEqual([]);
  await expectStatus(page, STATUS.ranges);
});

test('AC-21: signs with a meaning mean themselves', async ({ page }) => {
  await mine(page, {
    ...SALES,
    rules: [rule('r1', '', is('any'), is('is', '>5" * or ?'))],
  });
  expect((await formulas(page))[0]).toBe(
    '=SUMIFS(C2:C500,B2:B500,"=>5"" ~* or ~?")',
  );
});

test('AC-22: with ";" the parts have one between them, and 1.5 is 1,5', async ({
  page,
}) => {
  await mine(page, {
    rules: [rule('r1', 'Small', is('under', '1.5'))],
    otherwise: 'Large',
    otherwiseKind: 'text',
  });
  await page.getByLabel('My sheet uses ;').check();
  await expect
    .poll(async () => (await formulas(page))[0])
    .toBe('=IFS(B2<1,5;"Small";TRUE;"Large")');
});

test('AC-24: a formula that is too long for Excel is not given', async ({
  page,
}) => {
  await mine(page, {
    columns: [...TOTAL, REGION, column('c3', 'Speed', 'D2', 'text')],
    rules: Array.from({ length: 20 }, (_, at) =>
      rule(
        `r${at}`,
        '"'.repeat(120),
        is('is', `${at}`),
        is('is', '"'.repeat(80)),
        is('is', '"'.repeat(80)),
      ),
    ),
    otherwise: 'x',
    otherwiseKind: 'text',
  });
  await expect(formula(page)).toContainText('over 8,192 characters');
  expect(await formulas(page)).toEqual([]);
});

const answered = [rule('r1', 'Small', is('under', '100'))];
const STEPS = [
  [STATUS.columns, { columns: [], rules: [] }, 'Column, column 1'],
  [STATUS.rule, { rules: [] }, 'Value of Total, rule 1'],
  [
    STATUS.condition,
    { rules: [rule('r1', 'Small', is('between', '1'))] },
    'Second value of Total, rule 1',
  ],
  [
    STATUS.answer,
    { rules: [rule('r1', '', is('under', '1'))] },
    'Answer, rule 1',
  ],
  [STATUS.ranges, { ...SALES, add: '' }, 'The numbers to add up'],
  [STATUS.otherwise, { rules: answered }, 'Otherwise'],
];
for (const [words, more, goal] of STEPS) {
  test(`AC-26: "${words}" is asked for, and its button goes there`, async ({
    page,
  }) => {
    await mine(page, more);
    await expectStatus(page, words);
    await callout(page).getByRole('button').click();
    await expect(page.getByLabel(goal, { exact: true })).toBeFocused();
  });
}

// What the breaker found.
test('AC-26: with 20 rules, the empty cells only need a reason', async ({
  page,
}) => {
  await mine(page, {
    rules: Array.from({ length: 20 }, (_, at) =>
      rule(`r${at}`, `Up to ${at}`, is('under', `${(at + 1) * 10}`)),
    ),
    otherwise: 'z',
    otherwiseKind: 'text',
  });
  await expectStatus(page, STATUS.empty);
  await expect(callout(page)).toContainText("Say why it's fine.");
  await callout(page).getByRole('button').click();
  await expect(page.getByLabel("That's fine because")).toBeFocused();
});
for (const total of ['count', 'sum'])
  test(`AC-19: a ${total} that leaves out one day has a formula`, async ({
    page,
  }) => {
    await mine(page, {
      kind: 'total',
      total,
      add: 'C2:C500',
      columns: [column('c1', 'Sold on', 'A2:A500', 'date')],
      rules: [rule('r1', '', is('not', '2027-03-04'))],
    });
    await expect
      .poll(async () => (await formulas(page))[0])
      .toContain('DATE(2027,3,4)');
    await expect(formula(page)).not.toContainText('There is no formula');
  });
test('AC-1: the second half of a double click does nothing under the first button', async ({
  page,
}) => {
  await page.goto('/tools/conditional-formula');
  const start = page.getByRole('button', { name: 'Start your first rule set' });
  await start.scrollIntoViewIfNeeded();
  const { x, y, width, height } = await start.boundingBox();
  await page.mouse.dblclick(x + width / 2, y + height / 2);
  // On a phone, the keyboard doesn't jump up.
  if ((page.viewportSize()?.width ?? 0) >= 700)
    await expect(page.locator('[data-title]')).toBeFocused();
  await expect(part(page, 'The columns').locator('[data-row]')).toHaveCount(1);
});

test('the first column of a new rule set has its fields in view, also on a phone', async ({
  page,
}) => {
  await page.goto('/tools/conditional-formula');
  await press(page, 'Start your first rule set');
  await expect(field(page, 'Column, column 1')).toBeVisible();
  await expect(field(page, 'First cell, column 1')).toBeVisible();
});

test('AC-27: with everything there, it is ready and nothing is asked', async ({
  page,
}) => {
  await label(page, { otherwise: 'Check', otherwiseKind: 'text' });
  await expectStatus(page, STATUS.ready);
  await expect(callout(page)).toHaveCount(0);
});

test('an answer says how it was read, and one press changes it', async ({
  page,
}) => {
  await label(page, { otherwise: '', otherwiseKind: 'empty' });
  await field(page, 'Answer, rule 2').fill('Q1');
  await field(page, 'Answer, rule 2').press('Tab');
  await expect(rules(page)).toContainText('The answer is: a cell');
  await expect.poll(async () => (await formulas(page))[0]).toContain('100,Q1');
  await choice(page, 'The answer is, rule 2').selectOption('text');
  await expect
    .poll(async () => (await formulas(page))[0])
    .toContain('100,"Q1"');
  await field(page, 'Otherwise').fill('B9');
  await press(page, 'Make it a text');
  await expect
    .poll(async () => (await formulas(page))[0])
    .toContain('TRUE,"B9"');
});

test('a new rule set is filled in from the first column on', async ({
  page,
}) => {
  await page.goto('/tools/conditional-formula');
  await press(page, 'Start your first rule set');
  await field(page, 'Name of the rule set').fill('Mine');
  await field(page, 'Column, column 1').fill('Total');
  await field(page, 'First cell, column 1').fill('B2');
  await callout(page).getByRole('button', { name: 'Add a rule' }).click();
  await expect(field(page, 'Value of Total, rule 1')).toBeFocused();
  await page.keyboard.type('100');
  await field(page, 'Answer, rule 1').fill('4.50');
  await field(page, 'Otherwise').fill('9');
  await field(page, 'Otherwise').press('Tab');
  await expect
    .poll(async () => (await formulas(page))[0])
    .toBe('=IFS(B2<100,4.50,TRUE,9)');
  await page.waitForTimeout(700);
  await page.reload();
  await expect(field(page, 'Name of the rule set')).toHaveValue('Mine');
  expect((await formulas(page))[0]).toBe('=IFS(B2<100,4.50,TRUE,9)');
});

test('a deleted column takes its conditions along, and Undo brings them back', async ({
  page,
}) => {
  await mine(page, {
    columns: [...TOTAL, REGION],
    rules: [rule('r1', 'x', is('under', '5'), is('is', 'North'))],
    otherwise: 'y',
    otherwiseKind: 'text',
  });
  const first = async () => (await formulas(page))[0];
  const both = '=IFS(AND(B2<5,C2="North"),"x",TRUE,"y")';
  expect(await first()).toBe(both);
  await page.getByRole('button', { name: 'The columns' }).click();
  await press(page, 'Delete column 1');
  await expect.poll(first).toBe('=IFS(C2="North","x",TRUE,"y")');
  await press(page, 'Undo');
  await expect.poll(first).toBe(both);
  // The focus is in the column that came back, and not on the whole page.
  await expect(page.locator('main')).not.toBeFocused();
  await expect(field(page, 'Column, column 1')).toBeFocused();
});

test('Undo from another rule set opens the column that came back', async ({
  page,
}) => {
  await mine(page, {
    columns: [...TOTAL, REGION],
    rules: [rule('r1', 'x', is('under', '5'), is('is', 'North'))],
    otherwise: 'y',
    otherwiseKind: 'text',
  });
  await page.getByRole('button', { name: 'The columns' }).click();
  await press(page, 'Delete column 2');
  if (isPhone(page)) await press(page, 'Back to your rule sets');
  await press(page, 'New rule set');
  await press(page, 'Undo');
  await expect(field(page, 'Column, column 2')).toBeFocused();
});

test('nothing moves under the hands while a value or a reason is typed', async ({
  page,
}) => {
  await label(page, {
    rules: [SIZES[1], rule('r2', 'Large', is('least', '100'))],
  });
  const reason = field(page, "That's fine because");
  const top = async (one) => Math.round((await one.boundingBox()).y);
  await reason.scrollIntoViewIfNeeded();
  await reason.focus();
  const before = await top(reason);
  await page.keyboard.type('None');
  await expect(callout(page)).toHaveCount(0);
  expect(await top(reason)).toBe(before);

  const value = field(page, 'Value of Total, rule 2');
  // Rule 1 has everything under 100, so "is 5" never comes.
  await choice(page, 'Condition on Total, rule 2').selectOption('is');
  await value.fill('');
  // What is asked about an empty one is there before the place is measured.
  await expect(callout(page)).toContainText('behind "is"');
  const place = await top(value);
  await page.keyboard.type('5');
  await expect(callout(page)).toContainText('Rule 2 is never reached.');
  expect(await top(value)).toBe(place);
  await expect(rules(page)).not.toContainText('Never reached.');
  await field(page, 'Otherwise').focus();
  await expect(rules(page)).toContainText('Never reached.');
});

test('AC-28: a refresh keeps the work and the open rule set', ({ page }) =>
  check.refresh(page));
test('AC-29: when saving fails, a message says so', ({ page }) =>
  check.failedSave(page));
test('AC-30: a change in another tab is never saved over', ({ page }) =>
  check.twoTabs(page));
test('AC-31: saved work that cannot be read is left alone', ({ page }) =>
  check.damaged(page));
test('AC-32: Copy as Markdown gives the layout of the spec', ({ page }) =>
  check.markdown(page));
test('AC-33: the CSV has its columns in order', ({ page }) => check.csv(page));
test('AC-34: a cell with a comma, quotes and "=" stays one cell', ({ page }) =>
  check.csvCell(page));
test('AC-35: a backup asks before it replaces anything', ({ page }) =>
  check.restore(page));
test('AC-36: a file that is no backup changes nothing', ({ page }) =>
  check.badBackup(page));
test('AC-37: a downloaded CSV comes back whole', ({ page }) =>
  check.csvBack(page));
test('AC-38: copied Markdown comes back whole', ({ page }) =>
  check.markdownBack(page));
test('AC-39: import adds, and Undo takes only that back', ({ page }) =>
  check.importAdds(page));
test('AC-40: cancelling an import adds nothing', ({ page }) =>
  check.cancelImport(page));
test('AC-41: a file without the column is refused', ({ page }) =>
  check.wrongFile(page));
test('AC-42: one bad rule set leaves the good one', ({ page }) =>
  check.oneBad(page));
test('AC-43: a file saved by Excel imports', ({ page }) =>
  check.excelFile(page));
test('AC-44: text outside the columns is named', ({ page }) =>
  check.strayText(page));
test('AC-45: a note under the rule set is named', ({ page }) =>
  check.strayNote(page));
test('AC-46: after a change, Undo of an import is gone', ({ page }) =>
  check.undoGone(page));
test('AC-47: the instructions are the skill without its settings', ({ page }) =>
  check.copySkill(page));
test('AC-48: none of my work is in the skill', ({ page }) =>
  check.noWorkInSkill(page));
test('AC-49: the example in the skill imports', ({ page }) =>
  check.skillExample(page));
test('AC-50: the skill says what the tool does', ({ page }) =>
  check.skillRules(page));
test('AC-51: when copying is blocked, the text is selected', ({ page }) =>
  check.blockedCopy(page));
test('AC-52: the skill is one file in a zip', ({ page }) => check.zip(page));
test('AC-53: Tab reaches everything', ({ page }) => check.tabOrder(page));
async function byKeyboard({ page }) {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  const { keyboard } = page;
  await page.goto('/tools/conditional-formula');
  const button = (name) => page.getByRole('button', { name, exact: true });
  const go = async (goal) => {
    await goal.focus();
    await keyboard.press('Enter');
  };
  await go(button('Start your first rule set'));
  await opened(page);
  await field(page, 'Column, column 1').focus();
  await keyboard.type('Total');
  await field(page, 'First cell, column 1').focus();
  await keyboard.type('B2');
  await keyboard.press('Tab');
  await go(callout(page).getByRole('button', { name: 'Add a rule' }));
  await expect(field(page, 'Value of Total, rule 1')).toBeFocused();
  await keyboard.type('100');
  await field(page, 'Answer, rule 1').focus();
  await keyboard.type('Small');
  await field(page, 'Otherwise').focus();
  await keyboard.type('Large');
  await keyboard.press('Tab');
  const made = '=IFS(B2<100,"Small",TRUE,"Large")';
  await expect.poll(async () => (await formulas(page))[0]).toBe(made);
  await go(button('Copy the IFS formula'));
  await expect(status(page)).toContainText('Copied.');
  await go(button('Delete rule set'));
  await expect(button('Start your first rule set')).toBeVisible();
  await page.waitForTimeout(200); // Nobody presses the next key sooner.
  await keyboard.press('Tab');
  await expect(button('Undo')).toBeFocused();
  await keyboard.press('Enter');
  await expect.poll(async () => (await formulas(page))[0]).toBe(made);
}
test('AC-54: everything works with only a keyboard', byKeyboard);
test('AC-55: the longest texts never scroll the page sideways', ({ page }) =>
  check.narrow(page));
test('AC-55: neither do the longest rules that can be finished', async ({
  page,
}) => {
  const long = 'x'.repeat(80);
  await mine(page, {
    columns: [
      column('c1', long, 'B2'),
      column('c2', long, 'C2', 'text'),
      column('c3', long, 'D2', 'text'),
    ],
    rules: [1, 2].map((at) =>
      rule(
        `r${at}`,
        'y'.repeat(120),
        is('between', '1', '99999999999999'),
        is('is', long),
        is('not', long),
      ),
    ),
    otherwise: 'z'.repeat(120),
    otherwiseKind: 'text',
  });
  await expect(tries(page).getByRole('table')).toBeVisible();
  expect(await extraWidth(page)).toBeLessThanOrEqual(0);
  await expect(field(page, 'Answer, rule 1')).toBeVisible();
  expect(await extraWidth(page)).toBeLessThanOrEqual(0);
});

// spreadsheets.spec.js looks through every file of the live site.
// The same work on a build like the live one. What works the same everywhere is tested
// above, on a preview.
test.describe('the live site', () => {
  test.use({ baseURL: LIVE });
  test('AC-56: everything of this tool is there', ({ page }) =>
    expectOpen(page, {
      id: 'conditional-formula',
      name: 'Conditional formula builder',
      need: 'nested if',
    }));
  test('AC-56: the samples open', ({ page }) => check.samples(page));
  test('AC-56: a CSV comes back whole', ({ page }) => check.csvBack(page));
  test('AC-56: copied Markdown comes back whole', ({ page }) =>
    check.markdownBack(page));
  test('AC-56: import adds, and Undo takes only that back', ({ page }) =>
    check.importAdds(page));
  test('AC-56: the example in the skill imports', ({ page }) =>
    check.skillExample(page));
  test('AC-56: everything works with only a keyboard', byKeyboard);
  test('AC-56: the longest texts never scroll the page sideways', ({ page }) =>
    check.narrow(page));
});

test('AC-57: the samples show every status', ({ page }) => check.samples(page));
test('AC-58: samples and own rule sets stay apart', ({ page }) =>
  check.ownApart(page));

test('"Copy" right after typing gives the formula of what was typed', async ({
  page,
}) => {
  await label(page);
  await page.waitForTimeout(700);
  await page.evaluate(() => {
    navigator.clipboard.writeText = (text) => {
      window.copied = text;
      return Promise.resolve();
    };
  });
  const answer = field(page, 'Answer, rule 1');
  // On a phone, a rule is folded until it is pressed.
  if (isPhone(page))
    await rules(page)
      .getByRole('button', { name: 'Rule 1', exact: true })
      .click();
  await answer.fill('tiny');
  await formula(page).getByRole('button', { name: /^Copy/ }).first().click();
  expect(await page.evaluate(() => window.copied)).toContain('"tiny"');
});
