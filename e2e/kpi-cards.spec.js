import { readFile } from 'node:fs/promises';
import { createCard } from '../src/tools/kpi-cards/logic.js';
import { expectItems, showItems } from './frame.js';
import { expect, test } from './test.js';
import {
  expectMenu,
  expectPageEnd,
  expectTabOrder,
  GREEN,
  goToTop,
  headerStops,
  itemStops,
  typeChoice,
  readFocus,
} from './keyboard.js';

// Every criterion in specs/kpi-cards.md has a test here.

const TOOL = '/tools/kpi-cards';
const isPhone = (page) => page.viewportSize().width < 700;
// Without room beside the page the list is out of sight. What is in it counts too.
const list = (page) =>
  page.getByRole('list', { name: 'Your cards', includeHidden: true });
const items = (page) => list(page).getByRole('button', { includeHidden: true });
const field = (page, name) => page.getByRole('textbox', { name, exact: true });
const titleField = (page) => field(page, 'Name of the measure');
const press = (page, name) =>
  page.getByRole('button', { name, exact: true }).click();

// On a phone the editor covers the list.
async function showList(page) {
  if (isPhone(page)) await press(page, 'Back to your cards');
  else await showItems(page);
  await expect(list(page)).toBeVisible();
}

async function newCard(page) {
  await showList(page);
  await press(page, 'New card');
  await expect(titleField(page)).toHaveValue('Untitled measure');
}

async function rename(page, title) {
  await titleField(page).fill(title);
  await titleField(page).press('Enter');
}

test.beforeEach(async ({ page }) => {
  await page.goto(TOOL);
  await press(page, 'Start your first card');
  await expect(titleField(page)).toBeVisible();
});

test('AC-1: the first card is created, selected and open', async ({ page }) => {
  await expect(titleField(page)).toHaveValue('Untitled measure');
  // On a phone focus lands on the editor, so its keyboard does not pop up.
  await expect(
    isPhone(page)
      ? page.getByRole('region', { name: 'Editor' })
      : titleField(page),
  ).toBeFocused();
  await showList(page);
  await expect(items(page)).toHaveText(['Untitled measureName the measure']);
  await expect(items(page)).toHaveAttribute('aria-current', 'true');
});

test('AC-2: renaming changes only that card', async ({ page }) => {
  await newCard(page);
  await rename(page, 'Waiting time');
  await expect(titleField(page)).toHaveValue('Waiting time');
  await showList(page);
  await expect(items(page)).toHaveText([
    'Waiting timeSay how it is worked out',
    'Untitled measureName the measure',
  ]);
});

test('AC-3: a title stops at 80 characters', async ({ page }) => {
  await titleField(page).fill('x'.repeat(80));
  await titleField(page).press('End');
  await titleField(page).pressSequentially('y');
  await expect(titleField(page)).toHaveValue('x'.repeat(80));
});

test('AC-4: clearing the title brings the first one back', async ({ page }) => {
  await rename(page, 'Waiting time');
  await expect(titleField(page)).toHaveValue('Waiting time');
  await rename(page, '');
  await expect(titleField(page)).toHaveValue('Untitled measure');
});

const choice = (page, name) =>
  page.getByRole('combobox', { name, exact: true });
const chosen = (page, name) =>
  choice(page, name).evaluate((select) => select.selectedOptions[0].text);

const KIND = 'Kind of measure';
const EVERY = 'One number for each';
const BETTER = 'Which way is better';
const CHOICES = [KIND, EVERY, BETTER];

// A card with nothing missing, as what goes in each field.
const SHARE = {
  [KIND]: 'A share, in %',
  'Which part?': 'Orders delivered on the promised day',
  'Out of what?': 'all orders delivered',
  'What is left out': 'Canceled orders',
  Source: 'Delivery system',
  [EVERY]: 'Month',
  [BETTER]: 'Higher',
  Baseline: '82',
  'Baseline from': 'March 2027',
  Target: '95',
  'Reach it by': 'December 2027',
  Owner: 'Delivery manager',
  'What could get worse': 'Drivers may rush. Watch damaged parcels',
};

async function fillIn(page, parts) {
  for (const [name, value] of Object.entries(parts)) {
    if (CHOICES.includes(name)) {
      await choice(page, name).selectOption(value);
    } else await field(page, name).fill(value);
  }
}

// What the page has under a field: a problem, a hint, or both.
async function linesUnder(page, name) {
  const ids = await field(page, name).getAttribute('aria-describedby');
  if (!ids) return [];
  return Promise.all(
    ids.split(' ').map((id) => page.locator(`[id="${id}"]`).textContent()),
  );
}

test('AC-5: nothing is chosen for me', async ({ page }) => {
  for (const name of CHOICES) expect(await chosen(page, name)).toBe('Choose');
  // Once chosen, it can be changed but not emptied.
  await choice(page, KIND).selectOption('A number');
  await expect(choice(page, KIND).getByRole('option')).toHaveText([
    'A number',
    'A share, in %',
    'An average',
    'Another way',
  ]);
});

const ASKED = [
  'Unit',
  'What is counted or added up?',
  'Which part?',
  'Out of what?',
  'What is added up?',
  'Divided by what?',
  'How is it worked out?',
];
async function expectAsked(page, names) {
  for (const name of ASKED)
    await expect(field(page, name), name).toHaveCount(
      names.includes(name) ? 1 : 0,
    );
}

test('AC-6, AC-7, AC-8: each kind asks for its own parts', async ({ page }) => {
  await expectAsked(page, []);
  await choice(page, KIND).selectOption('A share, in %');
  await expectAsked(page, ['Which part?', 'Out of what?']);
  await choice(page, KIND).selectOption('An average');
  await expectAsked(page, ['What is added up?', 'Divided by what?', 'Unit']);
  await choice(page, KIND).selectOption('A number');
  await expectAsked(page, ['What is counted or added up?', 'Unit']);
  await choice(page, KIND).selectOption('Another way');
  await expectAsked(page, ['How is it worked out?', 'Unit']);
});

test('AC-9: changing the kind and back keeps both parts', async ({ page }) => {
  await fillIn(page, SHARE);
  await choice(page, KIND).selectOption('A number');
  await expect(field(page, 'Out of what?')).toHaveCount(0);
  await choice(page, KIND).selectOption('A share, in %');
  await expect(field(page, 'Which part?')).toHaveValue(SHARE['Which part?']);
  await expect(field(page, 'Out of what?')).toHaveValue(SHARE['Out of what?']);
});

test('AC-10: a line says what the two numbers are for', async ({ page }) => {
  expect(await linesUnder(page, 'Baseline')).toEqual([]);
  await choice(page, EVERY).selectOption('Month');
  for (const name of ['Baseline', 'Target'])
    expect(await linesUnder(page, name)).toEqual(['The number for one month']);
  await choice(page, EVERY).selectOption('Year');
  expect(await linesUnder(page, 'Target')).toEqual(['The number for one year']);
});

test('AC-11: a pasted line break becomes a space', async ({ page }) => {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.evaluate(() => navigator.clipboard.writeText('Two\nlines'));
  await field(page, 'What is left out').focus();
  await page.keyboard.press('Control+v');
  await expect(field(page, 'What is left out')).toHaveValue('Two lines');
});

test('AC-12: a source stops at 160 characters', async ({ page }) => {
  await field(page, 'Source').fill('x'.repeat(160));
  await field(page, 'Source').press('End');
  await field(page, 'Source').pressSequentially('y');
  await expect(field(page, 'Source')).toHaveValue('x'.repeat(160));
});

async function expectNumber(page, text, problem) {
  await field(page, 'Baseline').fill(text);
  // Nothing is said while the visitor is still typing.
  expect(await linesUnder(page, 'Baseline')).toEqual([]);
  await field(page, 'Baseline from').focus();
  await expect
    .poll(() => linesUnder(page, 'Baseline'), text)
    .toEqual(problem ? [problem] : []);
}

test('AC-13: a number that cannot be used stays, and says why', async ({
  page,
}) => {
  await choice(page, KIND).selectOption('A number');
  const LARGER = 'Try a larger unit, such as million dollars.';
  for (const [text, problem] of [
    ['1,200', 'Type numbers without commas, such as 1000 or 1.5.'],
    ['1.234', 'Use up to two decimal places.'],
    ['lots', '"lots" is not a number.'],
    ['12 orders', 'Type the number only. The unit has its own field.'],
    ['1000000001', `Numbers can go up to 1000000000. ${LARGER}`],
    ['-1000000001', `Numbers can go down to -1000000000. ${LARGER}`],
  ]) {
    await expectNumber(page, text, problem);
    await expect(field(page, 'Baseline')).toHaveValue(text);
    // Someone who can't see it hears it, and that the field is wrong.
    await expect(page.getByRole('alert')).toHaveText(problem);
    await expect(field(page, 'Baseline')).toHaveAttribute(
      'aria-invalid',
      'true',
    );
  }
});

test('AC-14, AC-15: a share goes from 0 to 100, and one % is taken off', async ({
  page,
}) => {
  await choice(page, KIND).selectOption('A share, in %');
  await expectNumber(page, '101', 'A share goes from 0 to 100.');
  await expectNumber(page, '-1', 'A share goes from 0 to 100.');
  await expectNumber(page, '101%', 'A share goes from 0 to 100.');
  await expect(field(page, 'Baseline')).toHaveValue('101%');
  await expectNumber(page, '82%%', '"82%%" is not a number.');
  await expectNumber(page, '100');
  await expectNumber(page, '82%');
  await expect(field(page, 'Baseline')).toHaveValue('82');
});

test('AC-16: 0, a loss, and the largest numbers are fine', async ({ page }) => {
  await choice(page, KIND).selectOption('A number');
  for (const text of ['0', '-250.5', '.5', '1000000000', '-1000000000'])
    await expectNumber(page, text);
});

const same = (parts, names) =>
  Object.fromEntries(
    Object.entries(parts).filter(([name]) => !names.includes(name)),
  );
const AVERAGE = {
  [KIND]: 'An average',
  Unit: 'minutes',
  'What is added up?': 'Minutes on the phone',
  'Divided by what?': 'calls answered',
  ...same(SHARE, [KIND, 'Which part?', 'Out of what?']),
};

const callout = (page) => page.getByRole('region', { name: 'What is missing' });
const counts = (page) =>
  page.getByRole('list', { name: 'Counts' }).getByRole('listitem');

async function expectStatus(page, words) {
  if (words === 'Ready') await expect(callout(page)).toHaveCount(0);
  // On a phone the list is there, but hidden.
  const all = page.getByRole('list', {
    name: 'Your cards',
    includeHidden: true,
  });
  await expect(all.locator('[aria-current="true"]')).toContainText(words);
}

// Reads the callout, presses its button and says where the cursor went.
async function follow(page, message, action, target) {
  await expect(callout(page)).toContainText(message);
  await callout(page).getByRole('button', { name: action }).click();
  await expect(target).toBeFocused();
}

async function start(page, parts, title = 'On-time delivery') {
  await rename(page, title);
  await fillIn(page, parts);
}

test('AC-17: a card without a name asks what to measure', async ({ page }) => {
  await expectStatus(page, 'Name the measure');
  await follow(
    page,
    'What do you want to measure?',
    'Name it',
    titleField(page),
  );
  // The first title is there to be typed over.
  await page.keyboard.type('Waiting time');
  await expect(titleField(page)).toHaveValue('Waiting time');
});

test('AC-18: the callout asks for each part of the calculation', async ({
  page,
}) => {
  await rename(page, 'On-time delivery');
  await expectStatus(page, 'Say how it is worked out');
  const go = 'Go to the calculation';
  await follow(page, 'What kind of measure is it?', go, choice(page, KIND));
  await choice(page, KIND).selectOption('A share, in %');
  await follow(page, 'Which part is it?', go, field(page, 'Which part?'));
  await page.keyboard.type('Orders on time');
  await follow(page, 'Out of what?', go, field(page, 'Out of what?'));
  await page.keyboard.type('all orders');
  await expectStatus(page, 'Say what is left out');
});

test('AC-19: every kind but a share needs a unit', async ({ page }) => {
  await start(page, { ...AVERAGE, Unit: '' });
  for (const kind of ['An average', 'A number', 'Another way']) {
    await choice(page, KIND).selectOption(kind);
    await expectStatus(page, 'Say how it is worked out');
    await follow(
      page,
      'What unit is it in?',
      'Go to the calculation',
      field(page, 'Unit'),
    );
  }
  await choice(page, KIND).selectOption('A share, in %');
  await expectStatus(page, 'Ready');
});

test('AC-20: two equal parts say what the answer always is', async ({
  page,
}) => {
  await start(page, {
    ...SHARE,
    'Out of what?': 'ORDERS delivered on the  promised day',
  });
  await expectStatus(page, 'Say how it is worked out');
  await follow(
    page,
    'the answer is always 100%',
    'Go to the calculation',
    field(page, 'Out of what?'),
  );
  await choice(page, KIND).selectOption('An average');
  await field(page, 'Unit').fill('orders');
  await expect(callout(page)).toContainText('the answer is always 1.');
});

test('AC-21, AC-22: what is left out, the source and how often', async ({
  page,
}) => {
  await start(page, {
    ...same(SHARE, [EVERY]),
    'What is left out': '',
    Source: '',
  });
  await expectStatus(page, 'Say what is left out');
  await follow(
    page,
    "What doesn't count?",
    'Go to what is left out',
    field(page, 'What is left out'),
  );
  await page.keyboard.type('Nothing');
  await expectStatus(page, 'Say where it comes from');
  const go = 'Go to the source';
  await follow(page, 'Which system or report', go, field(page, 'Source'));
  await page.keyboard.type('A survey');
  await expectStatus(page, 'Say where it comes from');
  await follow(page, 'Is there one number', go, choice(page, EVERY));
  await choice(page, EVERY).selectOption('Week');
  await expectStatus(page, 'Ready');
});

test('AC-23, AC-24, AC-26: a number to fix comes before an empty baseline', async ({
  page,
}) => {
  await start(page, {
    ...SHARE,
    Baseline: '',
    'Baseline from': '',
    Target: '1,000',
  });
  await expectStatus(page, 'Fix a number');
  await follow(
    page,
    'Target: type numbers without commas, such as 1000 or 1.5.',
    'Go to the number',
    field(page, 'Target'),
  );
  await field(page, 'Target').fill('95');
  await expectStatus(page, 'Measure the baseline');
  const go = 'Go to the baseline';
  await follow(page, 'Where does it stand today?', go, field(page, 'Baseline'));
  await page.keyboard.type('82');
  await expectStatus(page, 'Measure the baseline');
  await follow(
    page,
    'When is the baseline from?',
    go,
    field(page, 'Baseline from'),
  );
  await page.keyboard.type('May');
  await expectStatus(page, 'Ready');
});

test('AC-25: a baseline of 0 is not missing', async ({ page }) => {
  await start(page, { ...SHARE, Baseline: '0' });
  await expectStatus(page, 'Ready');
});

test('AC-27: a target needs a direction, a number and a date', async ({
  page,
}) => {
  await start(page, {
    ...same(SHARE, [BETTER]),
    Target: '',
    'Reach it by': '',
  });
  const go = 'Go to the target';
  await expectStatus(page, 'Set the target');
  await follow(page, 'Is higher or lower better?', go, choice(page, BETTER));
  await choice(page, BETTER).selectOption('Higher');
  await follow(page, 'Which number', go, field(page, 'Target'));
  await page.keyboard.type('95');
  await follow(page, 'By when?', go, field(page, 'Reach it by'));
  await expectStatus(page, 'Set the target');
  await page.keyboard.type('June');
  await expectStatus(page, 'Ready');
});

test('AC-28, AC-29: a target on the wrong side is pointed out, an equal one is not', async ({
  page,
}) => {
  await start(page, { ...SHARE, Target: '75' });
  await expectStatus(page, 'Check the target');
  await follow(
    page,
    'Higher is better, but the target of 75% is below the baseline of 82%. Which one is wrong?',
    'Go to the target',
    field(page, 'Target'),
  );
  await choice(page, BETTER).selectOption('Lower');
  await expectStatus(page, 'Ready');
  await field(page, 'Target').fill('82');
  await expectStatus(page, 'Ready');
  await expect(counts(page)).toHaveText(['14 of 14 parts filled in', '0 gaps']);
});

test('AC-30, AC-31, AC-32, AC-33: the owner, what could get worse, then Ready', async ({
  page,
}) => {
  await start(page, { ...SHARE, Owner: '   ', 'What could get worse': '' });
  await expectStatus(page, 'Say who owns it');
  await follow(
    page,
    'Which role is responsible for this number?',
    'Go to the owner',
    field(page, 'Owner'),
  );
  await field(page, 'Owner').fill('Shop manager');
  await expectStatus(page, 'Ask what could get worse');
  await follow(
    page,
    'If people only chase this number, what could get worse?',
    'Go to what could get worse',
    field(page, 'What could get worse'),
  );
  await page.keyboard.type('Quality');
  await expectStatus(page, 'Ready');
});

test('AC-34: a hidden unit counts again when the kind asks for it', async ({
  page,
}) => {
  await start(page, AVERAGE);
  await choice(page, KIND).selectOption('A share, in %');
  await expectStatus(page, 'Ready');
  await choice(page, KIND).selectOption('An average');
  await expectStatus(page, 'Ready');
  await field(page, 'Unit').fill('');
  await expectStatus(page, 'Say how it is worked out');
  await expect(counts(page)).toHaveText(['14 of 15 parts filled in', '1 gap']);
});

test('AC-35, AC-36: the counts follow what is filled in', async ({ page }) => {
  await expect(counts(page)).toHaveText(['0 of 12 parts filled in', '12 gaps']);
  await choice(page, KIND).selectOption('An average');
  await expect(counts(page)).toHaveText(['1 of 15 parts filled in', '14 gaps']);
  await start(page, { ...AVERAGE, Owner: '', Source: '' });
  await expect(counts(page)).toHaveText(['13 of 15 parts filled in', '2 gaps']);
  await field(page, 'Owner').fill('Team lead');
  await expect(counts(page)).toHaveText(['14 of 15 parts filled in', '1 gap']);
});

const NUMBER = {
  [KIND]: 'A number',
  Unit: 'orders',
  'What is counted or added up?': 'Orders sent back',
  ...same(SHARE, [KIND, 'Which part?', 'Out of what?']),
  [BETTER]: 'Lower',
  Baseline: '1200',
  Target: '900',
};

const finished = (page) => page.getByRole('region', { name: 'Finished card' });

// The finished card, as the words under each label.
const cardWords = (page) =>
  finished(page).evaluate((card) =>
    Object.fromEntries(
      [...card.querySelectorAll('dt')].map((label) => [
        label.textContent,
        label.nextElementSibling.innerText.replace(/\s+/g, ' ').trim(),
      ]),
    ),
  );
const change = (page) => finished(page).getByText(/^(Up|Down|Stay at) /);

test('AC-37, AC-39: the finished card shows every part, and follows it', async ({
  page,
}) => {
  await start(page, SHARE);
  await expect(
    finished(page).getByRole('heading', { name: 'On-time delivery' }),
  ).toBeVisible();
  expect(await cardWords(page)).toEqual({
    Baseline: '82% From: March 2027',
    Target: '95% By: December 2027',
    'How it is worked out':
      'Orders delivered on the promised day, out of all orders delivered. One number for each month.',
    'Left out': 'Canceled orders',
    Source: 'Delivery system',
    Owner: 'Delivery manager',
    'What could get worse': 'Drivers may rush. Watch damaged parcels',
  });
  await field(page, 'Owner').press('End');
  await field(page, 'Owner').pressSequentially(' x');
  await expect(finished(page)).toContainText('Delivery manager x');
});

test('AC-38: periods at the end of a part do not pile up', async ({ page }) => {
  await start(page, {
    ...AVERAGE,
    'What is added up?': 'Minutes on the phone.',
    'Divided by what?': 'calls answered.',
  });
  expect((await cardWords(page))['How it is worked out']).toBe(
    'Minutes on the phone, divided by calls answered. One number for each month.',
  );
});

test('AC-40: the change of a share is in percentage points', async ({
  page,
}) => {
  await start(page, SHARE);
  await expect(change(page)).toHaveText('Up 13 percentage points');
  await field(page, 'Target').fill('83');
  await expect(change(page)).toHaveText('Up 1 percentage point');
});

test('AC-41, AC-42, AC-43, AC-44, AC-45: the change of a number', async ({
  page,
}) => {
  await start(page, NUMBER);
  await expect(change(page)).toHaveText('Down 300 orders (25%)');
  await choice(page, BETTER).selectOption('Higher');
  for (const [baseline, target, words] of [
    ['0', '5', 'Up 5 orders'],
    ['-50', '5', 'Up 55 orders'],
    ['0.1', '0.3', 'Up 0.2 orders (200%)'],
    ['1000000', '1000001', 'Up 1 orders (less than 0.1%)'],
    ['900', '900', 'Stay at 900 orders'],
  ]) {
    await fillIn(page, { Baseline: baseline, Target: target });
    await expect(change(page)).toHaveText(words);
  }
});

test('AC-46: no change is shown until it can be said', async ({ page }) => {
  await rename(page, 'Waiting time');
  await fillIn(page, { Baseline: '82', Target: '95' });
  await expect(change(page)).toHaveCount(0);
  await choice(page, KIND).selectOption('A share, in %');
  await expect(change(page)).toHaveCount(0);
  await choice(page, BETTER).selectOption('Higher');
  await expect(change(page)).toHaveCount(1);
  for (const target of ['75', 'lots', '']) {
    await field(page, 'Target').fill(target);
    await expect(change(page)).toHaveCount(0);
  }
});

test('AC-47: what is empty or cannot be used is not given yet', async ({
  page,
}) => {
  await start(page, { ...SHARE, Owner: '', Target: 'lots' });
  const words = await cardWords(page);
  expect(words.Owner).toBe('Not given yet');
  expect(words.Target).toBe('Not given yet By: December 2027');
  expect(words.Baseline).toBe('82% From: March 2027');
});

test('AC-48: a long word stays inside the finished card', async ({ page }) => {
  await start(page, {
    ...NUMBER,
    Source: 'x'.repeat(160),
    Unit: 'y'.repeat(40),
    Baseline: '1000000000',
  });
  await rename(page, 'z'.repeat(80));
  const spills = await finished(page).evaluate((card) => {
    const box = card.getBoundingClientRect();
    return [...card.querySelectorAll('*')].filter((part) =>
      part.scrollWidth > part.clientWidth + 1 && part.clientWidth > 0
        ? true
        : part.getBoundingClientRect().right > box.right + 1,
    ).length;
  });
  expect(spills).toBe(0);
});

const undo = (page) => page.getByRole('button', { name: 'Undo', exact: true });
const status = (page) => page.getByRole('status');
const alert = (page) => page.getByRole('alert');

const SAVED = 'aw:kpi-cards:v1';
const savedText = (page) =>
  page.evaluate((key) => localStorage.getItem(key), SAVED);
const expectSaved = (page, text) =>
  expect.poll(() => savedText(page)).toContain(text);
const titles = (page) =>
  items(page).locator('span:first-child').allTextContents();

// What is in the fields, to see if it all comes back.
async function readFields(page, parts) {
  const read = {};
  for (const name of Object.keys(parts))
    read[name] = CHOICES.includes(name)
      ? await chosen(page, name)
      : await field(page, name).inputValue();
  return read;
}

async function openCard(page, title) {
  await showList(page);
  await items(page).filter({ hasText: title }).click();
  await expect(titleField(page)).toHaveValue(title);
}

test('AC-49: a refresh keeps the work and the open card', async ({ page }) => {
  await start(page, SHARE, 'Mine');
  await newCard(page);
  await rename(page, 'Second');
  await openCard(page, 'Mine');
  await page.waitForTimeout(1000);
  await page.reload();
  await expect(titleField(page)).toHaveValue('Mine');
  expect(await readFields(page, SHARE)).toEqual(SHARE);
  await showList(page);
  await expect.poll(() => titles(page)).toEqual(['Second', 'Mine']);
  await expect(alert(page)).toHaveCount(0);
});

test('leaving the page at once loses nothing', async ({ page }) => {
  await field(page, 'Source').fill('Half typed');
  await page.reload();
  await expect(field(page, 'Source')).toHaveValue('Half typed');
});

test('AC-50: a failed save says so and keeps the work', async ({ page }) => {
  await page.evaluate(() => {
    const { setItem } = Storage.prototype;
    window.repair = () => {
      Storage.prototype.setItem = setItem;
    };
    Storage.prototype.setItem = () => {
      throw new DOMException('Refused', 'SecurityError');
    };
  });
  await field(page, 'Source').fill('Kept on screen');
  await expect(alert(page)).toContainText('Your work could not be saved.');
  await expect(field(page, 'Source')).toHaveValue('Kept on screen');
  // In one go, because the tool also tries again by itself.
  await page
    .getByRole('button', { name: 'Try again', exact: true })
    .evaluate((button) => {
      window.repair();
      button.click();
    });
  await expect(alert(page)).toHaveCount(0);
  await expectSaved(page, 'Kept on screen');
});

test('AC-51: a deleted card comes back in its place', async ({ page }) => {
  await rename(page, 'Bottom');
  await newCard(page);
  await start(page, NUMBER, 'Middle');
  await newCard(page);
  await rename(page, 'Top');
  await openCard(page, 'Middle');
  await press(page, 'Delete card');
  await expect(status(page)).toContainText('Deleted.');
  await expectItems(page);
  await expect.poll(() => titles(page)).toEqual(['Top', 'Bottom']);
  await undo(page).click();
  await expect(titleField(page)).toHaveValue('Middle');
  expect(await readFields(page, NUMBER)).toEqual(NUMBER);
  await showList(page);
  await expect.poll(() => titles(page)).toEqual(['Top', 'Middle', 'Bottom']);
});

test('the only card is deleted and brought back by keyboard', async ({
  page,
}) => {
  await rename(page, 'Only one');
  await page.getByRole('button', { name: 'Delete card' }).focus();
  await page.keyboard.press('Enter');
  await expect(
    page.getByRole('button', { name: 'Start your first card' }),
  ).toBeVisible();
  await page.waitForTimeout(200); // Nobody presses the next key sooner.
  await page.keyboard.press('Tab');
  await expect(undo(page)).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(titleField(page)).toHaveValue('Only one');
});

test('AC-52: a copy is on top, and changes on its own', async ({ page }) => {
  await start(page, SHARE, 'Mine');
  await press(page, 'Duplicate card');
  await expect(titleField(page)).toHaveValue('Copy of Mine');
  expect(await readFields(page, SHARE)).toEqual(SHARE);
  await field(page, 'Owner').fill('Changed');
  await choice(page, EVERY).selectOption('Day');
  await showList(page);
  await expect.poll(() => titles(page)).toEqual(['Copy of Mine', 'Mine']);
  await items(page).last().click();
  await expect(titleField(page)).toHaveValue('Mine');
  expect(await readFields(page, SHARE)).toEqual(SHARE);
});

test('AC-53: in two tabs, either version can be kept', async ({ page }) => {
  await rename(page, 'First tab');
  await expectSaved(page, 'First tab');
  const other = await page.context().newPage();
  await other.goto(TOOL);
  if (isPhone(other)) await items(other).click();
  await rename(other, 'Second tab');
  await expectSaved(other, 'Second tab');
  await expect(alert(page)).toHaveText(
    'Your cards were changed in another tab.',
  );
  await field(page, 'Source').fill('Not saved');
  await page.waitForTimeout(600);
  expect(await savedText(page)).toContain('Second tab');
  await press(page, 'Load the newer cards');
  await expect(titleField(page)).toHaveValue('Second tab');
  await rename(page, 'Third');
  await expectSaved(page, 'Third');
  await press(other, 'Keep what is here');
  await expectSaved(other, 'Second tab');
});

test('AC-54: work that cannot be read is kept until "Start again"', async ({
  page,
}) => {
  await expectSaved(page, 'Untitled measure');
  const bad = '{"cards":[{"id":"a"}],"selectedId":null}';
  await page.evaluate(
    ([key, text]) => localStorage.setItem(key, text),
    [SAVED, bad],
  );
  await page.reload();
  await expect(alert(page)).toHaveText(
    'Your saved cards could not be read. They have not been changed.',
  );
  await press(page, 'Start your first card');
  await rename(page, 'Someone new');
  await page.waitForTimeout(600);
  expect(await savedText(page)).toBe(bad);
  const [file] = await Promise.all([
    page.waitForEvent('download'),
    press(page, 'Download the saved file'),
  ]);
  expect(await readFile(await file.path(), 'utf8')).toBe(bad);
  await press(page, 'Start again');
  await expectSaved(page, 'Someone new');
});

test('a message about a number never moves the button being pressed', async ({
  page,
}) => {
  await start(page, SHARE, 'Mine');
  await field(page, 'Target').fill('lots');
  const button = page.getByRole('button', { name: 'Duplicate card' });
  await button.scrollIntoViewIfNeeded();
  const box = await button.boundingBox();
  // The top edge, where a small move is enough to miss it.
  await page.mouse.move(box.x + box.width / 2, box.y + 3);
  await page.mouse.down();
  await page.waitForTimeout(150);
  await page.mouse.up();
  await expect(titleField(page)).toHaveValue('Copy of Mine');
  await expect
    .poll(() => linesUnder(page, 'Target'))
    .toContain('"lots" is not a number.');
});

async function copied(page, name) {
  await page.evaluate(() => navigator.clipboard.writeText(''));
  await press(page, name);
  await expect(status(page)).toContainText('Copied.');
  const text = await page.evaluate(() => navigator.clipboard.readText());
  return text.replaceAll('\r\n', '\n');
}

async function download(page, name) {
  const [file] = await Promise.all([
    page.waitForEvent('download'),
    press(page, name),
  ]);
  const text = await readFile(await file.path(), 'utf8');
  return { name: file.suggestedFilename(), text };
}

async function restoreFile(page, text) {
  const [chooser] = await Promise.all([
    page.waitForEvent('filechooser'),
    press(page, 'Restore backup'),
  ]);
  await chooser.setFiles({
    name: 'backup.json',
    mimeType: 'application/json',
    buffer: Buffer.from(text),
  });
}

test('AC-55: a ready card is copied as Markdown', async ({ page }) => {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await start(page, SHARE);
  expect(await copied(page, 'Copy as Markdown')).toBe(`## On-time delivery

- **Kind:** A share, in %
- **What is measured:** Orders delivered on the promised day
- **Out of:** all orders delivered
- **Left out:** Canceled orders
- **Source:** Delivery system
- **One number for each:** Month
- **Better:** Higher
- **Baseline:** 82%
- **Baseline from:** March 2027
- **Target:** 95%
- **Reach it by:** December 2027
- **Owner:** Delivery manager
- **What could get worse:** Drivers may rush. Watch damaged parcels
- **Change:** Up 13 percentage points
`);
});

test('AC-56: Markdown leaves out only what is empty or hidden', async ({
  page,
}) => {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await rename(page, 'Call length');
  expect(await copied(page, 'Copy as Markdown')).toBe('## Call length\n');
  await fillIn(page, {
    ...same(AVERAGE, [BETTER]),
    Baseline: 'lots',
    Owner: '',
  });
  const text = await copied(page, 'Copy as Markdown');
  expect(text).toContain('- **Divided by:** calls answered\n');
  expect(text).toContain('- **Baseline:** lots\n');
  for (const label of ['Owner', 'Better', 'Change', 'Out of'])
    expect(text).not.toContain(`**${label}:**`);
  await choice(page, KIND).selectOption('A share, in %');
  expect(await copied(page, 'Copy as Markdown')).not.toContain('**Unit:**');
});

test('AC-57, AC-58, AC-59: the CSV has a row for each card, with real numbers', async ({
  page,
}) => {
  await start(page, SHARE, 'One');
  await newCard(page);
  await start(
    page,
    {
      ...NUMBER,
      [BETTER]: 'Higher',
      Baseline: '-250.5',
      Target: '0.25',
      Owner: 'Sales, "north"',
    },
    '=1+1',
  );
  await newCard(page);
  const { name, text } = await download(page, 'Download CSV');
  expect(name).toBe('kpi-cards.csv');
  expect(text).toBe(
    [
      '\uFEFFmeasure,kind,what is measured,out of,unit,left out,source,one number for each,better,baseline,baseline from,target,reach it by,owner,what could get worse,change,missing',
      'Untitled measure,,,,,,,,,,,,,,,,Name the measure',
      '\'=1+1,A number,Orders sent back,,orders,Canceled orders,Delivery system,Month,Higher,-250.5,\'March 2027,0.25,December 2027,"Sales, ""north""",Drivers may rush. Watch damaged parcels,Up 250.75 orders,',
      'One,"A share, in %",Orders delivered on the promised day,all orders delivered,,Canceled orders,Delivery system,Month,Higher,82,\'March 2027,95,\'December 2027,Delivery manager,Drivers may rush. Watch damaged parcels,Up 13 percentage points,',
      '',
    ]
      .join('\r\n')
      .replace('0.25,December', "0.25,'December"),
  );
});

test('AC-60: a restore asks first, and cancelling changes nothing', async ({
  page,
}) => {
  await start(page, NUMBER, 'In the backup');
  await showList(page);
  const backup = await download(page, 'Download backup');
  expect(backup.name).toMatch(/^cards-backup-\d{4}-\d\d-\d\d\.json$/);
  await items(page).click();
  await rename(page, 'Changed');
  await newCard(page);
  await rename(page, 'Newer');
  await showList(page);
  await restoreFile(page, backup.text);
  await expect(alert(page)).toHaveText(
    'Replace your 2 cards with the one in this backup?',
  );
  await press(page, 'Cancel');
  await expect(alert(page)).toHaveCount(0);
  await expect.poll(() => titles(page)).toEqual(['Newer', 'Changed']);

  await restoreFile(page, backup.text);
  await press(page, 'Replace my cards');
  await expect(status(page)).toContainText('Backup restored.');
  await expect.poll(() => titles(page)).toEqual(['In the backup']);
  await expectSaved(page, 'In the backup');
  await page.reload();
  if (isPhone(page)) await items(page).click();
  await expect(titleField(page)).toBeVisible();
  expect(await readFields(page, NUMBER)).toEqual(NUMBER);
});

test('a backup is restored at once from the first screen', async ({ page }) => {
  await rename(page, 'Moved');
  await showList(page);
  const { text } = await download(page, 'Download backup');
  await items(page).click();
  await press(page, 'Delete card');
  await restoreFile(page, text);
  await expect(items(page)).toContainText('Moved');
  await expect(page.getByRole('main')).toBeFocused();
  await expect(alert(page)).toHaveCount(0);
  await expect(undo(page)).toHaveCount(0);
});

// Puts this many cards in the tool, as if they were saved before.
async function saveMany(page, number) {
  const cards = Array.from({ length: number }, (_, index) => ({
    ...createCard(`many-${index + 1}`, '2027-04-01T09:00:00.000Z'),
    title: `Card ${index + 1}`,
  }));
  const text = JSON.stringify({ cards, selectedId: 'many-1' });
  await page.evaluate(
    ([key, saved]) => localStorage.setItem(key, saved),
    [SAVED, text],
  );
  await page.reload();
  await expect(titleField(page)).toHaveValue('Card 1');
  return text;
}
const savedCount = (page) =>
  expect.poll(async () => JSON.parse(await savedText(page)).cards.length);
const FULL = 'You have 500 cards, and the limit is 500. Nothing was added.';

test('AC-92: the 500th card can be added, and the next one cannot', async ({
  page,
}) => {
  await saveMany(page, 499);
  await openCard(page, 'Card 499');
  await press(page, 'Duplicate card');
  await expect(titleField(page)).toHaveValue('Copy of Card 499');
  await savedCount(page).toBe(500);

  await press(page, 'Duplicate card');
  await expect(alert(page)).toContainText(FULL);
  await expect(titleField(page)).toHaveValue('Copy of Card 499');
  await press(page, 'Close');
  await showList(page);
  await press(page, 'New card');
  await expect(alert(page)).toContainText(FULL);
  await expect(items(page)).toHaveCount(500);

  // With room again, the message goes.
  await items(page).filter({ hasText: 'Card 498' }).click();
  await press(page, 'Delete card');
  await expect(alert(page)).toHaveCount(0);
  await press(page, 'New card');
  await expect(titleField(page)).toHaveValue('Untitled measure');
  await savedCount(page).toBe(500);
});

test('AC-93: an import that goes past 500 adds nothing, and says so', async ({
  page,
}) => {
  await saveMany(page, 498);
  await openImport(page);
  await chooseCsv(page, 'measure\nOne\nTwo\nThree\n');
  await press(page, 'Add 3 cards');
  await expect(alert(page)).toContainText(
    'That would make 501 cards. The limit is 500. Nothing was added.',
  );
  await press(page, 'Choose something else');
  await chooseCsv(page, 'measure\nOne\nTwo\n');
  await press(page, 'Add 2 cards');
  await expect(titleField(page)).toHaveValue('One');
  await expect(alert(page)).toHaveCount(0);
  await savedCount(page).toBe(500);
  await press(page, 'Duplicate card');
  await expect(alert(page)).toContainText(FULL);
  await undo(page).click();
  await expect(alert(page)).toHaveCount(0);
  await savedCount(page).toBe(498);
});

test('AC-94: more than 500 cards from before are never taken away', async ({
  page,
}) => {
  const text = await saveMany(page, 510);
  await openCard(page, 'Card 510');
  await press(page, 'Delete card');
  await expect(items(page)).toHaveCount(509);
  await undo(page).click();
  await expect(titleField(page)).toHaveValue('Card 510');
  await savedCount(page).toBe(510);
  await showList(page);
  await restoreFile(page, text);
  await press(page, 'Replace my cards');
  await expect(items(page)).toHaveCount(510);
  await savedCount(page).toBe(510);
  await page.reload();
  await expect(items(page)).toHaveCount(510);
});

test('AC-61: a file that is not a backup changes nothing', async ({ page }) => {
  await rename(page, 'Mine');
  await showList(page);
  const other = await readFile('src/tools/process-map/sample.json', 'utf8');
  for (const text of ['not a backup', '{"cards":[{"id":1}]}', other]) {
    await restoreFile(page, text);
    await expect(alert(page)).toHaveText(
      'That file could not be read as a backup. Nothing has changed.',
    );
    await expect.poll(() => titles(page)).toEqual(['Mine']);
    await press(page, 'Close');
    await expect(alert(page)).toHaveCount(0);
  }
});

const importPanel = (page) =>
  page.getByRole('region', { name: 'Import cards' });
const canAdd = (page) => page.getByRole('list', { name: 'Can be added' });
const cannotAdd = (page) => page.getByRole('list', { name: 'Cannot be added' });

async function openImport(page) {
  if (isPhone(page) && (await titleField(page).isVisible())) {
    await showList(page);
  }
  await press(page, 'Import cards');
  await expect(importPanel(page)).toBeFocused();
}

async function chooseCsv(page, content) {
  const [chooser] = await Promise.all([
    page.waitForEvent('filechooser'),
    press(page, 'Choose a CSV file'),
  ]);
  await chooser.setFiles({
    name: 'cards.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from(content),
  });
}

async function pasteText(page, text) {
  await field(page, 'Or paste text').fill(text);
  await press(page, 'Preview the text');
}

const THREE = 'measure\nOne\nTwo\nThree\n';

// The saved work, without what an import makes new.
async function savedCards(page) {
  // Every change is saved within half a second.
  await page.waitForTimeout(700);
  return JSON.parse(await savedText(page)).cards.map((one) => ({
    ...one,
    id: 0,
    updatedAt: 0,
  }));
}

// Replaces everything with a backup of nothing.
async function empty(page) {
  await showList(page);
  await restoreFile(page, '{"cards":[],"selectedId":null}');
  await press(page, 'Replace my cards');
  await expect(items(page)).toHaveCount(0);
}

test('AC-62: an exported CSV comes back with nothing lost', async ({
  page,
}) => {
  await start(page, AVERAGE, 'Same words');
  // A hidden unit, and numbers that can't be used.
  await choice(page, KIND).selectOption('A share, in %');
  await fillIn(page, { Baseline: 'lots', Target: '1,000' });
  await press(page, 'Duplicate card');
  await rename(page, 'Same words');
  await newCard(page);
  await start(
    page,
    {
      ...NUMBER,
      'What is counted or added up?': '=SUM(A1), "all"; of\tthem',
      Source: "'quoted",
      Owner: '+1 team',
      Baseline: '-5',
      Target: '1/2',
    },
    '=1+1',
  );
  await expectSaved(page, '+1 team');
  await expect.poll(() => savedText(page)).toContain('1/2');
  const before = await savedCards(page);
  const { text } = await download(page, 'Download CSV');
  await empty(page);
  await press(page, 'Import cards');
  await chooseCsv(page, text);
  await press(page, 'Add 3 cards');
  await expectSaved(page, '+1 team');
  expect(await savedCards(page)).toEqual(before);
});

test('AC-63: what Excel would change comes back as typed', async ({ page }) => {
  await start(page, {
    ...NUMBER,
    [BETTER]: 'Higher',
    'Baseline from': 'Mar 2027',
    Source: '007',
    Baseline: '-250.5',
    Target: '123456789.25',
  });
  await expectSaved(page, '123456789.25');
  const before = await savedCards(page);
  const { text } = await download(page, 'Download CSV');
  // An apostrophe keeps Excel from reading it as a date or rounding it.
  for (const cell of [",'Mar 2027,", ",'007,", ',-250.5,', ",'123456789.25,"])
    expect(text).toContain(cell);
  await empty(page);
  await press(page, 'Import cards');
  await chooseCsv(page, text);
  await press(page, 'Add 1 card');
  await expectSaved(page, '123456789.25');
  expect(await savedCards(page)).toEqual(before);
});

test('AC-64, AC-65: copied Markdown can be pasted in, for each kind', async ({
  page,
}) => {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  const awkward = {
    Owner: 'Source: the web team',
    Source: '- **Bold:** #1 `code`',
  };
  const all = [
    { ...SHARE, ...awkward },
    { ...NUMBER, Baseline: '-5', [BETTER]: 'Higher' },
    AVERAGE,
  ];
  let text = '';
  for (const [index, parts] of all.entries()) {
    if (index > 0) await newCard(page);
    await start(page, parts, `Card ${index}`);
    text += `${await copied(page, 'Copy as Markdown')}\n`;
  }
  await expectSaved(page, 'calls answered');
  const before = await savedCards(page);
  await empty(page);
  await press(page, 'Import cards');
  await pasteText(page, `Here you go:\n\n\`\`\`\n${text}\`\`\`\n`);
  await expect(canAdd(page).getByRole('listitem')).toHaveText([
    'Card 0A share, in %. Ready',
    'Card 1A number. Ready',
    'Card 2An average. Ready',
  ]);
  await press(page, 'Add 3 cards');
  await expectSaved(page, 'calls answered');
  expect(await savedCards(page)).toEqual(before.reverse());
});

test('AC-66: a CSV with only names gives cards to work out', async ({
  page,
}) => {
  await openImport(page);
  await chooseCsv(page, THREE);
  await expect(canAdd(page).getByRole('listitem')).toHaveText(
    ['One', 'Two', 'Three'].map(
      (name) => `${name}No kind yet. Say how it is worked out`,
    ),
  );
});

test('AC-67: other words for the choices are understood', async ({ page }) => {
  await openImport(page);
  await chooseCsv(
    page,
    'measure,kind,baseline,one number for each,better\nOn time,percentage,82%,monthly,up\n',
  );
  await press(page, 'Add 1 card');
  const parts = {
    [KIND]: 'A share, in %',
    Baseline: '82',
    [EVERY]: 'Month',
    [BETTER]: 'Higher',
  };
  await expect(titleField(page)).toHaveValue('On time');
  expect(await readFields(page, parts)).toEqual(parts);
});

test('AC-68, AC-72: one with a problem is named, and the good one is offered', async ({
  page,
}) => {
  await openImport(page);
  await chooseCsv(
    page,
    `measure,kind\nGood,count\nBad,ratio\n${'x'.repeat(81)},count\n`,
  );
  await expect(canAdd(page).getByRole('listitem')).toHaveText([
    'GoodA number. Say how it is worked out',
  ]);
  await expect(cannotAdd(page).getByRole('listitem')).toHaveText([
    'BadRow 3: "ratio" is not a kind of measure. It can be "A number", "A share, in %", "An average" or "Another way".',
    `${'x'.repeat(81)}The title is 81 characters. The limit is 80.`,
  ]);
  await expect(
    page.getByRole('button', { name: 'Add 1 card', exact: true }),
  ).toBeVisible();
});

test('AC-69, AC-77: an import adds to the end, and Undo takes it all back', async ({
  page,
}) => {
  await rename(page, 'Mine');
  await newCard(page);
  await start(page, SHARE, 'Mine too');
  await expectSaved(page, 'Drivers may rush');
  const before = await savedCards(page);
  await openImport(page);
  await chooseCsv(page, THREE);
  await press(page, 'Add 3 cards');
  await expect(status(page)).toContainText('Added 3 cards.');
  await expect(titleField(page)).toHaveValue('One');
  await expectSaved(page, 'Three');
  expect((await savedCards(page)).slice(0, 2)).toEqual(before);
  await showList(page);
  await expect
    .poll(() => titles(page))
    .toEqual(['Mine too', 'Mine', 'One', 'Two', 'Three']);
  await undo(page).click();
  await expect.poll(() => titles(page)).toEqual(['Mine too', 'Mine']);
  await expect.poll(() => savedCards(page)).toEqual(before);
});

test('AC-70: cancelling adds nothing', async ({ page }) => {
  await rename(page, 'Mine');
  await openImport(page);
  await chooseCsv(page, THREE);
  await expect(canAdd(page).getByRole('listitem')).toHaveCount(3);
  await press(page, 'Cancel');
  await expect(importPanel(page)).toHaveCount(0);
  await expectItems(page);
  await expect.poll(() => titles(page)).toEqual(['Mine']);
  await expectSaved(page, 'Mine');
  expect(await savedText(page)).not.toContain('Three');
});

test('AC-71: a file that cannot be used says why and adds nothing', async ({
  page,
}) => {
  await rename(page, 'Mine');
  await openImport(page);
  await chooseCsv(page, 'name,kind\nOne,count\n');
  await expect(alert(page)).toHaveText(
    'The file has no "measure" column. Nothing was added.',
  );
  await chooseCsv(page, 'measure\n');
  await expect(alert(page)).toHaveText(
    'There are no cards in the file. Nothing was added.',
  );
  await chooseCsv(page, 'x'.repeat(1024 * 1024 + 1));
  await expect(alert(page)).toContainText('over the limit of 1 MB');
  await pasteText(page, 'just a note');
  await expect(alert(page)).toContainText('No cards were found.');
  expect(await savedText(page)).not.toContain('One');
});

test('AC-73: a file saved by Excel, in another order, is read correctly', async ({
  page,
}) => {
  await openImport(page);
  // Windows accents, semicolons, and a line break inside a cell.
  const text =
    'Owner;MEASURE;Left out;Target;Kind\r\nCafé team;Sales;"Two\nlines";0.5;A number\r\n';
  await chooseCsv(page, Buffer.from(text, 'latin1'));
  await press(page, 'Add 1 card');
  const parts = {
    [KIND]: 'A number',
    'What is left out': 'Two lines',
    Target: '0.5',
    Owner: 'Café team',
  };
  await expect(titleField(page)).toHaveValue('Sales');
  expect(await readFields(page, parts)).toEqual(parts);
});

test('AC-74: text with no column of its own is not lost silently', async ({
  page,
}) => {
  await openImport(page);
  await chooseCsv(page, 'measure,owner\nOne,Sales, north\nTwo,Shop\n');
  await expect(cannotAdd(page).getByRole('listitem')).toHaveText([
    'OneRow 2 has text after its last column. Put quotes around a text with a comma in it.',
  ]);
  await press(page, 'Choose something else');
  await chooseCsv(page, 'measure,,owner,color\nOne,lost,Shop,red\n');
  await expect(importPanel(page)).toContainText(
    'There is text under a column with no heading. It will not be imported.',
  );
  await expect(importPanel(page)).toContainText(
    'This column was not used: color.',
  );
});

test('AC-75, AC-76: a note or a label that is there twice is named', async ({
  page,
}) => {
  await openImport(page);
  await pasteText(
    page,
    [
      '## With a note',
      '- **Owner:** Shop manager',
      'Ask them on Monday.',
      '## Twice',
      '- **Owner:** Shop manager',
      '- **Owner:** Baker',
      '## Both',
      '- **Out of:** calls',
      '- **Divided by:** calls',
      '## Good',
      'owner: Baker',
    ].join('\n'),
  );
  await expect(cannotAdd(page).getByRole('listitem')).toHaveText([
    'With a noteThis is not part of a card: "Ask them on Monday."',
    'Twice"Owner" appears more than once.',
    'Both"Out of" and "Divided by" are the same part, and it appears more than once.',
  ]);
  await expect(canAdd(page).getByRole('listitem')).toHaveCount(1);
});

test('AC-78: Undo of an import goes away once an imported card is changed', async ({
  page,
}) => {
  await rename(page, 'Mine');
  const importThree = async () => {
    await openImport(page);
    await chooseCsv(page, THREE);
    await press(page, 'Add 3 cards');
    await expect(undo(page)).toBeVisible();
  };
  for (const change of [
    () => titleField(page).fill('typed'),
    () => field(page, 'Owner').fill('typed'),
    () => choice(page, KIND).selectOption('A number'),
  ]) {
    await importThree();
    await change();
    await expect(undo(page)).toHaveCount(0);
  }
  // Changing a card that was there before leaves it.
  await importThree();
  await openCard(page, 'Mine');
  await field(page, 'Owner').fill('still here');
  await undo(page).click();
  await expect(items(page)).toHaveCount(10);
  await expectSaved(page, 'still here');
});

test('cards can be imported on the first screen, by keyboard alone', async ({
  page,
}) => {
  await press(page, 'Delete card');
  await expect(undo(page)).toBeVisible();
  await page.waitForTimeout(200); // Nobody presses the next key sooner.
  await page.getByRole('button', { name: 'Import cards' }).focus();
  await page.keyboard.press('Enter');
  await expect(importPanel(page)).toBeFocused();
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  await page.keyboard.type('## Typed\n- Owner: Baker');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  await expect(importPanel(page)).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: 'Add 1 card' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(titleField(page)).toHaveValue('Typed');
  await undo(page).click();
  await expect(
    page.getByRole('button', { name: 'Start your first card' }),
  ).toBeVisible();
});

test('loading the newer work ends the Undo of an import', async ({ page }) => {
  await openImport(page);
  await chooseCsv(page, THREE);
  await press(page, 'Add 3 cards');
  await expectSaved(page, 'Three');
  const other = await page.context().newPage();
  await other.goto(TOOL);
  if (isPhone(other)) await items(other).first().click();
  await titleField(other).fill('Newer');
  await expectSaved(other, 'Newer');
  await expect(undo(page)).toBeVisible();
  await press(page, 'Load the newer cards');
  await expect(undo(page)).toHaveCount(0);
});

test("a phone's back button leaves the import", async ({ page }) => {
  test.skip(!isPhone(page), 'Wider screens add nothing to go back to');
  await showList(page);
  await openImport(page);
  await page.goBack();
  await expect(importPanel(page)).toHaveCount(0);
  await expectItems(page);
});

const AGENT_ROW = 'Like this tool? Here are the agentic instructions.';
const agentText = (page) =>
  page.getByRole('textbox', { name: 'Agent instructions' });

async function openAgent(page) {
  await expect(agentText(page)).toHaveCount(0);
  await page.getByText(AGENT_ROW).click();
  await expect(agentText(page)).toBeVisible();
}

test('AC-79, AC-80, AC-86: the copy and the skill hold the same text, and none of mine', async ({
  page,
}) => {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await rename(page, 'My secret title');
  await field(page, 'Owner').fill('secret owner');
  await openAgent(page);
  const words = await copied(page, 'Copy instructions');
  await expect(status(page)).toContainText('Copied.');
  const { name, text } = await download(page, 'Download skill');
  expect(name).toBe('define-kpis.zip');
  const file = (
    await readFile('src/tools/kpi-cards/SKILL.md', 'utf8')
  ).replaceAll('\r\n', '\n');
  expect(text).toContain(file);
  const [, settings, rest] = file.match(/^(---\n.*?\n---\n\n)(.*)$/s);
  expect(settings).toContain('name: define-kpis');
  expect(words).toBe(rest);
  await expect(agentText(page)).toHaveValue(rest);
  expect(words + text).not.toContain('secret');
});

test('AC-81: the instructions pasted into Import give one ready card', async ({
  page,
}) => {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await press(page, 'Delete card');
  await openAgent(page);
  const words = await copied(page, 'Copy instructions');
  await press(page, 'Import cards');
  await pasteText(page, words);
  await expect(canAdd(page).getByRole('listitem')).toHaveText([
    'Wait time on the library phoneAn average. Ready',
  ]);
  await expect(cannotAdd(page)).toHaveCount(0);
  await press(page, 'Add 1 card');
  await expect(titleField(page)).toHaveValue('Wait time on the library phone');
  await expect(field(page, 'Baseline')).toHaveValue('6.5');
  await expect(callout(page)).toHaveCount(0);
});

const RULES = [
  'Use roles or teams instead of names',
  'Never invent a baseline, a target, a date, a source or an owner.',
  'Never take a number from general knowledge, such as what is typical in an industry, and present it as mine.',
  'Suggest it under "Please confirm".',
  'Ask me to take out names and private details first',
];

test('AC-82: the instructions say what the agent must not do', async ({
  page,
}) => {
  await openAgent(page);
  const words = await agentText(page).inputValue();
  for (const rule of RULES) expect(words).toContain(rule);
});

test('AC-83: a blocked copy says so and selects the text', async ({ page }) => {
  await openAgent(page);
  await page.evaluate(() => {
    navigator.clipboard.writeText = () => Promise.reject(new Error('no'));
  });
  await press(page, 'Copy instructions');
  await expect(alert(page)).toContainText('Your browser blocked copying.');
  await expect(agentText(page)).toBeFocused();
  const isAllSelected = await agentText(page).evaluate(
    (box) => box.selectionStart === 0 && box.selectionEnd === box.value.length,
  );
  expect(isAllSelected).toBe(true);
});

test('AC-84, AC-85: the zip holds one folder with a skill agents accept', async ({
  page,
}) => {
  await openAgent(page);
  const [file] = await Promise.all([
    page.waitForEvent('download'),
    press(page, 'Download skill'),
  ]);
  const bytes = await readFile(await file.path());
  // The list of files at the end of the zip.
  const end = bytes.length - 22;
  expect(bytes.readUInt32LE(end)).toBe(0x06054b50);
  expect(bytes.readUInt16LE(end + 10)).toBe(1);
  const entry = bytes.readUInt32LE(end + 16);
  expect(bytes.toString('utf8', entry + 46, end)).toBe('define-kpis/SKILL.md');
  expect(bytes.toString('utf8')).toMatch(
    /\nname: [a-z0-9-]{1,64}\r?\ndescription: .{1,200}\r?\n---/,
  );
});

const extraWidth = (page) =>
  page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
const REST = Object.keys(SHARE).slice(3);

test('AC-87: Tab reaches everything in the editor, in order, with a full ring', async ({
  page,
}) => {
  const parts = {
    'A number': ['What is counted or added up?', 'Unit'],
    'A share, in %': ['Which part?', 'Out of what?'],
    'An average': ['What is added up?', 'Divided by what?', 'Unit'],
    'Another way': ['How is it worked out?', 'Unit'],
  };
  await rename(page, 'Mine');
  for (const [kind, names] of Object.entries(parts)) {
    await choice(page, KIND).selectOption(kind);
    await goToTop(page);
    await expectTabOrder(page, [
      ...itemStops(page, 'card', 'cards', ['MineSay how it is worked out']),
      'Name of the measure',
      'Export',
      'More for this card',
      KIND,
      ...names,
      ...REST,
      'Finished card',
      AGENT_ROW,
      'Go to the calculation',
      'Read the guide',
    ]);
    await expectPageEnd(page);
  }
  await expectMenu(page, 'Export', ['Copy as Markdown', 'Download CSV']);
  await expectMenu(page, 'More for this card', [
    'Duplicate card',
    'Delete card',
  ]);
  await showList(page);
  await expectMenu(page, 'More for your cards', [
    'Import cards',
    'Download backup',
    'Restore backup',
  ]);
});

// Safari goes by the place of a choice, so nothing may move up after the first one.
test('a first choice can be changed for the one after it', async ({ page }) => {
  await choice(page, KIND).focus();
  await page.keyboard.press('ArrowDown');
  await expect(field(page, 'What is counted or added up?')).toBeVisible();
  await page.keyboard.press('ArrowDown');
  await expect(field(page, 'Which part?')).toBeVisible();
  expect(await chosen(page, KIND)).toBe(SHARE[KIND]);
});

test('AC-87: a ready card is made, copied and deleted by keyboard alone', async ({
  page,
}) => {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  const { keyboard } = page;
  const go = async (name) => {
    await page.getByRole('button', { name, exact: true }).focus();
    await keyboard.press('Enter');
  };
  await titleField(page).focus();
  await keyboard.press('Control+a');
  await keyboard.type('Late parcels');
  await choice(page, KIND).focus();
  for (const [name, text] of Object.entries(SHARE)) {
    // Letters choose from a list, as they type in a field.
    if (CHOICES.includes(name)) await typeChoice(page, text);
    else await keyboard.type(text);
    if (!CHOICES.includes(name))
      await expect(field(page, name)).toHaveValue(text);
    else expect(await chosen(page, name)).toBe(text);
    await keyboard.press('Tab');
  }
  await expect(callout(page)).toHaveCount(0);
  await expect(change(page)).toHaveText('Up 13 percentage points');
  await go('Copy as Markdown');
  await expect(status(page)).toContainText('Copied.');
  await go('Delete card');
  await expect(
    page.getByRole('button', { name: 'Start your first card' }),
  ).toBeVisible();
  await page.waitForTimeout(200); // Nobody presses the next key sooner.
  await keyboard.press('Tab');
  await expect(undo(page)).toBeFocused();
  await keyboard.press('Enter');
  await expect(titleField(page)).toHaveValue('Late parcels');
});

test('the first screen says what the tool does, and Tab reaches all of it', async ({
  page,
}) => {
  await press(page, 'Delete card');
  await expectSaved(page, '"cards":[]');
  await page.evaluate((key) => localStorage.setItem(key, '{'), SAVED);
  await page.reload();
  await expect(alert(page)).toBeVisible();
  await expect(
    page.getByRole('heading', { name: 'Define a number everyone can trust' }),
  ).toBeVisible();
  await expect(
    page.getByText(/^Say how it is worked out, where it stands/),
  ).toBeVisible();
  expect(await extraWidth(page)).toBeLessThanOrEqual(0);
  await expect(list(page)).toHaveCount(0);
  await goToTop(page);
  await expectTabOrder(page, [
    ...headerStops(page),
    'Download the saved file',
    'Start again',
    'Start your first card',
    'See it with sample cards',
    'Import cards',
    'Restore backup',
    AGENT_ROW,
  ]);
  await expectPageEnd(page);
});

test('AC-88: the page does not scroll sideways, and all of the finished card shows', async ({
  page,
}) => {
  const word = 'x'.repeat(240);
  await rename(page, word.slice(0, 80));
  const expectToFit = async () => {
    expect(await extraWidth(page)).toBeLessThanOrEqual(0);
    const cutOff = await finished(page).evaluate((card) =>
      [card, ...card.querySelectorAll('*')]
        .filter(
          (one) =>
            one.scrollWidth > one.clientWidth + 1 &&
            getComputedStyle(one).display !== 'inline',
        )
        .map((one) => one.outerHTML.slice(0, 80)),
    );
    expect(cutOff).toEqual([]);
    const box = await finished(page).boundingBox();
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(page.viewportSize().width);
  };
  await fillIn(page, {
    ...AVERAGE,
    'What is added up?': word,
    'Divided by what?': word.slice(1),
    Unit: word.slice(0, 40),
    'What is left out': word,
    Source: word.slice(0, 160),
    Baseline: '-999999999.99',
    'Baseline from': word.slice(0, 60),
    Target: '-999999999.98',
    'Reach it by': word.slice(0, 60),
    Owner: word.slice(0, 60),
    'What could get worse': word,
  });
  await expect(change(page)).toBeVisible();
  await expectToFit();
  await fillIn(page, { Baseline: '1,000,000,000,000,000,000', Unit: '' });
  await expectToFit();
});

test("the browser's back button returns to the list, then leaves", async ({
  page,
}) => {
  await rename(page, 'Mine');
  await expectSaved(page, 'Mine');
  await page.goto('/');
  await page.goto(TOOL);
  const item = items(page).filter({ hasText: 'Mine' });
  await item.click();
  await expect(titleField(page)).toBeVisible();
  if (isPhone(page)) {
    await page.goBack();
    await expect(item).toBeFocused();
    await expect(titleField(page)).toBeHidden();
    // The button on the page goes the same way back, so nothing piles up.
    await item.click();
    await showList(page);
  }
  await page.goBack();
  await expect(page).toHaveURL('/');
});

test('a refresh keeps the card open, and a new visit starts at the list', async ({
  page,
}) => {
  await rename(page, 'Mine');
  await expectSaved(page, 'Mine');
  await page.reload();
  await expect(titleField(page)).toBeVisible();
  const visit = await page.context().newPage();
  await visit.goto(TOOL);
  await expectItems(visit);
  if (isPhone(page)) await expect(titleField(visit)).toBeHidden();
});

test('the agent instructions are used by keyboard', async ({ page }) => {
  await page.getByText(AGENT_ROW).focus();
  await page.keyboard.press('Enter');
  for (const name of [
    'Copy instructions',
    'Download skill',
    'How to add a skill',
    'Agent instructions',
  ]) {
    await page.keyboard.press('Tab');
    expect(await readFocus(page)).toMatchObject({ name, ring: GREEN });
  }
});

const heading = (page, name) => page.getByRole('heading', { name });

test('the guide opens from the counts at its top, and the work is kept', async ({
  page,
}) => {
  await rename(page, 'Kept');
  await page.getByRole('link', { name: 'Read the guide' }).focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(`${TOOL}/guide`);
  const title = heading(page, 'A target can be met while things get worse');
  await expect(title).toBeFocused();
  await expect(title).toBeInViewport();
  expect(await extraWidth(page)).toBeLessThanOrEqual(0);
  const back = page.getByRole('link', {
    name: 'Back to the KPI cards',
  });
  await expect(back).toHaveCount(2);
  await back.last().click();
  await expect(page).toHaveURL(TOOL);
  // The way back is a new visit, so a phone shows the list.
  await expectItems(page);
  await expect.poll(() => titles(page)).toEqual(['Kept']);
});

test('"How to add a skill" opens that part of the guide', async ({ page }) => {
  await openAgent(page);
  await page.getByRole('link', { name: 'How to add a skill' }).click();
  const part = heading(page, 'How to add a skill');
  await expect(part).toBeFocused();
  await expect(part).toBeInViewport();
  await expect(page.locator('article li a')).toHaveCount(4);
});

test('the guide ends with a blank template to download by keyboard', async ({
  page,
}) => {
  await page.goto(`${TOOL}/guide`);
  const link = page.getByRole('link', { name: 'Download a blank template' });
  await link.focus();
  // As a separate file, Vercel would replace its name.
  expect(await link.getAttribute('href')).toMatch(/^data:/);
  const downloading = page.waitForEvent('download');
  await page.keyboard.press('Enter');
  const file = await downloading;
  expect(file.suggestedFilename()).toBe('kpi-card-template.xlsx');
  expect(await readFile(await file.path())).toEqual(
    await readFile('src/tools/kpi-cards/template.xlsx'),
  );
});

const NOTE = 'These are sample cards. Change anything you like.';
const SAMPLE_KEY = 'aw:kpi-cards-sample:v1';
const savedSamples = (page) =>
  page.evaluate((key) => localStorage.getItem(key), SAMPLE_KEY);

test('AC-89: the first screen opens the tool with 14 sample cards', async ({
  page,
}) => {
  await press(page, 'Delete card');
  await expect(undo(page)).toBeVisible();
  await page.waitForTimeout(200); // Nobody presses the next key sooner.
  await page.getByRole('link', { name: 'See it with sample cards' }).focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(`${TOOL}/sample`);
  await expect(page.getByText(NOTE)).toBeVisible();
  await expect(items(page)).toHaveCount(14);
  const words = await items(page).allTextContents();
  const ready = words.filter((text) => text.endsWith('Ready')).length;
  expect(ready).toBeGreaterThan(0);
  expect(ready).toBeLessThan(14);
  expect(await extraWidth(page)).toBeLessThanOrEqual(0);
});

test('AC-90, AC-91: samples leave my own cards alone, and I can go back to them', async ({
  page,
}) => {
  await rename(page, 'My own');
  await field(page, 'Owner').fill('mine');
  await expectSaved(page, '"mine"');
  const mine = await savedText(page);
  await page.goto(`${TOOL}/sample`);
  await items(page).first().click();
  await rename(page, 'Changed sample');
  await expect.poll(() => savedSamples(page)).toContain('Changed sample');
  await press(page, 'Delete card');
  await expect(items(page)).toHaveCount(13);
  expect(await savedText(page)).toBe(mine);

  await page.getByRole('link', { name: 'Go to your own cards' }).focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(TOOL);
  await expect(page.getByText(NOTE)).toHaveCount(0);
  await expectItems(page);
  await expect.poll(() => titles(page)).toEqual(['My own']);
  await items(page).click();
  await expect(field(page, 'Owner')).toHaveValue('mine');
  expect(await savedText(page)).toBe(mine);
});

test('the samples can all be brought back', async ({ page }) => {
  const sample = JSON.parse(
    await readFile('src/tools/kpi-cards/sample.json', 'utf8'),
  );
  const one = { cards: sample.cards.slice(0, 1), selectedId: null };
  await page.evaluate(
    ([key, text]) => localStorage.setItem(key, text),
    [SAMPLE_KEY, JSON.stringify(one)],
  );
  await page.goto(`${TOOL}/sample`);
  await items(page).click();
  await press(page, 'Delete card');
  await press(page, 'Bring back the sample cards');
  await expect(items(page)).toHaveCount(14);
  await expect(undo(page)).toHaveCount(0);
  await expect(page.getByRole('main')).toBeFocused();
});

test('writing, exporting, importing and restoring sends nothing to outside hosts', async ({
  page,
  context,
  baseURL,
}) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  const hosts = new Set();
  context.on('request', (request) => {
    const { protocol, host } = new URL(request.url());
    if (protocol.startsWith('http')) hosts.add(host);
  });
  for (const address of [`${TOOL}/guide`, `${TOOL}/sample`]) {
    await page.goto(address, { waitUntil: 'networkidle' });
  }
  await items(page).first().click();
  await copied(page, 'Copy as Markdown');
  const csv = await download(page, 'Download CSV');
  await openImport(page);
  await chooseCsv(page, csv.text);
  await press(page, 'Add 14 cards');
  await expect(titleField(page)).toBeVisible();
  await showList(page);
  const { text } = await download(page, 'Download backup');
  await restoreFile(page, text);
  await press(page, 'Replace my cards');
  await expect(status(page)).toContainText('Backup restored.');
  await page.waitForLoadState('networkidle');
  expect([...hosts]).toEqual([new URL(baseURL).host]);
});
