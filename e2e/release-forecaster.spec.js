import { sheet } from '../src/tools/release-forecaster/logic.js';
import {
  alert,
  callout,
  choice,
  copied,
  field,
  press,
  toolFor,
  undo,
} from './sheet.js';
import { expect, test } from './test.js';

// Every criterion in specs/release-forecaster.md has a test here. What works the
// same in every tool of this kind is checked by sheet.js.

const WEEKS = [6, 9, 4, 7, 8, 5, 7, 10, 6, 8];
const GOOD = `## Online store, first release

- **Left:** 40
- **Length:** 1 week
- **Start:** 2027-05-03
- **Asked for:** 2027-06-30
- **50 percent:** June 13, 2027
- **85 percent:** June 20, 2027

| When | Finished |
| --- | --- |
${WEEKS.map((done, index) => `| Week ${index + 1} | ${done} |`).join('\n')}
`;

const tool = toolFor(sheet, {
  id: 'release-forecaster',
  titleLabel: 'Name of the forecast',
  status: 'Say how much is left',
  statuses: [
    'Say how much is left',
    'Say when it starts',
    'Fix a period',
    'Add more history',
    'Nothing was finished',
    'Fix the date',
    'Cut the work',
    'Ready',
  ],
  table: 'periods',
  label: 'When',
  other: { part: 'done', value: '7' },
  good: { title: 'Online store, first release', text: GOOD },
  csv: {
    name: 'forecasts.csv',
    header:
      'forecast,left,length,start,asked for,row,when,finished,50 percent,85 percent,missing,forecast number',
    items: [
      {
        title: 'Shop',
        left: '40',
        start: '2027-05-03',
        rows: [{ when: 'May, first', done: '7.5' }, { when: '007' }],
      },
    ],
    lines: [
      'Nothing in it,,1 week,,,,,,,,Say how much is left,1',
      'Shop,40,1 week,\'2027-05-03,,1,"May, first",7.5,,,Fix a period,2',
      "Shop,40,1 week,'2027-05-03,,2,'007,,,,Fix a period,2",
    ],
  },
  skill: 'forecast-release',
  mustSay: [
    'Never give one date alone.',
    'Never make up history.',
    'Say so when there is too little of it.',
  ],
  example: { title: 'Help center', detail: '8 periods.' },
  stops: [
    'How much is left',
    'How long is a period?',
    'The next one starts on',
    'Asked for',
    ...WEEKS.flatMap((_, index) => [
      `When, period ${index + 1}`,
      `Finished, period ${index + 1}`,
      `Delete period ${index + 1}`,
    ]),
    'Add a period',
    'Add several at once',
    'Forecast',
    'Copy table',
    'Forecast, scrolls',
  ],
  heading: 'Give a range, not a date',
  text: 'Type what the team finished each week and how much is left. The tool plays out the future 10,000 times, and shows how sure each date is.',
  samples: 13,
});
const { check } = tool;

test('AC-1: the first forecast is made, open, and ready for its title', ({
  page,
}) => check.first(page));

test('AC-2: a new forecast goes to the top', ({ page }) =>
  check.newOnTop(page));

test('AC-3: a deleted forecast comes back in its place', ({ page }) =>
  check.deleteItem(page));

test('AC-4: a copy is on top, and changes on its own', ({ page }) =>
  check.duplicate(page));

test('AC-5: a title stops at 80 characters, and is never empty', ({ page }) =>
  check.title(page));

test('AC-6: a new period is at the end, ready to type in', ({ page }) =>
  check.addRow(page));

test('AC-7: a deleted period comes back in its place', ({ page }) =>
  check.deleteRow(page));

test('AC-8: rows from a spreadsheet are added at once, and Undo takes them away', ({
  page,
}) => check.addSeveral(page));

test('AC-9: a pasted row that does not fit is named, and nothing is added', ({
  page,
}) => check.badSeveral(page));

test('AC-10: a forecast with 100 periods is full, and says so', ({ page }) =>
  check.full(page));

// The forecast called "Mine", with these numbers under "Finished".
const startForecast = (page, history, parts = {}) =>
  tool.start(page, [
    {
      title: 'Mine',
      left: '40',
      start: '2027-05-03',
      ...parts,
      rows: history.map((done) => ({ done: `${done}` })),
    },
  ]);
const TENS = [10, 10, 10, 10, 10];

const type = async (page, name, text) => {
  await field(page, name).fill(text);
  await field(page, name).press('Tab');
};
const finished = (page, number) => field(page, `Finished, period ${number}`);
const expectCallout = (page, message) =>
  expect(callout(page).getByText(message, { exact: true })).toBeVisible();
const pressCallout = (page, name) =>
  callout(page).getByRole('button', { name, exact: true }).click();
async function expectStatus(page, status) {
  await tool.showList(page);
  await expect(tool.entries(page)).toHaveText([`Mine${status}`]);
  await tool.open(page, 'Mine');
}

const forecastTable = (page) =>
  page.getByRole('table', { name: 'Forecast', exact: true });
const inForecast = (page, words) =>
  page
    .getByRole('region', { name: 'Forecast', exact: true })
    .getByText(words, { exact: true });
// What the table says now: [[cell, ...], ...], with the names of the columns first.
const readTable = (page) =>
  forecastTable(page)
    .locator('tr')
    .evaluateAll((rows) =>
      rows.map((row) =>
        [...row.querySelectorAll('th, td')].map((cell) =>
          cell.textContent.trim(),
        ),
      ),
    );
const expectDates = (page, dates, periods) =>
  expect
    .poll(async () =>
      (await readTable(page)).slice(1).map((row) => row.slice(1)),
    )
    .toEqual(dates.map((date, index) => [date, `${periods[index]}`]));
// What the visitor sees, without the closed instructions for agents.
const shown = (page, words) => page.getByText(words).filter({ visible: true });
// Four times the same.
const four = (one) => [one, one, one, one];
const ANY_DATE = /\b(May|June|July|August) \d{1,2}, 20\d\d\b/;
async function expectNoForecast(page) {
  await expect(field(page, 'How much is left')).toBeVisible();
  await expect(forecastTable(page)).toHaveCount(0);
  await expect(shown(page, ANY_DATE)).toHaveCount(0);
}

const LITTLE =
  'That is not much history. With 10 or more periods, the dates are safer to use.';
const ALL_SAME =
  'All four dates are the same, because there is little left or your periods are almost the same. Real life varies more.';

test('AC-11: what is left has to be a number that is not 0', async ({
  page,
}) => {
  await startForecast(page, WEEKS, { left: '' });
  for (const [typed, message] of [
    ['', 'How much is left to do? Count it the same way as what was finished.'],
    ['about 40', '"about 40" is not a number. Write it like 40 or 7.5.'],
    ['0', '0 is left. There is nothing to forecast.'],
  ]) {
    await type(page, 'How much is left', typed);
    await expectCallout(page, message);
    await expectStatus(page, 'Say how much is left');
    await expectNoForecast(page);
  }
  await pressCallout(page, 'Go to what is left');
  await expect(field(page, 'How much is left')).toBeFocused();
  await type(page, 'How much is left', '40');
  await expect(callout(page)).toHaveCount(0);
  await expectStatus(page, 'Ready');
});

test('AC-12: without a real start there is no forecast', async ({ page }) => {
  await startForecast(page, WEEKS, { start: '' });
  for (const [typed, message] of [
    ['', 'When does the next period start?'],
    ['May', '"May" is not a date. Write it like 2027-05-03.'],
    ['2027-02-30', '"2027-02-30" is not a date. Write it like 2027-05-03.'],
  ]) {
    await type(page, 'The next one starts on', typed);
    await expectCallout(page, message);
    await expectStatus(page, 'Say when it starts');
    await expectNoForecast(page);
  }
  await pressCallout(page, 'Go to the start');
  await expect(field(page, 'The next one starts on')).toBeFocused();
  await type(page, 'The next one starts on', '2027-05-03');
  await expect(callout(page)).toHaveCount(0);
  await expect(forecastTable(page)).toBeVisible();
});

test('AC-13: a mistake shows under its field once I leave it', async ({
  page,
}) => {
  await startForecast(page, WEEKS);
  for (const [name, typed, problem, good] of [
    [
      'How much is left',
      'about 40',
      '"about 40" is not a number. Write it like 40 or 7.5.',
      '40',
    ],
    [
      'The next one starts on',
      'May',
      '"May" is not a date. Write it like 2027-05-03.',
      '2027-05-03',
    ],
    [
      'Asked for',
      'June',
      '"June" is not a date. Write it like 2027-06-30.',
      '2027-06-30',
    ],
    [
      'Asked for',
      '2027-04-01',
      '2027-04-01 is before the next period starts.',
      '',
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
});

test('AC-14: a period without a number is named, and the callout goes to it', async ({
  page,
}) => {
  await startForecast(page, [6, '', 4, 7, 8]);
  await expectCallout(
    page,
    'How much was finished in period 2? Write 0 if it was nothing.',
  );
  await expectStatus(page, 'Fix a period');
  await expectNoForecast(page);
  await pressCallout(page, 'Go to period 2');
  await expect(finished(page, 2)).toBeFocused();

  await type(page, 'Finished, period 2', 'ten');
  await expectCallout(page, 'Period 2 has "ten". Write it like 10 or 7.5.');
  await expectStatus(page, 'Fix a period');
  await expectNoForecast(page);
  await pressCallout(page, 'Go to period 2');
  await expect(finished(page, 2)).toBeFocused();

  // Nothing finished is a number too.
  await type(page, 'Finished, period 2', '0');
  await expect(callout(page)).toHaveCount(0);
  await expectStatus(page, 'Ready');
});

test('AC-15: 4 periods are too few, and 5 make a forecast', async ({
  page,
}) => {
  await startForecast(page, [6, 9, 4, 7]);
  await expectCallout(
    page,
    '4 periods are not enough. Add 1 more to get a forecast.',
  );
  await expectStatus(page, 'Add more history');
  await expectNoForecast(page);
  await pressCallout(page, 'Add a period');
  await type(page, 'Finished, period 5', '8');
  await expect(callout(page)).toHaveCount(0);
  await expectStatus(page, 'Ready');
  await expect(forecastTable(page).locator('tbody tr')).toHaveCount(4);
  await expect(inForecast(page, LITTLE)).toBeVisible();
});

test('AC-16: with nothing finished there is no date', async ({ page }) => {
  await startForecast(page, [0, 0, 0, 0, 0]);
  await expectCallout(
    page,
    'Nothing was finished in any period, so no date can be worked out.',
  );
  await expectStatus(page, 'Nothing was finished');
  await expectNoForecast(page);
  await pressCallout(page, 'Go to period 1');
  await expect(finished(page, 1)).toBeFocused();
});

test('AC-17: a pasted list of numbers goes under "Finished"', async ({
  page,
}) => {
  await startForecast(page, [6]);
  await press(page, 'Add several at once');
  await page.locator('[data-paste]').fill('9\n0\n7.5\n8\n');
  await press(page, 'Add these periods');
  for (const [index, done] of ['6', '9', '0', '7.5', '8'].entries()) {
    await expect(finished(page, index + 1)).toHaveValue(done);
    await expect(field(page, `When, period ${index + 1}`)).toHaveValue('');
  }
  await expect(finished(page, 6)).toHaveCount(0);
  await expect(forecastTable(page)).toBeVisible();
  await undo(page).click();
  await expect(finished(page, 2)).toHaveCount(0);
  await expect(finished(page, 1)).toHaveValue('6');
});

test('AC-18: four dates, each with how sure it is', async ({ page }) => {
  await startForecast(page, WEEKS);
  await expect(forecastTable(page)).toBeVisible();
  const [columns, ...rows] = await readTable(page);
  expect(columns).toEqual(['At least this sure', 'Done by', 'Periods']);
  expect(rows.map(([sure]) => sure)).toEqual([
    '50 percent, an even chance',
    '70 percent',
    '85 percent, a date you can promise',
    '95 percent, almost certain',
  ]);
  // The exact chances are 12 percent for 5 weeks, 72 for 6 and 98 for 7. For 70
  // percent, both 6 and 7 can come out of 10,000 fair runs.
  const six = ['June 13, 2027', '6'];
  const seven = ['June 20, 2027', '7'];
  const [even, seventy, promise, sure] = rows.map((row) => row.slice(1));
  expect([even, promise, sure]).toEqual([six, seven, seven]);
  expect([six, seven]).toContainEqual(seventy);

  await expect(
    inForecast(
      page,
      'Based on 10,000 random draws from your own history. Only full periods count, so a date can be more certain than its row says. It only holds if the next periods look like the last ones.',
    ),
  ).toBeVisible();
  await expect(shown(page, LITTLE)).toHaveCount(0);
  await expect(shown(page, ALL_SAME)).toHaveCount(0);
});

test('AC-19: the dates are the same after a refresh and in a copy', async ({
  page,
}) => {
  // The number of runs would show it if they were drawn again.
  await startForecast(page, WEEKS, { target: '2027-06-13' });
  const line = page.getByText(/^Done by June 13, 2027: /);
  const read = async () => {
    await expect(forecastTable(page)).toBeVisible();
    return [await readTable(page), await line.textContent()];
  };
  const before = await read();
  await tool.expectSaved(page, '"selectedId":"i0"');
  await page.reload();
  await expect(tool.title(page)).toHaveValue('Mine');
  expect(await read()).toEqual(before);
  await press(page, 'Duplicate forecast');
  await expect(tool.title(page)).toHaveValue('Copy of Mine');
  expect(await read()).toEqual(before);
});

test('AC-20: weeks that do not differ give the same date four times, and say why', async ({
  page,
}) => {
  await startForecast(page, TENS, { left: '10', start: '2027-05-10' });
  // 10 May + 7 - 1 days
  await expectDates(page, four('May 16, 2027'), four(1));
  await expect(inForecast(page, ALL_SAME)).toBeVisible();
});

test('AC-21: a longer period makes each date that much later', async ({
  page,
}) => {
  await startForecast(page, TENS, { left: '20' });
  const length = choice(page, 'How long is a period?');
  await expect(length.locator('option:checked')).toHaveText('1 week');
  // Two periods from 3 May: 14, 28, 42 and 56 days, less one.
  await expectDates(page, four('May 16, 2027'), four(2));
  for (const [label, date] of [
    ['2 weeks', 'May 30, 2027'],
    ['3 weeks', 'June 13, 2027'],
    ['4 weeks', 'June 27, 2027'],
  ]) {
    await length.selectOption({ label });
    await expectDates(page, four(date), four(2));
  }
});

test('AC-22: work that takes more than 260 periods has no date', async ({
  page,
}) => {
  await startForecast(page, [1, 1, 1, 1, 1], { left: '261' });
  await expectCallout(
    page,
    'This takes more than 260 periods. Forecast a smaller part first.',
  );
  await expectStatus(page, 'Cut the work');
  await expectNoForecast(page);
  await pressCallout(page, 'Go to what is left');
  await expect(field(page, 'How much is left')).toBeFocused();

  await type(page, 'How much is left', '260');
  await expect(callout(page)).toHaveCount(0);
  // 260 x 7 - 1 = 1,819 days after 3 May 2027
  await expectDates(page, four('April 25, 2032'), four(260));
});

test('AC-23: the four dates are copied as a Markdown table', async ({
  page,
}) => {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await startForecast(page, TENS, { left: '10', start: '2027-05-10' });
  const text = await copied(page, 'Copy table');
  expect(text.trimEnd().split('\n')).toEqual([
    '| At least this sure | Done by | Periods |',
    '| --- | --- | --- |',
    '| 50 percent, an even chance | May 16, 2027 | 1 |',
    '| 70 percent | May 16, 2027 | 1 |',
    '| 85 percent, a date you can promise | May 16, 2027 | 1 |',
    '| 95 percent, almost certain | May 16, 2027 | 1 |',
  ]);
});

test('AC-24: a date that was asked for says how likely it is', async ({
  page,
}) => {
  await startForecast(page, WEEKS);
  const line = page.getByText(/^Done by /);
  await expect(forecastTable(page)).toBeVisible();
  // Nothing to say without a date. "Done by" in the table has nothing after it.
  await expect(line).toHaveCount(0);

  await type(page, 'Asked for', '2027-06-13');
  await expect(line).toHaveText(
    /^Done by June 13, 2027: \d\d percent, or \d,\d{3} of 10,000 runs\.$/,
  );
  const [percent, runs] = (await line.textContent())
    .match(/(\d\d) percent, or (\d,\d{3})/)
    .slice(1)
    .map((words) => Number(words.replace(',', '')));
  // Six weeks. The exact chance is 72 percent, and fair runs are within 270.
  expect(Math.abs(runs - 7196)).toBeLessThan(270);
  expect(percent).toBe(Number(`${runs}`.slice(0, 2)));

  // One day less is only five whole weeks: 12 percent, within 198 runs.
  await type(page, 'Asked for', '2027-06-12');
  await expect(line).toHaveText(
    /^Done by June 12, 2027: 1[0-4] percent, or 1,\d{3} of 10,000 runs\.$/,
  );
  await expect(callout(page)).toHaveCount(0);
});

test('AC-25: a date is never said to be impossible or certain', async ({
  page,
}) => {
  // The first week ends on 16 May.
  await startForecast(page, TENS, {
    left: '10',
    start: '2027-05-10',
    target: '2027-05-15',
  });
  const line = page.getByText(/^Done by [A-Z]/);
  await expect(line).toContainText('Done by May 15, 2027: less than 1 percent');
  for (const [target, date] of [
    ['2027-05-16', 'May 16, 2027'],
    ['2028-06-30', 'June 30, 2028'],
  ]) {
    await type(page, 'Asked for', target);
    await expect(line).toContainText(`Done by ${date}: more than 99 percent`);
    await expect(shown(page, /100 percent/)).toHaveCount(0);
  }
});

test('AC-26: a date that cannot be asked for is named', async ({ page }) => {
  await startForecast(page, WEEKS);
  for (const [typed, message] of [
    ['June', '"June" is not a date. Write it like 2027-06-30.'],
    ['2027-05-02', '2027-05-02 is before the next period starts.'],
  ]) {
    await type(page, 'Asked for', typed);
    await expectCallout(page, message);
    await expectStatus(page, 'Fix the date');
    await pressCallout(page, 'Go to the date');
    await expect(field(page, 'Asked for')).toBeFocused();
  }
  // The start itself is not before the start.
  await type(page, 'Asked for', '2027-05-03');
  await expect(callout(page)).toHaveCount(0);
  await expectStatus(page, 'Ready');
});

test('AC-27: a refresh keeps the work and the open forecast', ({ page }) =>
  check.refresh(page));

test('AC-28: a failed save says so and keeps the work', ({ page }) =>
  check.failedSave(page));

test('AC-29: in two tabs, either version can be kept', ({ page }) =>
  check.twoTabs(page));

test('AC-30: work that cannot be read is kept until "Start again"', ({
  page,
}) => check.damaged(page));

test('AC-31: a ready forecast is copied as Markdown', ({ page }) =>
  check.markdown(page));

test('AC-32: the CSV has a row for each period', ({ page }) => check.csv(page));

test('AC-33: a comma, a quote and a formula stay text in the CSV', ({ page }) =>
  check.csvCell(page));

test('AC-34: a restore asks first, and cancelling changes nothing', ({
  page,
}) => check.restore(page));

test('AC-35: a file that is not a backup changes nothing', ({ page }) =>
  check.badBackup(page));

test('AC-36: an exported CSV comes back with nothing lost', ({ page }) =>
  check.csvBack(page));

test('AC-37: copied Markdown can be pasted in', ({ page }) =>
  check.markdownBack(page));

test('AC-38: an import adds to the end, and Undo takes it all back', ({
  page,
}) => check.importAdds(page));

test('AC-39: cancelling adds nothing', ({ page }) => check.cancelImport(page));

test('AC-40: a file that cannot be used says why and adds nothing', ({
  page,
}) => check.wrongFile(page));

test('AC-41: one with a problem is named, and the good one is offered', ({
  page,
}) => check.oneBad(page));

test('AC-42: a file saved by Excel, in another order, is read correctly', ({
  page,
}) => check.excelFile(page));

test('AC-43: text with no column of its own is not lost silently', ({ page }) =>
  check.strayText(page));

test('AC-44: a note in pasted text is named', ({ page }) =>
  check.strayNote(page));

test('AC-45: Undo of an import goes away once an imported forecast is changed', ({
  page,
}) => check.undoGone(page));

test('AC-46: the copy and the skill hold the same text', ({ page }) =>
  check.copySkill(page));

test('AC-47: none of my text is in the instructions', ({ page }) =>
  check.noWorkInSkill(page));

test('AC-48: the instructions pasted into Import give one ready forecast', ({
  page,
}) => check.skillExample(page));

test('AC-49: the instructions say what the agent must not do', ({ page }) =>
  check.skillRules(page));

test('AC-50: a blocked copy says so and selects the text', ({ page }) =>
  check.blockedCopy(page));

test('AC-51: the zip holds one folder with a skill agents accept', ({ page }) =>
  check.zip(page));

test('AC-52: Tab reaches everything in the editor, in order, with a full ring', ({
  page,
}) => check.tabOrder(page));

test('AC-53: a forecast is made, copied and deleted by keyboard alone', ({
  page,
}) => check.keyboard(page));

test('AC-54: the page does not scroll sideways, also with long words', ({
  page,
}) => check.narrow(page));

test('AC-55: the samples show every status', ({ page }) => check.samples(page));

test('AC-56: changing a sample leaves my own forecasts alone', ({ page }) =>
  check.ownApart(page));
