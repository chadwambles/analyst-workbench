import { readFile } from 'node:fs/promises';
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
  unfoldRows,
} from './keyboard.js';
import { readFields, unfoldAll } from './reveal.js';

// Every criterion in specs/process-map.md has a test here.

const TOOL = '/tools/process-map';
const isPhone = (page) => page.viewportSize().width < 700;
// Without room beside the page the list is out of sight. What is in it counts too.
const list = (page) =>
  page.getByRole('list', { name: 'Your maps', includeHidden: true });
const items = (page) => list(page).getByRole('button', { includeHidden: true });
const field = (page, name) => page.getByRole('textbox', { name, exact: true });
const titleField = (page) => field(page, 'Map title');
const press = (page, name) =>
  page.getByRole('button', { name, exact: true }).click();

// On a phone the editor covers the list.
async function showList(page) {
  if (isPhone(page)) await press(page, 'Back to your maps');
  else await showItems(page);
  await expect(list(page)).toBeVisible();
}

async function newMap(page) {
  await showList(page);
  await press(page, 'New map');
  await expect(titleField(page)).toHaveValue('Untitled map');
}

async function rename(page, title) {
  await titleField(page).fill(title);
  await titleField(page).press('Enter');
}

test.beforeEach(async ({ page }) => {
  await page.goto(TOOL);
  await press(page, 'Start your first map');
  await expect(titleField(page)).toBeVisible();
});

test('AC-1: the first map is created, selected and open', async ({ page }) => {
  await expect(titleField(page)).toHaveValue('Untitled map');
  // On a phone focus lands on the editor, so its keyboard does not pop up.
  await expect(
    isPhone(page)
      ? page.getByRole('region', { name: 'Editor' })
      : titleField(page),
  ).toBeFocused();
  await showList(page);
  await expect(items(page)).toHaveText(['Untitled mapNo steps yet']);
  await expect(items(page)).toHaveAttribute('aria-current', 'true');
});

test('AC-2: renaming changes only that map', async ({ page }) => {
  await newMap(page);
  await rename(page, 'Ideas for spring');
  await expect(titleField(page)).toHaveValue('Ideas for spring');
  await showList(page);
  await expect(items(page)).toHaveText([
    'Ideas for springNo steps yet',
    'Untitled mapNo steps yet',
  ]);
});

test('AC-3: a title stops at 80 characters', async ({ page }) => {
  await titleField(page).fill('x'.repeat(80));
  await titleField(page).press('End');
  await titleField(page).pressSequentially('y');
  await expect(titleField(page)).toHaveValue('x'.repeat(80));
});

test('AC-4: clearing the title brings the first one back', async ({ page }) => {
  await rename(page, 'Ideas');
  await expect(titleField(page)).toHaveValue('Ideas');
  await rename(page, '');
  await expect(titleField(page)).toHaveValue('Untitled map');
});

const table = (page) => page.getByRole('table', { name: 'Steps' });
const cell = (page, label, row) => field(page, `${label}, step ${row}`);
const pick = (page, label, row) =>
  page.getByRole('combobox', { name: `${label}, step ${row}`, exact: true });
const undo = (page) => page.getByRole('button', { name: 'Undo', exact: true });
const status = (page) => page.getByRole('status');
const alert = (page) => page.getByRole('alert');
const YES = 'Next, or if yes';

// Every step, as the text of its fields without the place.
const steps = (page) =>
  readFields(table(page), ['Step', 'Who does it', YES, 'If no']);
const names = async (page) => (await steps(page)).map(([name]) => name);

const addButton = (page) =>
  page
    .getByRole('region', { name: 'Steps' })
    .getByRole('button', { name: 'Add a step', exact: true });

async function paste(page, text) {
  await press(page, 'Add several at once');
  const box = field(page, 'Paste steps, one per line');
  await expect(box).toBeFocused();
  await box.fill(text);
  await press(page, 'Add these steps');
  return box;
}

const lines = (...rows) => rows.map((cells) => cells.join('\t')).join('\n');
const crowd = (count) =>
  Array.from({ length: count }, (_, i) => `Do ${i}`).join('\n');

async function start(page, ...rows) {
  await paste(page, lines(...rows));
  await expect(table(page).locator('[data-row]')).toHaveCount(rows.length);
}

const NEXT = 'The next step';
const NOT = ''; // It isn't a question, so there is no "If no".

test('AC-5: a new step goes at the end, ready for its name', async ({
  page,
}) => {
  await paste(page, 'Take the order');
  await addButton(page).click();
  await expect(cell(page, 'Step', 2)).toBeFocused();
  expect(await steps(page)).toEqual([
    ['Take the order', '', NEXT, NOT],
    ['', '', NEXT, NOT],
  ]);
  await expect(page.getByText('Write a role, not a name.')).toBeVisible();
});

test('AC-6, AC-7: a question mark makes a question, and what I chose stays', async ({
  page,
}) => {
  await start(page, ['Paid'], ['Pack it']);
  const chosen = pick(page, 'If no', 1).locator('option:checked');
  await expect(pick(page, 'If no', 1)).toHaveCount(0);
  await cell(page, 'Step', 1).press('End');
  await cell(page, 'Step', 1).pressSequentially('?');
  await expect(chosen).toHaveText('Choose');
  await pick(page, 'If no', 1).selectOption('The end');
  await cell(page, 'Step', 1).press('Backspace');
  await expect(cell(page, 'Step', 1)).toHaveValue('Paid');
  await expect(chosen).toHaveText('The end');
  // It can be emptied again.
  await pick(page, 'If no', 1).selectOption('Choose');
  await cell(page, 'Step', 1).focus();
  await expect(pick(page, 'If no', 1)).toHaveCount(0);
});

test('AC-8: a step moves to its new place, and keeps the focus', async ({
  page,
}) => {
  await start(page, ['A'], ['B'], ['C'], ['D']);
  await pick(page, 'Place', 4).focus();
  await pick(page, 'Place', 4).selectOption('2');
  await expect(pick(page, 'Place', 2)).toBeFocused();
  expect(await names(page)).toEqual(['A', 'D', 'B', 'C']);
  await expect(pick(page, 'Place', 2)).toHaveValue('2');
  // Down again, so that other rows are the ones that move.
  await pick(page, 'Place', 2).selectOption('4');
  await expect(pick(page, 'Place', 4)).toBeFocused();
  expect(await names(page)).toEqual(['A', 'B', 'C', 'D']);
});

test('a typed place of two digits is one number', async ({ page }) => {
  await paste(page, crowd(14));
  await pick(page, 'Place', 5).focus();
  await page.keyboard.type('12', { delay: 80 });
  await expect(pick(page, 'Place', 12)).toBeFocused();
  expect((await names(page))[11]).toBe('Do 4');
  // Leaving the field does not wait, and the focus goes where it was sent.
  // In another row, because Safari puts digits typed in the same field within a
  // second together, and 12 and 3 make 123.
  await pick(page, 'Place', 14).focus();
  await page.keyboard.type('3');
  // Next is the "Delete" of the row, wherever that row is now.
  await page.keyboard.press('Tab');
  await expect(
    page.getByRole('button', { name: 'Delete step 3', exact: true }),
  ).toBeFocused();
  expect((await names(page))[2]).toBe('Do 13');
});

test('Undo right after typing a place does no harm', async ({ page }) => {
  await paste(page, 'Mine\nMine too');
  await paste(page, 'One\nTwo');
  await pick(page, 'Place', 4).focus();
  await page.keyboard.press('1');
  await page.keyboard.press('ControlOrMeta+z');
  await expect(table(page).locator('[data-row]')).toHaveCount(2);
  await page.waitForTimeout(1500); // For the typed place to finish.
  expect(await names(page)).toEqual(['Mine', 'Mine too']);
  await page.reload();
  await expect(table(page).locator('[data-row]')).toHaveCount(2);
  expect(await names(page)).toEqual(['Mine', 'Mine too']);
});

test('AC-9: an arrow stays with its step when that step moves', async ({
  page,
}) => {
  await start(page, ['A', '', '4'], ['B'], ['C'], ['Pack the order']);
  const chosen = pick(page, YES, 1).locator('option:checked');
  await expect(chosen).toHaveText('4. Pack the order');
  await pick(page, 'Place', 4).selectOption('2');
  await expect(chosen).toHaveText('2. Pack the order');
});

test('AC-11: a step is not offered to itself', async ({ page }) => {
  await start(page, ['A'], ['B?'], ['(no name yet)']);
  // Only what can be chosen. "Choose" stays, out of sight. See ChoiceField.
  const offered = async (label) => {
    await unfoldAll(page);
    return pick(page, label, 2).locator('option:enabled').allTextContents();
  };
  const places = [NEXT, 'The end', '1. A', '3.'];
  expect(await offered(YES)).toEqual(places);
  expect(await offered('If no')).toEqual(['Choose', ...places]);
});

test('AC-12: rows copied from a spreadsheet keep everything', async ({
  page,
}) => {
  await paste(
    page,
    'Take the order\tSales\t\t\r\nIn stock?\tWarehouse\tThe next step\t1\r\nPack it\tWarehouse\tThe end\r\nCall\r\n',
  );
  expect(await steps(page)).toEqual([
    ['Take the order', 'Sales', NEXT, NOT],
    ['In stock?', 'Warehouse', NEXT, '1. Take the order'],
    ['Pack it', 'Warehouse', 'The end', NOT],
    ['Call', '', NEXT, NOT],
  ]);
  await expect(
    page.getByRole('button', { name: 'Add several at once' }),
  ).toBeFocused();
});

test('AC-13, AC-14: a number is a line of the paste, without empty ones', async ({
  page,
}) => {
  await start(page, ['A'], ['B'], ['C']);
  await paste(page, 'D\t\t2\n\nE\t\t1');
  const [, , , fourth, fifth] = await steps(page);
  expect(fourth[2]).toBe('5. E');
  expect(fifth[2]).toBe('4. D');
});

test('AC-15: one line that cannot be used adds nothing', async ({ page }) => {
  const text = 'A\nB\t\t3';
  const box = await paste(page, text);
  await expect(alert(page)).toHaveText(
    'Line 2: There is no line 3 to go to. Nothing was added.',
  );
  await expect(box).toBeFocused();
  await expect(box).toHaveValue(text);
  await expect(table(page)).toHaveCount(0);
});

test('AC-16: a full map refuses a paste, and says why', async ({ page }) => {
  await paste(page, crowd(60));
  await expect(table(page).locator('[data-row]')).toHaveCount(60);
  const box = await paste(page, 'One more');
  await expect(alert(page)).toHaveText(
    'That would make 61 steps. The limit is 60. Nothing was added.',
  );
  await expect(box).toHaveValue('One more');
  await expect(table(page).locator('[data-row]')).toHaveCount(60);
});

test('AC-17, AC-63: a full map takes no new step, and one deleted from it has no way back', async ({
  page,
}) => {
  await paste(page, crowd(60));
  await expect(addButton(page)).toBeDisabled();
  await expect(
    page.getByText(
      'This map is full. The limit is 60 steps. Split the process into two maps.',
    ),
  ).toBeVisible();
  await press(page, 'Delete step 60');
  await expect(undo(page)).toBeVisible();
  await addButton(page).click();
  await expect(undo(page)).toHaveCount(0);
  await expect(addButton(page)).toBeDisabled();
});

test('AC-18: Undo takes back every step that was pasted', async ({ page }) => {
  await start(page, ['A?', 'Sales', '', 'The end'], ['B', 'Sales', '1']);
  const before = await steps(page);
  await paste(page, 'One\nTwo\t\t1\nThree');
  await expect(status(page)).toContainText('Added 3 steps.');
  await undo(page).click();
  await expect(table(page).locator('[data-row]')).toHaveCount(2);
  expect(await steps(page)).toEqual(before);
});

test('AC-19: Undo of a paste ends when one of its steps is used', async ({
  page,
}) => {
  await paste(page, 'Mine\nMine too');
  const rows = table(page).locator('[data-row]');
  let count = 2;
  for (const change of [
    () => cell(page, 'Who does it', count).fill('Sales'),
    () => pick(page, 'Place', count).selectOption('1'),
    () => pick(page, YES, 1).selectOption({ index: count }),
    () => pick(page, YES, count - 3).selectOption(NEXT),
  ]) {
    // So that nothing leads to what is pasted.
    await pick(page, YES, count).selectOption('The end');
    await paste(page, 'One\nTwo\nThree');
    count += 3;
    await expect(rows).toHaveCount(count);
    // Changing one of the others leaves it.
    await cell(page, 'Step', 2).fill(`Changed ${count}`);
    await expect(undo(page)).toBeVisible();
    await change();
    await expect(undo(page)).toHaveCount(0);
  }
});

const callout = (page) => page.getByRole('region', { name: 'What is missing' });
const reason = (page) => field(page, 'Why nothing can go wrong');
const counts = (page) =>
  page.getByRole('list', { name: 'Counts' }).getByRole('listitem');

async function expectStatus(page, words) {
  await showList(page);
  await expect(items(page)).toHaveText([new RegExp(`${words}$`)]);
  if (isPhone(page)) await items(page).click();
}

// Reads the callout, and presses its button.
async function follow(page, message, action) {
  await expect(callout(page).getByRole('paragraph')).toHaveText(message);
  await callout(page)
    .getByRole('button', { name: action, exact: true })
    .click();
}

// The steps so far, the status, and where the callout goes.
async function expectMissing(page, rows, { words, message, action, goes }) {
  await start(page, ...rows);
  await expectStatus(page, words);
  await follow(page, message, action);
  await expect(goes).toBeFocused();
}

const ORDER = ['Take the order', 'Sales'];
const PACK = ['Pack it', 'Warehouse'];
const ASK = ['In stock?', 'Warehouse', NEXT, 'The end'];

test('AC-20: no steps, then only one', async ({ page }) => {
  await expectStatus(page, 'No steps yet');
  await follow(page, 'What happens first?', 'Add a step');
  await cell(page, 'Step', 1).fill('Take the order');
  await cell(page, 'Who does it', 1).fill('Sales');
  await expectStatus(page, 'Add another step');
  await follow(
    page,
    'One step is not a process yet. What happens after it?',
    'Add a step',
  );
  await expect(cell(page, 'Step', 2)).toBeFocused();
});

test('AC-21: a step without a name', async ({ page }) => {
  await expectMissing(page, [ORDER, ['(no name yet)', 'Sales']], {
    words: 'Finish the steps',
    message: 'Step 2 has no name yet.',
    action: 'Go to step 2',
    goes: cell(page, 'Step', 2),
  });
});

test('AC-22: a step that nobody does', async ({ page }) => {
  await expectMissing(page, [ORDER, ['Pack it']], {
    words: 'Say who does it',
    message: 'Who does step 2, Pack it?',
    action: 'Go to step 2',
    goes: cell(page, 'Who does it', 2),
  });
});

test('nothing chosen for what comes next', async ({ page }) => {
  await expectMissing(page, [ORDER, [...PACK, '(not chosen yet)']], {
    words: 'Say what comes next',
    message: 'What comes after step 2, Pack it?',
    action: 'Go to step 2',
    goes: pick(page, YES, 2),
  });
});

test('AC-23: a question without an "If no"', async ({ page }) => {
  await expectMissing(page, [['In stock?', 'Sales'], PACK], {
    words: 'Finish the questions',
    message: 'What happens after step 1, In stock?, if the answer is no?',
    action: 'Go to step 1',
    goes: pick(page, 'If no', 1),
  });
});

test('AC-24, AC-25: both answers go to the same place', async ({ page }) => {
  const message = (step) =>
    `Both answers to step ${step}, In stock?, go to the same place. What is different if the answer is no?`;
  await expectMissing(page, [['In stock?', 'Sales', NEXT, '2'], PACK], {
    words: 'Finish the questions',
    message: message(1),
    action: 'Go to step 1',
    goes: pick(page, 'If no', 1),
  });
  await pick(page, 'If no', 1).selectOption('The end');
  await expect(callout(page)).toHaveCount(0);
  // As the last step, the next step is the end.
  await pick(page, 'Place', 1).selectOption('2');
  await expect(callout(page).getByRole('paragraph')).toHaveText(message(2));
  await expectStatus(page, 'Finish the questions');
});

test('AC-26: an "If no" on a step that is not a question', async ({ page }) => {
  await expectMissing(page, [[...ORDER, NEXT, 'The end'], PACK], {
    words: 'Finish the questions',
    message:
      'Step 1, Take the order, has an "If no" but is not a question. End it with a question mark, or empty its "If no".',
    action: 'Go to step 1',
    goes: pick(page, 'If no', 1),
  });
});

test('AC-27: a step that nothing leads to', async ({ page }) => {
  await expectMissing(
    page,
    [ORDER, [...PACK, 'The end'], ['Cancel it', 'Sales']],
    {
      words: 'Connect every step',
      message:
        'Nothing leads to step 3, Cancel it. Which step goes there? It can also be the "If no" of a question further up.',
      action: 'Go to step 2',
      goes: pick(page, YES, 2),
    },
  );
});

test('AC-28: work that never ends', async ({ page }) => {
  await expectMissing(page, [ORDER, [...PACK, '1']], {
    words: 'Give every path an end',
    message:
      'After step 2, Pack it, the work goes around and never ends. Where does it stop?',
    action: 'Go to step 2',
    goes: pick(page, YES, 2),
  });
});

test('AC-29: ending the step it names cuts nothing off', async ({ page }) => {
  await expectMissing(page, [ORDER, PACK, ['Send it', 'Sales', '2']], {
    words: 'Give every path an end',
    message:
      'After step 3, Send it, the work goes around and never ends. Where does it stop?',
    action: 'Go to step 3',
    goes: pick(page, YES, 3),
  });
  await pick(page, YES, 3).selectOption('The end');
  await expectStatus(page, 'Ask what can go wrong');
});

test('AC-30: a question that never ends is asked about its no', async ({
  page,
}) => {
  await expectMissing(page, [ORDER, PACK, ['Paid?', 'Sales', '2', '1']], {
    words: 'Give every path an end',
    message:
      'After step 3, Paid?, the work goes around and never ends. Where does it stop?',
    action: 'Go to step 3',
    goes: pick(page, 'If no', 3),
  });
});

test('AC-31, AC-35: a map with nothing missing is ready, also when work goes back', async ({
  page,
}) => {
  await start(page, ORDER, ['Paid?', 'Sales', NEXT, '1'], PACK);
  await expect(callout(page)).toHaveCount(0);
  await expect(counts(page)).toHaveText([
    '3 steps',
    '2 lanes',
    '1 handoff',
    '0 gaps',
  ]);
  await expectStatus(page, 'Ready');
});

test('AC-32, AC-33, AC-34: a map without a question needs a reason, and keeps it', async ({
  page,
}) => {
  await start(page, ORDER, PACK);
  await expectStatus(page, 'Ask what can go wrong');
  await follow(
    page,
    'Where can this go another way? Add a question, such as "Is the order complete?". If nothing can go wrong, say why.',
    'Go to the reason',
  );
  await expect(reason(page)).toBeFocused();
  await reason(page).fill('A machine does all of it');
  await expect(callout(page)).toHaveCount(0);
  await expectStatus(page, 'Ready');
  await cell(page, 'Step', 1).fill('Take the order?');
  await expect(reason(page)).toHaveCount(0);
  await cell(page, 'Step', 1).fill('Take the order');
  await expect(reason(page)).toHaveValue('A machine does all of it');
});

test('AC-36: spaces are not a name, and do not hide a question mark', async ({
  page,
}) => {
  await start(page, ORDER, ASK, PACK);
  await cell(page, 'Step', 1).fill('   ');
  await expectStatus(page, 'Finish the steps');
  await cell(page, 'Step', 1).fill('Paid?  ');
  await expect(pick(page, 'If no', 1).locator('option:checked')).toHaveText(
    'Choose',
  );
  await expectStatus(page, 'Finish the questions');
});

test('AC-37, AC-38: lanes and handoffs', async ({ page }) => {
  await start(page, ORDER, PACK, ['Send it', 'Sales']);
  const expectLanes = (lanes, handoffs) =>
    expect(counts(page)).toHaveText([/steps/, lanes, handoffs, /gap/]);
  await expectLanes('2 lanes', '2 handoffs');
  await cell(page, 'Who does it', 2).fill('sales ');
  await expectLanes('1 lane', '0 handoffs');
  await cell(page, 'Who does it', 1).fill('Ware house');
  await cell(page, 'Who does it', 2).fill('Warehouse');
  await cell(page, 'Who does it', 3).fill('Warehouse');
  await expectLanes('2 lanes', '1 handoff');
});

test('AC-39: two answers to one step are one handoff', async ({ page }) => {
  await start(page, ['In stock?', 'Sales', NEXT, '2'], PACK);
  await expect(counts(page).nth(2)).toHaveText('1 handoff');
  await pick(page, YES, 1).selectOption('The end');
  await expect(counts(page).nth(2)).toHaveText('1 handoff');
  await cell(page, 'Step', 1).fill('In stock');
  await expect(counts(page).nth(2)).toHaveText('0 handoffs');
});

test('AC-40, AC-41: gaps go down one at a time', async ({ page }) => {
  await start(page, ['A'], ['B'], ['C?', 'x', NEXT, 'The end'], ['D', 'x']);
  await expect(counts(page).nth(3)).toHaveText('2 gaps');
  await cell(page, 'Who does it', 1).fill('x');
  await expect(counts(page).nth(3)).toHaveText('1 gap');
  await cell(page, 'Who does it', 2).fill('x');
  await expect(counts(page).nth(3)).toHaveText('0 gaps');
  // Three steps that nothing leads to.
  await pick(page, YES, 1).selectOption('The end');
  await expect(counts(page).nth(3)).toHaveText('1 gap');
});

const diagram = (page) => page.getByRole('region', { name: 'Diagram' });

// The diagram as it is drawn: { lanes, boxes, arrows }. An arrow is in words, such
// as "1. Paid? > End, No", from the boxes that its two ends touch.
const drawn = (page) =>
  diagram(page)
    .getByRole('img')
    .evaluate((svg) => {
      const areaOf = (element) => {
        const { x, y, width, height } = element.getBBox();
        return { x, y, right: x + width, bottom: y + height };
      };
      const texts = [...svg.querySelectorAll('text')].map((element) => {
        const { x, y, right, bottom } = areaOf(element);
        return { text: element.textContent, x, y, right, bottom };
      });
      const isIn = (one, area) =>
        one.x >= area.x &&
        one.right <= area.right &&
        one.y >= area.y &&
        one.bottom <= area.bottom;
      const areas = [...svg.querySelectorAll('rect, polygon')].map(
        (element) => ({
          ...areaOf(element),
          line: element.getAttribute('stroke'),
          shape: `${element.tagName}${element.points?.numberOfItems ?? ''}`,
        }),
      );
      const boxes = areas
        .filter(({ line }) => line !== 'none')
        .map((area) => ({
          ...area,
          text: texts
            .filter((one) => isIn(one, area))
            .map(({ text }) => text)
            .join(' '),
        }));
      const top = Math.min(...boxes.map(({ y }) => y));
      const lanes = areas
        .filter(({ shape, line }) => shape === 'rect' && line === 'none')
        .map((area) => ({
          name: texts
            .filter((one) => isIn(one, area) && one.bottom < top)
            .map(({ text }) => text)
            .join(' '),
          boxes: boxes.filter((box) => isIn(box, area)).map(({ text }) => text),
        }));
      const touches = ([x, y]) =>
        boxes.find(
          (box) =>
            x >= box.x - 1 &&
            x <= box.right + 1 &&
            y >= box.y - 1 &&
            y <= box.bottom + 1,
        )?.text;
      const arrows = [...svg.querySelectorAll('polyline')].map((line) => {
        const [from] = line.points;
        const [tip] = line.nextElementSibling.points;
        const answer = texts.find(
          ({ text, x, right, y, bottom }) =>
            (text === 'Yes' || text === 'No') &&
            Math.max(x - from.x, from.x - right) < 10 &&
            Math.max(y - from.y, from.y - bottom) < 10,
        );
        return `${touches([from.x, from.y])} > ${touches([tip.x, tip.y])}${answer ? `, ${answer.text}` : ''}`;
      });
      return {
        lanes,
        arrows,
        boxes: boxes.map(({ text, shape }) => [text, shape]),
        heights: boxes.map(({ y }) => y),
      };
    });
const arrows = async (page) => (await drawn(page)).arrows;

test('AC-42: steps are in their lanes, one under the other', async ({
  page,
}) => {
  await start(page, ORDER, PACK, ['Send it', 'Sales']);
  const { lanes, heights } = await drawn(page);
  expect(lanes).toEqual([
    {
      name: 'Sales',
      boxes: ['Start', '1. Take the order', '3. Send it', 'End'],
    },
    { name: 'Warehouse', boxes: ['2. Pack it'] },
  ]);
  // Start, the steps and the end, from the top.
  expect(heights).toEqual([...heights].sort((a, b) => a - b));
  expect(new Set(heights).size).toBe(5);
});

test('AC-10, AC-43, AC-44, AC-51: arrows go where I chose, and follow', async ({
  page,
}) => {
  await start(
    page,
    ORDER,
    ['Paid?', 'Sales', NEXT, '4'],
    [...PACK, 'The end'],
    ['Ask', 'Sales', '1'],
  );
  expect(await arrows(page)).toEqual([
    'Start > 1. Take the order',
    '1. Take the order > 2. Paid?',
    '2. Paid? > 3. Pack it, Yes',
    '2. Paid? > 4. Ask, No',
    '3. Pack it > End',
    '4. Ask > 1. Take the order',
  ]);
  const { boxes } = await drawn(page);
  const shapes = Object.fromEntries(boxes);
  expect(shapes['2. Paid?']).not.toBe(shapes['3. Pack it']);
  await pick(page, 'If no', 2).selectOption('The end');
  await expect.poll(() => arrows(page)).toContain('2. Paid? > End, No');
  // "The next step" is now another one.
  await pick(page, 'Place', 4).selectOption('3');
  await expect.poll(() => arrows(page)).toContain('2. Paid? > 3. Ask, Yes');
});

test('AC-45, AC-46: one end, and no arrow for an answer to nothing', async ({
  page,
}) => {
  await start(
    page,
    [...ORDER, 'The end', '2'],
    [...PACK, 'The end'],
    ['Call', 'Office', '1'],
  );
  const first = await drawn(page);
  expect(first.arrows).toEqual([
    'Start > 1. Take the order',
    '1. Take the order > End',
    '2. Pack it > End',
    '3. Call > 1. Take the order',
  ]);
  expect(first.lanes[1]).toEqual({
    name: 'Warehouse',
    boxes: ['2. Pack it', 'End'],
  });
  await pick(page, YES, 1).selectOption(NEXT);
  await pick(page, YES, 2).selectOption(NEXT);
  await expect
    .poll(async () => (await drawn(page)).boxes.map(([text]) => text))
    .not.toContain('End');
});

test('AC-47: the diagram appears with the first name', async ({ page }) => {
  await addButton(page).click();
  await cell(page, 'Who does it', 1).fill('Sales');
  await expect(diagram(page)).toHaveCount(0);
  await cell(page, 'Step', 1).fill('T');
  await expect(diagram(page)).toBeVisible();
  expect(await arrows(page)).toEqual(['Start > 1. T', '1. T > End']);
});

// How many points of the arrows are behind a box.
const countBehind = (page) =>
  diagram(page)
    .getByRole('img')
    .evaluate((svg) => {
      const boxes = [
        ...svg.querySelectorAll(':is(rect, polygon):not([stroke="none"])'),
      ].map((box) => box.getBBox());
      const isInside = (point) =>
        boxes.some(
          (box) =>
            point.x > box.x &&
            point.x < box.x + box.width &&
            point.y > box.y &&
            point.y < box.y + box.height,
        );
      let count = 0;
      for (const line of svg.querySelectorAll('polyline')) {
        const length = line.getTotalLength();
        for (let at = 1; at < length; at += 5) {
          if (isInside(line.getPointAtLength(at))) count += 1;
        }
      }
      return count;
    });

// Many more maps are tried in diagram.test.js. This one is measured in the font of
// the site.
test('AC-48: a full map is drawn without an arrow behind a box', async ({
  page,
}) => {
  const rows = Array.from({ length: 60 }, (_, i) => {
    const asks = i % 3 === 1;
    const place = (move) => `${((i + move) % 60) + 1}`;
    return [
      `Step in the middle of a long process ${i}${asks ? '?' : ''}`,
      `Team ${(i * 7) % 6}`,
      i % 5 === 0 ? place(11) : NEXT,
      asks ? place(47) : '',
    ];
  });
  await start(page, ...rows);
  expect(await arrows(page)).toHaveLength(81);
  expect(await countBehind(page)).toBe(0);
});

test('AC-49: a long word is all inside its box', async ({ page }) => {
  const word = 'W'.repeat(120);
  await start(page, [word, 'Sales'], [`${word.slice(1)}?`, 'Sales']);
  const { boxes } = await drawn(page);
  const inside = boxes.map(([text]) => text.replaceAll(' ', ''));
  expect(inside).toEqual(['Start', `1.${word}`, `2.${word.slice(1)}?`, 'End']);
});

test('AC-50: what is missing is named, and has no arrow', async ({ page }) => {
  await start(
    page,
    ORDER,
    ['(no name yet)', 'Sales'],
    ['Call', '', '(not chosen yet)'],
  );
  const { lanes, arrows: all } = await drawn(page);
  expect(lanes).toEqual([
    { name: 'Sales', boxes: ['Start', '1. Take the order', 'Step 2'] },
    { name: 'Nobody yet', boxes: ['3. Call'] },
  ]);
  expect(all).toEqual([
    'Start > 1. Take the order',
    '1. Take the order > Step 2',
    'Step 2 > 3. Call',
  ]);
});

test('AC-52: the lanes wait until I leave the field', async ({ page }) => {
  await start(page, ORDER, PACK);
  const laneNames = async () =>
    (await drawn(page)).lanes.map(({ name }) => name);
  await cell(page, 'Who does it', 2).fill('Off');
  await expect(counts(page).nth(1)).toHaveText('2 lanes');
  await cell(page, 'Who does it', 2).fill('Sales');
  // The counts follow each letter.
  await expect(counts(page).nth(1)).toHaveText('1 lane');
  expect(await laneNames()).toEqual(['Sales', 'Warehouse']);
  await cell(page, 'Step', 1).click();
  await expect.poll(laneNames).toEqual(['Sales']);
});

test('AC-52: the lanes wait when a button leads back to the field', async ({
  page,
}) => {
  await start(page, ORDER, ['Pack it', '']);
  await cell(page, 'Who does it', 2).focus();
  await callout(page).getByRole('button').click();
  await expect(cell(page, 'Who does it', 2)).toBeFocused();
  await page.waitForTimeout(50); // For what a press leaves to do.
  await page.keyboard.type('Sales');
  await expect(counts(page).nth(1)).toHaveText('1 lane');
  expect((await drawn(page)).lanes).toHaveLength(2);
});

test('AC-53: a screen reader hears what the diagram is', async ({ page }) => {
  await rename(page, 'New order');
  await start(page, ORDER, PACK);
  await expect(diagram(page).getByRole('img')).toHaveAccessibleName(
    'Diagram of New order. The table of steps above says the same in words.',
  );
});

const SAVED = 'aw:process-map:v1';
const savedText = (page) =>
  page.evaluate((key) => localStorage.getItem(key), SAVED);
const expectSaved = (page, text) =>
  expect.poll(() => savedText(page)).toContain(text);
const titles = (page) =>
  items(page).locator('span:first-child').allTextContents();

async function openMap(page, title) {
  await showList(page);
  await items(page).filter({ hasText: title }).click();
  await expect(titleField(page)).toHaveValue(title);
}

test('AC-54: a refresh keeps the work and the open map', async ({ page }) => {
  await rename(page, 'Mine');
  await start(page, ORDER, PACK);
  await reason(page).fill('A machine does it');
  const before = await steps(page);
  await newMap(page);
  await rename(page, 'Second');
  await openMap(page, 'Mine');
  await page.waitForTimeout(1000);
  await page.reload();
  await expect(titleField(page)).toHaveValue('Mine');
  await expect(reason(page)).toHaveValue('A machine does it');
  expect(await steps(page)).toEqual(before);
  await showList(page);
  await expect.poll(() => titles(page)).toEqual(['Second', 'Mine']);
  await expect(alert(page)).toHaveCount(0);
});

test('AC-55: leaving the page while typing loses nothing', async ({ page }) => {
  await paste(page, 'Half typed');
  await cell(page, 'Who does it', 1).fill('Sal');
  await page.reload();
  await expect(cell(page, 'Who does it', 1)).toHaveValue('Sal');
});

test('AC-56: a failed save says so and keeps the work', async ({ page }) => {
  // Its own first save, or the message comes while a button is being pressed.
  await expectSaved(page, 'Untitled map');
  await page.evaluate(() => {
    const { setItem } = Storage.prototype;
    window.repair = () => {
      Storage.prototype.setItem = setItem;
    };
    Storage.prototype.setItem = () => {
      throw new DOMException('Refused', 'SecurityError');
    };
  });
  await paste(page, 'Kept on screen');
  await expect(alert(page)).toContainText('Your work could not be saved.');
  await expect(cell(page, 'Step', 1)).toHaveValue('Kept on screen');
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

test('AC-57: a deleted map comes back in its place', async ({ page }) => {
  await rename(page, 'Bottom');
  await newMap(page);
  await rename(page, 'Middle');
  await paste(page, lines(ORDER, ASK, PACK));
  const before = await steps(page);
  await newMap(page);
  await rename(page, 'Top');
  await openMap(page, 'Middle');
  await press(page, 'Delete map');
  await expect(status(page)).toContainText('Deleted.');
  await expectItems(page);
  await expect.poll(() => titles(page)).toEqual(['Top', 'Bottom']);
  await undo(page).click();
  await expect(titleField(page)).toHaveValue('Middle');
  expect(await steps(page)).toEqual(before);
  await showList(page);
  await expect.poll(() => titles(page)).toEqual(['Top', 'Middle', 'Bottom']);
});

test('the only map is deleted and brought back by keyboard', async ({
  page,
}) => {
  await rename(page, 'Only one');
  await page.getByRole('button', { name: 'Delete map' }).focus();
  await page.keyboard.press('Enter');
  await expect(
    page.getByRole('button', { name: 'Start your first map' }),
  ).toBeVisible();
  await page.waitForTimeout(200); // Nobody presses the next key sooner.
  await page.keyboard.press('Tab');
  await expect(undo(page)).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(titleField(page)).toHaveValue('Only one');
});

test('a deleted step comes back in its place', async ({ page }) => {
  await paste(page, `First\n${lines(ORDER)}\nLast`);
  const before = await steps(page);
  await press(page, 'Delete step 2');
  expect(await names(page)).toEqual(['First', 'Last']);
  await undo(page).click();
  await expect(cell(page, 'Step', 2)).toBeFocused();
  expect(await steps(page)).toEqual(before);
});

const chosenFor = (page, label, row) =>
  pick(page, label, row).locator('option:checked');

test('AC-58, AC-61: an arrow to a deleted step is emptied, and comes back with it', async ({
  page,
}) => {
  await start(
    page,
    [...ORDER, '3'],
    ['Call', 'Sales', '4'],
    ['Paid?', 'Sales', '2', '4'],
    PACK,
  );
  await expect(callout(page)).toHaveCount(0);
  const before = await steps(page);
  await press(page, 'Delete step 3');
  await expect(chosenFor(page, YES, 1)).toHaveText('Choose');
  await expectStatus(page, 'Say what comes next');
  await undo(page).click();
  await expect(table(page).locator('[data-row]')).toHaveCount(4);
  expect(await steps(page)).toEqual(before);
});

test('AC-59: an answer to a deleted step is emptied too', async ({ page }) => {
  await start(
    page,
    ORDER,
    ['Paid?', 'Sales', '4', '3'],
    ['Ask', 'Sales', '2'],
    PACK,
  );
  await expect(callout(page)).toHaveCount(0);
  await press(page, 'Delete step 3');
  await expect(chosenFor(page, 'If no', 2)).toHaveText('Choose');
  await expectStatus(page, 'Finish the questions');
  await undo(page).click();
  await expect(chosenFor(page, 'If no', 2)).toHaveText('3. Ask');
});

test('AC-60: "The next step" goes on to the one after a deleted step', async ({
  page,
}) => {
  await start(page, ORDER, PACK, ['Send it', 'Sales']);
  await press(page, 'Delete step 2');
  await expect(chosenFor(page, YES, 1)).toHaveText(NEXT);
  await expect
    .poll(() => arrows(page))
    .toContain('1. Take the order > 2. Send it');
});

test('AC-62: Undo of a delete keeps what I chose since', async ({ page }) => {
  await start(page, [...ORDER, '3'], [...PACK, '3'], ['Send it', 'Sales']);
  await press(page, 'Delete step 3');
  await pick(page, YES, 1).selectOption('The end');
  await undo(page).click();
  await expect(chosenFor(page, YES, 2)).toHaveText('3. Send it');
  await expect(chosenFor(page, YES, 1)).toHaveText('The end');
});

test('AC-62: an arrow that I chose and emptied stays empty', async ({
  page,
}) => {
  await start(page, ORDER, ['Paid?', 'Sales', NEXT, '3'], PACK);
  await press(page, 'Delete step 3');
  await pick(page, 'If no', 2).selectOption('1. Take the order');
  await pick(page, 'If no', 2).selectOption('Choose');
  await undo(page).click();
  await expect(table(page).locator('[data-row]')).toHaveCount(3);
  await expect(chosenFor(page, 'If no', 2)).toHaveText('Choose');
});

test('AC-64: a copy is on top, and changes on its own', async ({ page }) => {
  await rename(page, 'New order');
  await start(page, ORDER);
  const before = await steps(page);
  await press(page, 'Duplicate map');
  await expect(titleField(page)).toHaveValue('Copy of New order');
  expect(await steps(page)).toEqual(before);
  await cell(page, 'Step', 1).fill('Changed');
  await pick(page, YES, 1).selectOption('The end');
  await showList(page);
  await expect
    .poll(() => titles(page))
    .toEqual(['Copy of New order', 'New order']);
  await items(page).last().click();
  await expect(titleField(page)).toHaveValue('New order');
  expect(await steps(page)).toEqual(before);
});

test('AC-65: in two tabs, either version can be kept', async ({ page }) => {
  await rename(page, 'First tab');
  await expectSaved(page, 'First tab');
  const other = await page.context().newPage();
  await other.goto(TOOL);
  if (isPhone(other)) await items(other).click();
  await rename(other, 'Second tab');
  await expectSaved(other, 'Second tab');
  await expect(alert(page)).toHaveText(
    'Your maps were changed in another tab.',
  );
  await paste(page, 'Not saved');
  await expect(undo(page)).toBeVisible();
  await page.waitForTimeout(600);
  expect(await savedText(page)).toContain('Second tab');
  await press(page, 'Load the newer maps');
  await expect(titleField(page)).toHaveValue('Second tab');
  await expect(undo(page)).toHaveCount(0);
  await rename(page, 'Third');
  await expectSaved(page, 'Third');
  await press(other, 'Keep what is here');
  await expectSaved(other, 'Second tab');
});

test('a deleted step can come back into newer work, unless it is there', async ({
  page,
}) => {
  await start(page, ORDER, PACK);
  await expectSaved(page, 'Pack it');
  const other = await page.context().newPage();
  await other.goto(TOOL);
  if (isPhone(other)) await items(other).click();
  await press(page, 'Delete step 2');
  await expect(alert(other)).toBeVisible();
  await press(other, 'Keep what is here');
  await press(page, 'Load the newer maps');
  expect(await names(page)).toEqual(['Take the order', 'Pack it']);
  await expect(undo(page)).toHaveCount(0);

  await press(page, 'Delete step 2');
  await expect(alert(other)).toBeVisible();
  await press(other, 'Load the newer maps');
  await rename(other, 'Newer');
  await expect(alert(page)).toBeVisible();
  await press(page, 'Load the newer maps');
  await undo(page).click();
  await expect(titleField(page)).toHaveValue('Newer');
  expect(await names(page)).toEqual(['Take the order', 'Pack it']);
});

test('AC-66: work that cannot be read is kept until "Start again"', async ({
  page,
}) => {
  await expectSaved(page, 'Untitled map');
  const bad = '{"maps":[{"id":"a"}],"selectedId":null}';
  await page.evaluate(
    ([key, text]) => localStorage.setItem(key, text),
    [SAVED, bad],
  );
  await page.reload();
  await expect(alert(page)).toHaveText(
    'Your saved maps could not be read. They have not been changed.',
  );
  await press(page, 'Start your first map');
  await rename(page, 'Something new');
  await page.waitForTimeout(600);
  expect(await savedText(page)).toBe(bad);
  const [file] = await Promise.all([
    page.waitForEvent('download'),
    press(page, 'Download the saved file'),
  ]);
  expect(await readFile(await file.path(), 'utf8')).toBe(bad);
  await press(page, 'Start again');
  await expectSaved(page, 'Something new');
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
    mimeType: 'application/octet-stream',
    buffer: Buffer.from(text),
  });
}

// What a PNG file says about itself, and how much dark ink is in parts of it.
// parts: [[left, top, right, bottom]], as shares of the width and the height.
async function readPicture(page, bytes, parts = []) {
  const chunks = [];
  for (let at = 8; at < bytes.length; at += 12 + bytes.readUInt32BE(at)) {
    chunks.push(bytes.toString('latin1', at + 4, at + 8));
  }
  // In a page of its own, because the site's own pages refuse images from data.
  const blank = await page.context().newPage();
  const ink = await blank.evaluate(
    async ([base64, areas]) => {
      const image = new Image();
      image.src = `data:image/png;base64,${base64}`;
      await image.decode();
      const canvas = document.createElement('canvas');
      canvas.width = image.width;
      canvas.height = image.height;
      const context = canvas.getContext('2d');
      context.drawImage(image, 0, 0);
      return areas.map(([left, top, right, bottom]) => {
        const { data } = context.getImageData(
          Math.floor(left * image.width),
          Math.floor(top * image.height),
          Math.ceil((right - left) * image.width),
          Math.ceil((bottom - top) * image.height),
        );
        let dark = 0;
        for (let at = 0; at < data.length; at += 4) {
          if (data[at] < 100) dark += 1;
        }
        return dark;
      });
    },
    [bytes.toString('base64'), parts],
  );
  await blank.close();
  return {
    chunks: [...new Set(chunks)],
    width: bytes.readUInt32BE(16),
    height: bytes.readUInt32BE(20),
    ink,
  };
}

async function downloadPicture(page) {
  const [file] = await Promise.all([
    page.waitForEvent('download'),
    press(page, 'Download picture'),
  ]);
  return {
    name: file.suggestedFilename(),
    bytes: await readFile(await file.path()),
  };
}

const drawnSize = (page) =>
  diagram(page)
    .getByRole('img')
    .evaluate((svg) => [svg.width.baseVal.value, svg.height.baseVal.value]);

test('AC-67, AC-70: the picture is the title and the whole diagram, and nothing else', async ({
  page,
  browserName,
}) => {
  await rename(page, 'Orders: in/out');
  const teams = ['Sales', 'Warehouse', 'Finance', 'Driver', 'Customer'];
  await start(page, ...teams.map((team, i) => [`Do ${i}`, team]));
  const [width, height] = await drawnSize(page);
  const { name, bytes } = await downloadPicture(page);
  // WebKit on Linux saves a space as an underscore.
  expect(browserName === 'webkit' ? name.replaceAll('_', ' ') : name).toBe(
    'Orders in out.png',
  );
  // The title, the name of the last lane, and the last step and the end.
  const lane = 1 - 0.9 / teams.length;
  const picture = await readPicture(page, bytes, [
    [0, 0, 1, 60 / height],
    [lane, 60 / height, 1, 110 / height],
    [lane, 0.8, 1, 1],
  ]);
  // Twice the size, with room for the title and the edges.
  expect(picture.width).toBe(2 * (width + 48));
  expect(picture.height).toBeGreaterThan(2 * (height + 60));
  for (const ink of picture.ink) expect(ink).toBeGreaterThan(200);
  // The image itself. Text would be in tEXt, iTXt, zTXt or eXIf.
  for (const chunk of picture.chunks) {
    // Firefox adds deBG, which holds a background color. WebKit can add sBIT,
    // the number of bits in a color.
    expect('IHDR sRGB gAMA pHYs deBG sBIT IDAT IEND'.split(' ')).toContain(
      chunk,
    );
  }
});

test('AC-68: the largest map is a whole picture', async ({ page }) => {
  const long = 'A step with a long name that needs a lot of room in its box ';
  await start(
    page,
    ...Array.from({ length: 60 }, (_, i) => [
      `${long.repeat(2).slice(0, 110)} ${i}`,
      `Team ${i % 10}`,
      i % 7 === 3 ? `${((i * 13 + 1) % 60) + 1}` : NEXT,
    ]),
  );
  const [width, height] = await drawnSize(page);
  const { bytes } = await downloadPicture(page);
  const picture = await readPicture(page, bytes, [[0.9, 0.95, 1, 1]]);
  expect(picture.width * picture.height).toBeLessThanOrEqual(16_000_000);
  expect(picture.width * picture.height).toBeGreaterThan(14_000_000);
  // Nothing is cut off or pulled out of shape.
  expect(picture.width / picture.height).toBeCloseTo(
    (width + 48) / (height + 94),
    2,
  );
  expect(picture.ink[0]).toBeGreaterThan(50);
});

test('AC-69: no picture without a name, and a failed one says so', async ({
  page,
}) => {
  const button = page.getByRole('button', { name: 'Download picture' });
  await addButton(page).click();
  await cell(page, 'Who does it', 1).fill('Sales');
  await expect(button).toHaveCount(0);
  await cell(page, 'Step', 1).fill('Take the order');
  await page.evaluate(() => {
    HTMLCanvasElement.prototype.toBlob = (call) => call(null);
  });
  await button.click();
  await expect(alert(page)).toHaveText(
    'The picture could not be made. Your map is unchanged.',
  );
  await press(page, 'Close');
  await expect(alert(page)).toHaveCount(0);
  await expect(cell(page, 'Step', 1)).toHaveValue('Take the order');
});

test('a picture is made without the fonts of the site too', async ({
  page,
}) => {
  await page.route(/\.woff2?$/, (route) => route.abort());
  await page.reload();
  await start(page, ORDER, PACK);
  const { bytes } = await downloadPicture(page);
  const { ink } = await readPicture(page, bytes, [[0, 0, 1, 0.12]]);
  expect(ink[0]).toBeGreaterThan(200);
});

test('AC-71: a map is copied as Markdown', async ({ page }) => {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await rename(page, 'New order');
  await start(
    page,
    ORDER,
    ['In stock?', 'Warehouse', '4', '3'],
    ['Buy more', 'Sales', '2'],
    [...PACK, 'The end'],
  );
  expect(await copied(page, 'Copy as Markdown')).toBe(`## New order

1. **Take the order.** Who: Sales.
2. **In stock?** Who: Warehouse. If yes: Step 4. If no: Step 3.
3. **Buy more.** Who: Sales. Next: Step 2.
4. **Pack it.** Who: Warehouse. Next: The end.
`);
});

test('AC-72: the CSV has a row for each step of every map', async ({
  page,
}) => {
  await start(page, ORDER);
  await newMap(page);
  await rename(page, 'Second');
  await start(page, ['Paid?', 'Sales', NEXT, 'The end'], [...PACK, '1']);
  await newMap(page);
  const { name, text } = await download(page, 'Download CSV');
  expect(name).toBe('process-map.csv');
  const [heads, ...rows] = text.split('\r\n');
  expect(heads).toBe(
    '\uFEFFmap,step number,step,who does it,next,if no,why nothing can go wrong,missing,map number',
  );
  expect(rows).toEqual([
    'Untitled map,,,,,,,No steps yet.,1',
    'Second,1,Paid?,Sales,The next step,The end,,None,2',
    'Second,2,Pack it,Warehouse,1,,,None,2',
    'Untitled map,1,Take the order,Sales,The next step,,,Add another step.,3',
    '',
  ]);
});

test('AC-73: awkward text stays in its own cell of the CSV', async ({
  page,
}) => {
  await start(page, ['a, "b"', 'LINES']);
  await showList(page);
  // Fields hold one line, so a line break comes in with a backup.
  const backup = await download(page, 'Download backup');
  await restoreFile(page, backup.text.replace('LINES', 'one\\ntwo'));
  await press(page, 'Replace my maps');
  await items(page).click();
  const { text } = await download(page, 'Download CSV');
  expect(text).toContain(',"a, ""b""","one\ntwo",');
});

test('AC-74: a restore asks first, and cancelling changes nothing', async ({
  page,
}) => {
  await rename(page, 'In the backup');
  await paste(page, lines(ORDER));
  const before = await steps(page);
  await showList(page);
  const backup = await download(page, 'Download backup');
  expect(backup.name).toMatch(/^process-maps-backup-\d{4}-\d\d-\d\d\.json$/);
  await items(page).click();
  await rename(page, 'Changed');
  await newMap(page);
  await rename(page, 'Newer');
  await showList(page);
  await restoreFile(page, backup.text);
  await expect(alert(page)).toHaveText(
    'Replace your 2 maps with the one in this backup?',
  );
  await press(page, 'Cancel');
  await expect(alert(page)).toHaveCount(0);
  await expect.poll(() => titles(page)).toEqual(['Newer', 'Changed']);

  await restoreFile(page, backup.text);
  await press(page, 'Replace my maps');
  await expect(status(page)).toContainText('Backup restored.');
  await expect.poll(() => titles(page)).toEqual(['In the backup']);
  await expectSaved(page, 'In the backup');
  await page.reload();
  if (isPhone(page)) await items(page).click();
  await expect(cell(page, 'Step', 1)).toBeVisible();
  expect(await steps(page)).toEqual(before);
});

test('a backup is restored at once from the first screen', async ({ page }) => {
  await rename(page, 'Moved');
  await showList(page);
  const { text } = await download(page, 'Download backup');
  await items(page).click();
  await press(page, 'Delete map');
  await restoreFile(page, text);
  await expect(items(page)).toContainText('Moved');
  await expect(page.getByRole('main')).toBeFocused();
  await expect(alert(page)).toHaveCount(0);
  await expect(undo(page)).toHaveCount(0);
});

test('AC-75: a file that is not a backup changes nothing', async ({ page }) => {
  await rename(page, 'Mine');
  await showList(page);
  const other = await readFile('src/tools/stakeholder-map/sample.json', 'utf8');
  for (const text of ['not a backup', '{"maps":[{"id":1}]}', other]) {
    await restoreFile(page, text);
    await expect(alert(page)).toHaveText(
      'That file could not be read as a backup. Nothing has changed.',
    );
    await expect.poll(() => titles(page)).toEqual(['Mine']);
    await press(page, 'Close');
    await expect(alert(page)).toHaveCount(0);
  }
});

const importPanel = (page) => page.getByRole('region', { name: 'Import maps' });
const canAdd = (page) => page.getByRole('list', { name: 'Can be added' });
const cannotAdd = (page) => page.getByRole('list', { name: 'Cannot be added' });

async function openImport(page) {
  if (isPhone(page) && (await titleField(page).isVisible())) {
    await showList(page);
  }
  await press(page, 'Import maps');
  await expect(importPanel(page)).toBeFocused();
}

async function chooseCsv(page, content) {
  const [chooser] = await Promise.all([
    page.waitForEvent('filechooser'),
    press(page, 'Choose a CSV file'),
  ]);
  await chooser.setFiles({
    name: 'maps.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from(content),
  });
}

async function pasteText(page, text) {
  await field(page, 'Or paste text').fill(text);
  await press(page, 'Preview the text');
}

const THREE = 'map,step\nOne,a\nTwo,b\nThree,c\n';

// The saved work, without what an import makes new. A step goes to a place instead
// of an id.
const placeIn = ({ steps: all }, value) => {
  const place = all.findIndex(({ id }) => id === value);
  return place === -1 ? value : place + 1;
};
const savedMaps = async (page) =>
  JSON.parse(await savedText(page)).maps.map((one) => ({
    ...one,
    id: 0,
    updatedAt: 0,
    steps: one.steps.map((step) => ({
      ...step,
      id: 0,
      next: placeIn(one, step.next),
      ifNo: placeIn(one, step.ifNo),
    })),
  }));

// Replaces everything with a backup of nothing.
async function empty(page) {
  await showList(page);
  await restoreFile(page, '{"maps":[],"selectedId":null}');
  await press(page, 'Replace my maps');
  await expect(items(page)).toHaveCount(0);
}

test('AC-76: an exported CSV comes back with nothing lost', async ({
  page,
}) => {
  await rename(page, 'Twin');
  await start(page, ['=1+1, "quoted"', 'LINES', '2'], ORDER, ORDER);
  await reason(page).fill("It's only them, really.");
  await press(page, 'Duplicate map');
  await rename(page, 'Twin');
  await showList(page);
  const backup = await download(page, 'Download backup');
  // Fields hold one line, so a line break comes in with a backup.
  await restoreFile(page, backup.text.replaceAll('LINES', 'one\\ntwo'));
  await press(page, 'Replace my maps');
  await expectSaved(page, 'one\\ntwo');
  const before = await savedMaps(page);
  expect(before).toHaveLength(2);
  await items(page).first().click();
  const { text } = await download(page, 'Download CSV');
  await empty(page);
  await openImport(page);
  await chooseCsv(page, text);
  await press(page, 'Add 2 maps');
  await expect(titleField(page)).toHaveValue('Twin');
  await expect.poll(() => savedMaps(page)).toEqual(before);
});

test('AC-77: what Excel would change comes back as typed', async ({ page }) => {
  await rename(page, 'Dates');
  await start(page, ['mar2', 'DEC-1'], ['1/2', '+3', '1']);
  const before = await steps(page);
  const { text } = await download(page, 'Download CSV');
  for (const typed of [",'mar2,", ",'DEC-1,", ",'1/2,", ",'+3,"]) {
    expect(text).toContain(typed);
  }
  await press(page, 'Delete map');
  await openImport(page);
  await chooseCsv(page, text);
  await press(page, 'Add 1 map');
  await expect(titleField(page)).toHaveValue('Dates');
  expect(await steps(page)).toEqual(before);
});

test('AC-78: an empty step, an empty map and nothing chosen all come back', async ({
  page,
}) => {
  await rename(page, 'Gap');
  await start(page, ORDER, ['(no name yet)'], [...PACK, '(not chosen yet)']);
  await newMap(page);
  await rename(page, 'Nothing yet');
  await expectSaved(page, 'Nothing yet');
  const before = await savedMaps(page);
  const { text } = await download(page, 'Download CSV');
  await empty(page);
  await openImport(page);
  await chooseCsv(page, text);
  await expect(canAdd(page).getByRole('listitem')).toHaveText([
    'Nothing yet0 steps. No steps yet',
    'Gap3 steps. Finish the steps',
  ]);
  await press(page, 'Add 2 maps');
  await expect.poll(() => savedMaps(page)).toEqual(before);
});

test('AC-79, AC-80, AC-81: copied Markdown brings back everything', async ({
  page,
}) => {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await rename(page, 'New order');
  await start(page, ['Ask Who: did it.', 'Sales', '2'], PACK);
  await reason(page).fill('Next: nothing else.');
  // A question hides the reason. Then it is no question, with an "If no".
  await cell(page, 'Step', 2).fill('Pack it?');
  await pick(page, 'If no', 2).selectOption('The end');
  await cell(page, 'Step', 2).fill('Pack it');
  await addButton(page).click();
  await cell(page, 'Step', 3).fill('Paid?');
  await expect(reason(page)).toHaveCount(0);
  const before = [await steps(page), await arrows(page)];
  await expectSaved(page, 'Paid?');
  const [saved] = await savedMaps(page);
  const copy = await copied(page, 'Copy as Markdown');
  // So that it can't be taken for the one that comes in.
  await rename(page, 'The first one');
  await openImport(page);
  await pasteText(page, copy);
  await expect(canAdd(page).getByRole('listitem')).toHaveText([
    /^New order3 steps\. /,
  ]);
  await press(page, 'Add 1 map');
  await expect(status(page)).toContainText('Added 1 map.');
  await expect(titleField(page)).toHaveValue('New order');
  expect([await steps(page), await arrows(page)]).toEqual(before);
  await expect.poll(async () => (await savedMaps(page))[1]).toEqual(saved);

  // The same through a CSV.
  const { text } = await download(page, 'Download CSV');
  await empty(page);
  await openImport(page);
  await chooseCsv(page, text);
  await press(page, 'Add 2 maps');
  await expect.poll(async () => (await savedMaps(page))[1]).toEqual(saved);
});

test('AC-82, AC-83: a file with less in it, or with its own step numbers', async ({
  page,
}) => {
  await openImport(page);
  await chooseCsv(page, 'map,step\nShort,A\nShort,B\n');
  await press(page, 'Add 1 map');
  expect(await arrows(page)).toEqual([
    'Start > 1. A',
    '1. A > 2. B',
    '2. B > End',
  ]);
  await openImport(page);
  await chooseCsv(
    page,
    'map,step number,step,next\nTens,10,A,30\nTens,20,B,\nTens,30,C,\n',
  );
  await press(page, 'Add 1 map');
  await expect.poll(() => arrows(page)).toContain('1. A > 3. C');
});

test('AC-87, AC-96: an import adds to the end, and Undo takes it all back', async ({
  page,
}) => {
  await rename(page, 'Mine');
  await paste(page, lines(ORDER));
  await newMap(page);
  await rename(page, 'Mine too');
  await expectSaved(page, 'Mine too');
  const before = await savedMaps(page);
  await openImport(page);
  await chooseCsv(page, THREE);
  await press(page, 'Add 3 maps');
  await expect(status(page)).toContainText('Added 3 maps.');
  await expect(titleField(page)).toHaveValue('One');
  await showList(page);
  await expect
    .poll(() => titles(page))
    .toEqual(['Mine too', 'Mine', 'One', 'Two', 'Three']);
  await expectSaved(page, 'Three');
  expect((await savedMaps(page)).slice(0, 2)).toEqual(before);
  await undo(page).click();
  await expect.poll(() => titles(page)).toEqual(['Mine too', 'Mine']);
  await expect.poll(() => savedMaps(page)).toEqual(before);
});

test('AC-88: cancelling adds nothing', async ({ page }) => {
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

test('AC-89: a file that cannot be used says why and adds nothing', async ({
  page,
}) => {
  await rename(page, 'Mine');
  await openImport(page);
  await chooseCsv(page, 'map,next\nOne,2\n');
  await expect(alert(page)).toHaveText(
    'The file has no "step" column. Nothing was added.',
  );
  await chooseCsv(page, 'x'.repeat(1024 * 1024 + 1));
  await expect(alert(page)).toContainText('over the limit of 1 MB');
  await pasteText(page, 'just some words');
  await expect(alert(page)).toContainText('No maps were found.');
  await press(page, 'Cancel');
  await expect.poll(() => titles(page)).toEqual(['Mine']);
});

test('AC-84, AC-85, AC-90, AC-91, AC-92: one with a problem is named, and the good one is offered', async ({
  page,
}) => {
  await openImport(page);
  const long = 'x'.repeat(81);
  await chooseCsv(
    page,
    [
      'map,step number,step,next,why nothing can go wrong,map number,owner',
      'Title,1,a,,,1',
      'Other,2,b,,,1',
      'Reason,1,a,,one,2',
      'Reason,2,b,,two,2',
      `${long},1,a,,,3`,
      'Words,1,a,Later,,4',
      'Nowhere,1,a,7,,5',
      'Two,1,a,2,,6',
      'Two,2,b,,,6',
      'Two,2,c,,,6',
      'Itself,1,a,1,,7',
      'Comma,1,a,,,8,me,more',
      'Good,1,a,,,9',
      ...Array(61).fill('Long,,a,,,10'),
    ].join('\n'),
  );
  await expect(cannotAdd(page).getByRole('listitem')).toHaveText([
    'TitleRows 2 and 3 have the same map number, but "map" is different.',
    'ReasonRows 4 and 5 have the same map number, but "why nothing can go wrong" is different.',
    `${long}The title is 81 characters. The limit is 80.`,
    'WordsRow 7: "Later" is not somewhere to go. It can be "The next step", "The end" or the number of a step, such as 4.',
    'NowhereRow 8: There is no step 7 to go to.',
    'TwoRow 9: It goes to step 2, but 2 have that number.',
    'ItselfRow 12: It goes to itself.',
    'CommaRow 13 has text after its last column. Put quotes around a text with a comma in it.',
    'LongIt has 61 steps. The limit is 60.',
  ]);
  await expect(importPanel(page)).toContainText(
    'This column was not used: owner.',
  );
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
  await press(page, 'Add 1 map');
  await expect(titleField(page)).toHaveValue('Good');
});

test('AC-86: steps with a number missing are refused', async ({ page }) => {
  await openImport(page);
  await pasteText(page, '## Orders\n1. **A.**\n2. **B.**\n4. **C.**');
  await expect(cannotAdd(page).getByRole('listitem')).toHaveText([
    'OrdersThe steps have to be numbered 1, 2, 3 and so on. Step 4 is where step 3 should be.',
  ]);
  await expect(canAdd(page)).toHaveCount(0);
});

test('AC-93: a file saved by Excel, in another order, is read correctly', async ({
  page,
}) => {
  await openImport(page);
  const text =
    'If no;STEP;Step number;next;map;who does it\r\nthe end;x, y?;1;STEP 2;Caf\u00e9;Jos\u00e9\r\n;B;2;;Caf\u00e9;\r\n';
  await chooseCsv(page, Buffer.from(text, 'latin1'));
  await press(page, 'Add 1 map');
  await expect(titleField(page)).toHaveValue('Caf\u00e9');
  expect(await steps(page)).toEqual([
    ['x, y?', 'Jos\u00e9', '2. B', 'The end'],
    ['B', '', NEXT, NOT],
  ]);
});

test('AC-94: text under a column with no heading is not lost silently', async ({
  page,
}) => {
  await openImport(page);
  await chooseCsv(page, 'map,,step\nOne,lost,a\n');
  await expect(importPanel(page)).toContainText(
    'There is text under a column with no heading. It will not be imported.',
  );
});

test('AC-95: a note after the steps is named, and in no field', async ({
  page,
}) => {
  await openImport(page);
  await pasteText(
    page,
    '## One\n1. **A.** Who: Sales.\n\nThese are guesses.\n\n## Two\n1. **B.** Who: Sales.',
  );
  await expect(cannotAdd(page).getByRole('listitem')).toHaveText([
    'OneThis is not part of a map: "These are guesses."',
  ]);
  await press(page, 'Add 1 map');
  await expect(titleField(page)).toHaveValue('Two');
  await expectSaved(page, 'Two');
  expect(await savedText(page)).not.toContain('guesses');
});

test('AC-97: Undo of an import goes away once an imported map is changed', async ({
  page,
}) => {
  await rename(page, 'Mine');
  const importThree = async () => {
    await openImport(page);
    await chooseCsv(page, THREE);
    await press(page, 'Add 3 maps');
    await expect(undo(page)).toBeVisible();
  };
  for (const change of [
    () => titleField(page).fill('typed'),
    () => cell(page, 'Who does it', 1).fill('typed'),
    () => pick(page, YES, 1).selectOption('The end'),
    async () => {
      await press(page, 'Add several at once');
      await field(page, 'Paste steps, one per line').fill('typed');
    },
  ]) {
    await importThree();
    await change();
    await expect(undo(page)).toHaveCount(0);
  }
  // Changing a map that was there before leaves it.
  await importThree();
  await openMap(page, 'Mine');
  await titleField(page).fill('still here');
  await undo(page).click();
  await expect(items(page)).toHaveCount(13);
  await expectSaved(page, 'still here');
});

test('maps can be imported on the first screen, by keyboard alone', async ({
  page,
}) => {
  await press(page, 'Delete map');
  await expect(undo(page)).toBeVisible();
  await page.waitForTimeout(200); // Nobody presses the next key sooner.
  await page.getByRole('button', { name: 'Import maps' }).focus();
  await page.keyboard.press('Enter');
  await expect(importPanel(page)).toBeFocused();
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  await page.keyboard.type('## Typed\n1. **A.** Who: Sales.');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  await expect(importPanel(page)).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: 'Add 1 map' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(titleField(page)).toHaveValue('Typed');
  await undo(page).click();
  await expect(
    page.getByRole('button', { name: 'Start your first map' }),
  ).toBeVisible();
});

test('loading the newer work ends the Undo of an import', async ({ page }) => {
  await openImport(page);
  await chooseCsv(page, THREE);
  await press(page, 'Add 3 maps');
  await expectSaved(page, 'Three');
  const other = await page.context().newPage();
  await other.goto(TOOL);
  if (isPhone(other)) await items(other).first().click();
  await titleField(other).fill('Newer');
  await expectSaved(other, 'Newer');
  await expect(undo(page)).toBeVisible();
  await press(page, 'Load the newer maps');
  await expect(titleField(page)).toHaveValue('Newer');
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

test('AC-98, AC-99, AC-105: the copy and the skill hold the same text, and none of mine', async ({
  page,
}) => {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await rename(page, 'My secret title');
  await paste(page, 'secret step');
  await openAgent(page);
  const words = await copied(page, 'Copy instructions');
  const { name, text } = await download(page, 'Download skill');
  expect(name).toBe('map-processes.zip');
  const file = (
    await readFile('src/tools/process-map/SKILL.md', 'utf8')
  ).replaceAll('\r\n', '\n');
  expect(text).toContain(file);
  const [, settings, rest] = file.match(/^(---\n.*?\n---\n\n)(.*)$/s);
  expect(settings).toContain('name: map-processes');
  expect(words).toBe(rest);
  await expect(agentText(page)).toHaveValue(rest);
  expect(words + text).not.toContain('secret');
});

test('AC-100, AC-101: the instructions pasted into Import give one map, and hold its rules', async ({
  page,
}) => {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await press(page, 'Delete map');
  await openAgent(page);
  const words = await copied(page, 'Copy instructions');
  for (const rule of [
    'Never invent a step, who does it, or what happens when the answer is no.',
    'Use roles or teams instead of names',
    'Map what happens now, as I described it, not how it should be.',
    'Where can this go another way, and what happens then?',
    'Ask me to take out names and private details first',
  ]) {
    expect(words).toContain(rule);
  }
  await press(page, 'Import maps');
  await pasteText(page, words);
  await expect(canAdd(page).getByRole('listitem')).toHaveText([
    'Repairing a bike7 steps. Ready',
  ]);
  await expect(cannotAdd(page)).toHaveCount(0);
  await press(page, 'Add 1 map');
  expect(await arrows(page)).toContain(
    '6. Does the bike pass the test ride? > 5. Repair the bike, No',
  );
});

test('AC-102: a blocked copy says so and selects the text', async ({
  page,
}) => {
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

test('AC-103, AC-104: the zip holds one folder with a skill agents accept', async ({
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
  expect(bytes.toString('utf8', entry + 46, end)).toBe(
    'map-processes/SKILL.md',
  );
  expect(bytes.toString('utf8')).toMatch(
    /\nname: [a-z0-9-]{1,64}\r?\ndescription: .{1,200}\r?\n---/,
  );
});

const extraWidth = (page) =>
  page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);

test('AC-106: Tab reaches everything in the editor, in order, with a full ring', async ({
  page,
}) => {
  await rename(page, 'Mine');
  await start(page, ORDER, PACK);
  await cell(page, 'Step', 2).fill('Pack'); // So that there is no Undo.
  await press(page, 'Add several at once');
  const next = 'Go to the reason';
  const stops = await unfoldRows(page, [
    'Why nothing can go wrong',
    // Neither is a question, so there is no "If no".
    ...[1, 2].flatMap((row) => [
      ...['Step', 'Who does it', YES, 'Place'].map(
        (part) => `${part}, step ${row}`,
      ),
      `Delete step ${row}`,
    ]),
    'Add a step',
    'Add several at once',
    'Paste steps, one per line',
    'Add these steps',
    'Cancel',
    'Diagram',
    'Download picture',
    'Diagram, scrolls',
  ]);
  await expect(page.getByLabel(/^If no, step/)).toHaveCount(0);
  await goToTop(page);
  await expectTabOrder(page, [
    ...itemStops(page, 'map', 'maps', ['MineAsk what can go wrong']),
    'Map title',
    'Export',
    'More for this map',
    ...stops,
    AGENT_ROW,
    next,
    'Read the guide',
  ]);
  await expectPageEnd(page);
  await expectMenu(page, 'Export', ['Copy as Markdown', 'Download CSV']);
  await expectMenu(page, 'More for this map', ['Duplicate map', 'Delete map']);
  await showList(page);
  await expectMenu(page, 'More for your maps', [
    'Import maps',
    'Download backup',
    'Restore backup',
  ]);
});

test('AC-106: a ready map is made, moved, scrolled and copied by keyboard alone', async ({
  page,
}) => {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  const { keyboard } = page;
  const go = async (name) => {
    await page.getByRole('button', { name, exact: true }).last().focus();
    await keyboard.press('Enter');
  };
  await go('Add several at once');
  await keyboard.type('Send it\tWarehouse\nPaid?');
  await keyboard.press('Tab');
  await keyboard.press('Enter');
  await cell(page, 'Step', 2).focus();
  await keyboard.press('Tab');
  await keyboard.type('Sales');
  for (const text of ['The n', 'The e']) {
    await keyboard.press('Tab');
    await typeChoice(page, text);
  }
  await pick(page, 'Place', 2).focus();
  await keyboard.type('1');
  await keyboard.press('Enter');
  await expect(cell(page, 'Step', 1)).toHaveValue('Paid?');
  await expect(pick(page, 'Place', 1)).toBeFocused();
  await expect(callout(page)).toHaveCount(0);
  expect(await arrows(page)).toEqual([
    'Start > 1. Paid?',
    '1. Paid? > 2. Send it, Yes',
    '1. Paid? > End, No',
    '2. Send it > End',
  ]);
  if (isPhone(page)) {
    const box = page.getByRole('group', { name: 'Diagram, scrolls' });
    await box.focus();
    await keyboard.press('ArrowRight');
    await expect
      .poll(() => box.evaluate((element) => element.scrollLeft))
      .toBeGreaterThan(0);
  }
  await go('Copy as Markdown');
  await expect(status(page)).toContainText('Copied.');
  await go('Delete map');
  await expect(
    page.getByRole('button', { name: 'Start your first map' }),
  ).toBeVisible();
  await page.waitForTimeout(200); // Nobody presses the next key sooner.
  await keyboard.press('Control+z');
  await expect(cell(page, 'Step', 1)).toHaveValue('Paid?');
});

test('the first screen says what the tool does, and Tab reaches all of it', async ({
  page,
}) => {
  await press(page, 'Delete map');
  await expectSaved(page, '"maps":[]');
  await page.evaluate((key) => localStorage.setItem(key, '{'), SAVED);
  await page.reload();
  await expect(alert(page)).toBeVisible();
  await expect(
    page.getByRole('heading', {
      name: 'Show how the work really gets done',
    }),
  ).toBeVisible();
  await expect(
    page.getByText(/^List the steps and who does them/),
  ).toBeVisible();
  expect(await extraWidth(page)).toBeLessThanOrEqual(0);
  await expect(list(page)).toHaveCount(0);
  await goToTop(page);
  await expectTabOrder(page, [
    ...headerStops(page),
    'Download the saved file',
    'Start again',
    'Start your first map',
    'See it with sample maps',
    'Import maps',
    'Restore backup',
    AGENT_ROW,
  ]);
  await expectPageEnd(page);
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

test('AC-107: the page and the steps do not scroll sideways, and the diagram has its own scroll', async ({
  page,
}) => {
  const word = 'x'.repeat(119);
  await rename(page, 'x'.repeat(80));
  await start(
    page,
    [word, 'y'.repeat(60), '2'],
    [`${word}y`, 'z'.repeat(60)],
    ['Send it', 'Sales'],
    // Enough lanes for a wide screen too.
    ['Call', 'Office'],
    ['Pay', 'Bank'],
    ['File it', 'Archive'],
  );
  await reason(page).fill(word + word);
  await openAgent(page);
  expect(await extraWidth(page)).toBeLessThanOrEqual(0);
  const scrolls = (element) =>
    element.evaluate((box) => {
      box.scrollLeft = 1000;
      return {
        hides: box.scrollWidth > box.clientWidth,
        scrolled: box.scrollLeft > 0,
        inside: box.getBoundingClientRect().right <= window.innerWidth,
      };
    });
  const all = { hides: true, scrolled: true, inside: true };
  expect(
    await scrolls(page.getByRole('group', { name: 'Diagram, scrolls' })),
  ).toEqual(all);
  // What has no room in a row waits until it is unfolded.
  expect(await scrolls(table(page).locator('..'))).toEqual({
    hides: false,
    scrolled: false,
    inside: true,
  });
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

test('a refresh keeps the map open, and a new visit starts at the list', async ({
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

const heading = (page, name) => page.getByRole('heading', { name });

test('the guide opens from the counts at its top, and the work is kept', async ({
  page,
}) => {
  await rename(page, 'Kept');
  await page.getByRole('link', { name: 'Read the guide' }).focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(`${TOOL}/guide`);
  const title = heading(
    page,
    'Half the process is what happens when it goes wrong',
  );
  await expect(title).toBeFocused();
  await expect(title).toBeInViewport();
  expect(await extraWidth(page)).toBeLessThanOrEqual(0);
  const back = page.getByRole('link', {
    name: 'Back to the process map',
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
  expect(file.suggestedFilename()).toBe('process-map-template.xlsx');
  expect(await readFile(await file.path())).toEqual(
    await readFile('src/tools/process-map/template.xlsx'),
  );
});

const NOTE = 'These are sample maps. Change anything you like.';
const SAMPLE_KEY = 'aw:process-map-sample:v1';
const savedSamples = (page) =>
  page.evaluate((key) => localStorage.getItem(key), SAMPLE_KEY);

test('AC-108: the first screen opens the tool with 12 sample maps', async ({
  page,
}) => {
  await press(page, 'Delete map');
  await expect(undo(page)).toBeVisible();
  await page.waitForTimeout(200); // Nobody presses the next key sooner.
  await page.getByRole('link', { name: 'See it with sample maps' }).focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(`${TOOL}/sample`);
  await expect(page.getByText(NOTE)).toBeVisible();
  await expect(items(page)).toHaveCount(12);
  const words = await items(page).allTextContents();
  const ready = words.filter((text) => text.endsWith('Ready')).length;
  expect(ready).toBeGreaterThan(0);
  expect(ready).toBeLessThan(12);
  for (let index = 0; index < 12; index += 1) {
    if (index > 0 && isPhone(page)) await showList(page);
    await items(page).nth(index).click();
    expect(await extraWidth(page)).toBeLessThanOrEqual(0);
    // The last one has no steps to draw.
    if (index < 11) expect(await countBehind(page)).toBe(0);
  }
});

test('AC-109, AC-110: samples leave my own maps alone, and I can go back to them', async ({
  page,
}) => {
  await rename(page, 'My own');
  await paste(page, 'mine');
  await expectSaved(page, '"mine"');
  const mine = await savedText(page);
  await page.goto(`${TOOL}/sample`);
  await items(page).first().click();
  await rename(page, 'Changed sample');
  await expect.poll(() => savedSamples(page)).toContain('Changed sample');
  await press(page, 'Delete map');
  await expect(items(page)).toHaveCount(11);
  expect(await savedText(page)).toBe(mine);

  await page.getByRole('link', { name: 'Go to your own maps' }).focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(TOOL);
  await expect(page.getByText(NOTE)).toHaveCount(0);
  await expectItems(page);
  await expect.poll(() => titles(page)).toEqual(['My own']);
  await items(page).click();
  await expect(cell(page, 'Step', 1)).toHaveValue('mine');
  expect(await savedText(page)).toBe(mine);
});

test('the samples can all be brought back', async ({ page }) => {
  const sample = JSON.parse(
    await readFile('src/tools/process-map/sample.json', 'utf8'),
  );
  const one = { maps: sample.maps.slice(0, 1), selectedId: null };
  await page.evaluate(
    ([key, text]) => localStorage.setItem(key, text),
    [SAMPLE_KEY, JSON.stringify(one)],
  );
  await page.goto(`${TOOL}/sample`);
  await items(page).click();
  await press(page, 'Delete map');
  await press(page, 'Bring back the sample maps');
  await expect(items(page)).toHaveCount(12);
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
  await downloadPicture(page);
  const csv = await download(page, 'Download CSV');
  await openImport(page);
  await chooseCsv(page, csv.text);
  await press(page, 'Add 12 maps');
  await expect(titleField(page)).toBeVisible();
  await showList(page);
  const { text } = await download(page, 'Download backup');
  await restoreFile(page, text);
  await press(page, 'Replace my maps');
  await expect(status(page)).toContainText('Backup restored.');
  await page.waitForLoadState('networkidle');
  expect([...hosts]).toEqual([new URL(baseURL).host]);
});
