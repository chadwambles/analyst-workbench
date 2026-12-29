import { readFile, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { sheet } from '../src/tools/timeline-builder/logic.js';
import {
  expectMenu,
  expectPageEnd,
  goToTop,
  itemStops,
  pressTab,
  readFocus,
  unfoldRows,
} from './keyboard.js';
import {
  alert,
  callout,
  canAdd,
  cannotAdd,
  choice,
  chooseCsv,
  copied,
  download,
  extraWidth,
  field,
  isPhone,
  press,
  toolFor,
  undo,
} from './sheet.js';
import { LIVE } from './live.js';
import { expect, test } from './test.js';

// Every criterion in specs/timeline-builder.md. What works the same in every tool of
// this kind is checked by sheet.js.

// This tool also takes files from Chronos, so its button has other words than the ones
// that sheet.js presses.
test.beforeEach(({ page }) => {
  const own = page.getByRole.bind(page);
  page.getByRole = (role, options) =>
    own(
      role,
      options?.name === 'Choose a CSV file'
        ? { ...options, name: 'Choose a file' }
        : options,
    );
});

// The example under "Exports" in the spec.
const GOOD = `## Office move

- **Layout:** Swimlane
- **Theme:** Sage
- **Show today:** Yes

### Events

| Event | Start | End | Lane | Detail | Color | Keep it because |
| --- | --- | --- | --- | --- | --- | --- |
| Sign the lease | March 14, 2027 |  | Office | Ten years, with a way out after five |  |  |
| Build the new floor | April 2027 | August 2027 | Office |  |  |  |
| Move the servers | July 30, 2027 | August 1, 2027 | IT | Over a weekend | Red |  |

### Lanes

| Lane | One thing at a time | Color |
| --- | --- | --- |
| Office | No | Green |
| IT | Yes | Blue |

### Eras

| Era | Start | End | Color |
| --- | --- | --- | --- |
| Getting ready | March 2027 | July 2027 |  |
| The move | August 2027 | September 2027 |  |
`;

const STATUSES = [
  'Add an event',
  'Name every event',
  'Name every lane and era',
  'Fix a date',
  'Say when',
  'Check an end',
  'Two things at once',
  'Look at the eras',
  'The same event twice',
  'Explain the gap',
  'Ready',
];

// The parts of a timeline as they are saved.
const event = (name, start = '', end = '', more = {}) => ({
  name,
  start,
  end,
  ...more,
});
const lane = (id, name, one = 'no', color = '') => ({ id, name, one, color });
const era = (id, name, start, end, color = '') => ({
  id,
  name,
  start,
  end,
  color,
});

const tool = toolFor(sheet, {
  id: 'timeline-builder',
  titleLabel: 'Name of the timeline',
  status: 'Add an event',
  statuses: STATUSES,
  table: 'events',
  label: 'Event',
  other: { part: 'detail', value: 'At noon' },
  good: { title: 'Office move', text: GOOD },
  csv: {
    name: 'timelines.csv',
    header:
      'timeline,layout,theme,show today,row,event,start,end,lane,detail,color,keep it because,one thing at a time,missing,timeline number',
    items: [
      {
        title: 'Shop',
        layout: 'swimlane',
        theme: 'night',
        today: 'no',
        rows: [
          event('Open', 'March 14, 2027', '', {
            lane: 'l1',
            detail: 'Big, "red" door',
            color: 'red',
          }),
          event('Party', 'March 2027', '2028', { why: 'It was long' }),
        ],
        lanes: [lane('l1', 'Front', 'yes', 'green')],
        eras: [era('r1', 'First', '2027', '2028', 'gray')],
      },
      { title: 'Unfinished', rows: [event('Later')] },
    ],
    // A date has an apostrophe in front, so Excel leaves it alone.
    lines: [
      'Nothing in it,Horizontal,Sage,Yes,,,,,,,,,,Add an event,1',
      'Shop,Swimlane,Night,No,event 1,Open,"\'March 14, 2027",,Front,"Big, ""red"" door",Red,,,,2',
      "Shop,Swimlane,Night,No,event 2,Party,'March 2027,'2028,,,,It was long,,,2",
      'Shop,Swimlane,Night,No,lane 1,Front,,,,,Green,,Yes,,2',
      "Shop,Swimlane,Night,No,era 1,First,'2027,'2028,,,Gray,,,,2",
      'Unfinished,Horizontal,Sage,Yes,event 1,Later,,,,,,,,Say when,3',
    ],
  },
  skill: 'build-timeline',
  // The spec has the rules, not the exact words. SKILL.md has to use these.
  mustSay: [
    'Keep a date as exact as I gave it.',
    'never "March 1, 2027"',
    'Never guess a date. Ask me',
    'Ask me which.',
    'an end before its start',
    'two events at the same time in a lane that does one thing at a time',
    'an event outside every era',
    'the same event twice',
    'one gap that is much longer than the others',
  ],
  example: { title: 'Office move', detail: '3 events, 2 lanes, 2 eras.' },
  heading: 'When did it happen, really?',
  text: "List your events with their dates. The tool draws the timeline, and finds dates that can't be right, things that overlap and long gaps where nothing is said.",
  samples: 15,
});
const { check } = tool;

const start = (page, { events, ...rest }) =>
  tool.start(page, [{ title: 'Mine', rows: events, ...rest }]);
const region = (page, name) => page.getByRole('region', { name, exact: true });
const timeline = (page) => region(page, 'The timeline');
// The box that scrolls.
const drawing = (page) => page.locator('[data-layout]');
const paper = (page) => page.locator('[data-paper]');
// Its place in the table, from 1. The rows of start() have these ids.
const idOf = (number) => `i0-${number - 1}`;
const mark = (page, number) =>
  page.locator(`[data-event="${idOf(number)}"]`).getByRole('button');
const marks = (page) => page.locator('[data-event]').getByRole('button');
const details = (page) => timeline(page).getByRole('dialog');
const tableOf = (page, name) => page.getByRole('table', { name, exact: true });
const cell = (page, label, number) => field(page, `${label}, event ${number}`);

async function type(page, label, number, text) {
  await cell(page, label, number).fill(text);
  await cell(page, label, number).press('Tab');
}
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

async function chooseLayout(page, name) {
  await page.getByRole('button', { name: /^Layout: / }).click();
  await page
    .getByRole('list', { name: /^Layout: / })
    .getByRole('button', { name: new RegExp(`^${name}`) })
    .click();
  await expect(drawing(page)).toHaveAttribute(
    'data-layout',
    name.toLowerCase(),
  );
}
async function look(page, name) {
  await timeline(page).getByRole('button', { name: 'Look' }).click();
  await page
    .getByRole('list', { name: 'Look' })
    .getByRole('button', { name, exact: true })
    .click();
}
const STORIES = ['Zigzag', 'Storyline', 'Spine'];
const LAYOUTS = ['Horizontal', 'Vertical', 'Swimlane', ...STORIES];
const isDown = (page, layout) =>
  !['Horizontal', 'Swimlane'].includes(layout) || isPhone(page);

// Where the marks are in the whole drawing, in the order of the page.
const places = (page) =>
  drawing(page).evaluate((box) => {
    const view = box.getBoundingClientRect();
    return [...box.querySelectorAll('[data-event]')].map((one) => {
      const { left, top, width, height } = one
        .querySelector('button')
        .getBoundingClientRect();
      return {
        id: one.dataset.event,
        left: left - view.left + box.scrollLeft,
        top: top - view.top + box.scrollTop,
        width,
        height,
      };
    });
  });
const middleOf = ({ left, width }) => left + width / 2;
const expectNear = (value, wanted, most = 1) =>
  expect(Math.abs(value - wanted), `${value} is ${wanted}`).toBeLessThanOrEqual(
    most,
  );
// How long the drawing is in the direction of time.
const lengthOf = (page) =>
  drawing(page).evaluate((box, isTall) => {
    return isTall ? box.scrollHeight : box.scrollWidth;
  }, isPhone(page));
const placeOf = (page) =>
  drawing(page).evaluate((box, isTall) => {
    return isTall ? box.scrollTop : box.scrollLeft;
  }, isPhone(page));
const byDay = (from, days) => {
  const day = new Date(Date.UTC(...from));
  day.setUTCDate(day.getUTCDate() + days);
  return day.toLocaleDateString('en-US', {
    timeZone: 'UTC',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
};

test('AC-1: the first timeline is made, open, and ready for its title', ({
  page,
}) => check.first(page));

test('AC-1: "Start your first timeline" makes an untitled one, selected and open', async ({
  page,
}) => {
  await page.goto(tool.path);
  await press(page, 'Start your first timeline');
  await expect(tool.title(page)).toHaveValue('Untitled timeline');
  if (!isPhone(page)) {
    await expect(tool.title(page)).toBeFocused();
    await page.keyboard.type('Typed over');
    await expect(tool.title(page)).toHaveValue('Typed over');
    await page.keyboard.press('Escape');
  }
  await tool.showList(page);
  await expect(tool.entries(page)).toHaveText([
    'Untitled timelineAdd an event',
  ]);
  await expect(tool.entries(page)).toHaveAttribute('aria-current', 'true');
});

test('AC-1: a new timeline goes to the top', ({ page }) =>
  check.newOnTop(page));

test('AC-2: a deleted timeline comes back in its place', ({ page }) =>
  check.deleteItem(page));

test('AC-3: a copy is on top, and changes on its own', ({ page }) =>
  check.duplicate(page));

test('AC-4: a title stops at 80 characters, and is never empty', ({ page }) =>
  check.title(page));

test('AC-5: a deleted event comes back in its place', ({ page }) =>
  check.deleteRow(page));

test('AC-5: a deleted lane comes back with its events, and so does an era', async ({
  page,
}) => {
  await start(page, {
    events: [
      event('One', '2027', '', { lane: 'l1' }),
      event('Two', '2028', '', { lane: 'l2' }),
      event('Three', '2029', '', { lane: 'l1' }),
    ],
    lanes: [lane('l1', 'Office'), lane('l2', 'IT', 'yes', 'blue')],
    eras: [
      era('r1', 'First', '2027', '2028'),
      era('r2', 'Next', '2029', '2030'),
    ],
  });
  await tool.rename(page, 'Same');
  const before = await tool.savedWork(page);

  await press(page, 'Delete lane 1');
  await expect(field(page, 'Lane, lane 1')).toHaveValue('IT');
  for (const number of [1, 3]) {
    await expect(choice(page, `Lane, event ${number}`)).toHaveValue('');
  }
  await expect(choice(page, 'Lane, event 2')).toHaveValue('l2');
  await expect(tool.cell(page, 3)).toHaveValue('Three');
  await undo(page).click();
  await expect(field(page, 'Lane, lane 1')).toHaveValue('Office');
  await expect(choice(page, 'Lane, event 3')).toHaveValue('l1');
  expect(await tool.savedWork(page)).toEqual(before);

  await press(page, 'Delete era 1');
  await expect(field(page, 'Era, era 1')).toHaveValue('Next');
  await undo(page).click();
  await expect(field(page, 'Era, era 1')).toHaveValue('First');
  expect(await tool.savedWork(page)).toEqual(before);
});

test('AC-6: rows from a spreadsheet are added at once, and Undo takes them away', ({
  page,
}) => check.addSeveral(page));

test('AC-6: a pasted row that does not fit is named, and nothing is added', ({
  page,
}) => check.badSeveral(page));

test('AC-6: pasted rows have their dates and lane, and a new lane is added', async ({
  page,
}) => {
  await start(page, { events: [], lanes: [lane('l1', 'Office')] });
  await press(page, 'Add several at once, events');
  await page
    .locator('[data-paste]')
    .fill(
      [
        'Sign the lease\tMarch 14, 2027\t\tOffice\tTen years',
        'Move the servers\t2027-07-30\tAugust 1, 2027\tIT\t',
        'Café 🎉\t2028',
        '=SUM(A1)\t\t\tIT\t-5 @home',
      ].join('\n'),
    );
  await press(page, 'Add these events');
  await expect(tool.cell(page, 4)).toHaveValue('=SUM(A1)');
  const [{ events, lanes }] = await tool.savedWork(page);
  expect(lanes.map(({ name }) => name)).toEqual(['Office', 'IT']);
  expect(
    events.map((one) => [one.name, one.start, one.end, one.lane, one.detail]),
  ).toEqual([
    ['Sign the lease', 'March 14, 2027', '', 'lanes 1', 'Ten years'],
    ['Move the servers', '2027-07-30', 'August 1, 2027', 'lanes 2', ''],
    ['Café 🎉', '2028', '', '', ''],
    ['=SUM(A1)', '', '', 'lanes 2', '-5 @home'],
  ]);
});

test('AC-7: a timeline with 300 events is full, and says so', ({ page }) =>
  check.full(page));

test('AC-7: 10 lanes and 10 eras are the most, and it says so', async ({
  page,
}) => {
  const ten = Array.from({ length: 10 }, (_, index) => index + 1);
  await start(page, {
    events: [],
    lanes: ten.map((number) => lane(`l${number}`, `Lane ${number}`)),
    eras: ten.map((number) =>
      era(`r${number}`, `Era ${number}`, '2027', '2028'),
    ),
  });
  for (const [one, many, name] of [
    ['a lane', 'lanes', 'lane'],
    ['an era', 'eras', 'era'],
  ]) {
    const add = page.getByRole('button', { name: `Add ${one}`, exact: true });
    const words = page.getByText(`This is full. The limit is 10 ${many}.`);
    await expect(words).toBeVisible();
    await expect(add).toBeDisabled();
    await press(page, `Delete ${name} 10`);
    await expect(words).toHaveCount(0);
    await expect(add).toBeEnabled();
  }
});

test('AC-8: events are put in order by date, without a date last', async ({
  page,
}) => {
  await start(page, {
    events: [
      event('No date'),
      event('Third', 'April 2027'),
      event('Soon', 'soon'),
      event('First', '1999'),
      event('Fourth', 'December 31, 2027'),
      event('Second', '3/14/2027'),
    ],
  });
  await press(page, 'Put in order by date');
  await expect(tool.cell(page, 1)).toHaveValue('First');
  const [{ events }] = await tool.savedWork(page);
  expect(events.map(({ name }) => name)).toEqual([
    'First',
    'Second',
    'Third',
    'Fourth',
    'No date',
    'Soon',
  ]);
  expect(events[1].start).toBe('3/14/2027');
  await expect(
    page.getByRole('button', { name: 'Put in order by date', exact: true }),
  ).toHaveCount(0);
});

// R7: what was typed, and what the drawing says.
const YEAR = 'Some time in 2027';
const MONTH = 'Some time in March 2027';
const DAY = 'March 14, 2027';
const READ = [
  ['2027', YEAR],
  ['March 2027', MONTH],
  ['Mar 2027', MONTH],
  ['2027-03', MONTH],
  ['3/2027', MONTH],
  ['March 14, 2027', DAY],
  ['14 March 2027', DAY],
  ['Mar 14 2027', DAY],
  ['2027-03-14', DAY],
  ['3/14/2027', DAY],
  ['14/3/2027', DAY],
  ['4/4/2027', 'April 4, 2027'],
  ['  mARCH   14th 2027 ', DAY],
  ['March 1st, 2027', 'March 1, 2027'],
  ['2nd March 2027', 'March 2, 2027'],
  ['March 3rd 2027', 'March 3, 2027'],
  ['850', 'Some time in 850'],
  ['March 850', 'Some time in March 850'],
  ['1', 'Some time in 1'],
  ['9999', 'Some time in 9999'],
];

test('AC-9: every form of a date is read, and shown no more exact than it was given', async ({
  page,
}) => {
  await start(page, {
    layout: 'vertical',
    events: READ.map(([typed], index) => event(`Event ${index + 1}`, typed)),
  });
  for (const [index, [typed, shown]] of READ.entries()) {
    await expect(mark(page, index + 1), typed).toHaveAccessibleName(
      `Event ${index + 1}, ${shown}. Go to its row`,
      { ignoreCase: true },
    );
  }
  // In the table it stays as typed.
  await expect(cell(page, 'Start', 10)).toHaveValue('3/14/2027');
  // The words on the drawing itself, not only the names of its buttons.
  for (const number of [1, 2, 4, 5]) {
    await expect(page.locator(`[data-event="${idOf(number)}"]`)).not.toHaveText(
      /\d{1,2}, 2027/,
    );
  }
});

test('AC-9: what is not a date is not drawn', async ({ page }) => {
  const not = [
    'February 30, 2027',
    '2027-13',
    'March 0, 2027',
    'soon',
    'Q3',
    'Mar 27',
    'next year',
    '44 B.C.',
    '-44',
    '3/850',
    '10000',
  ];
  await start(page, {
    events: [
      event('Real', '2027'),
      ...not.map((typed, index) => event(`Not ${index + 1}`, typed)),
    ],
  });
  await expect(marks(page)).toHaveCount(1);
  await expect(timeline(page)).toContainText(
    `Not on the timeline: ${not.map((_, index) => `Not ${index + 1}`).join(', ')}`,
  );
});

test('AC-10: a day that does not exist is refused, also with a reason', async ({
  page,
}) => {
  await start(page, {
    events: [
      event('Plan', '2026'),
      event('Launch', 'February 30, 2027', '', { why: 'It is what they said' }),
    ],
  });
  await expectCallout(
    page,
    '"Launch" starts on February 30, 2027. That day doesn\'t exist.',
  );
  await expectStatus(page, 'Fix a date');
  await pressCallout(page, 'Go to event 2');
  await expect(cell(page, 'Start', 2)).toBeFocused();
  for (const [typed, isThere] of [
    ['February 29, 2028', true],
    ['February 29, 2027', false],
    ['February 29, 2000', true],
    ['February 29, 1900', false],
    ['February 28, 2027', true],
  ]) {
    await type(page, 'Start', 2, typed);
    if (isThere) await expectReady(page);
    else {
      await expectCallout(
        page,
        `"Launch" starts on ${typed}. That day doesn't exist.`,
      );
      await expectStatus(page, 'Fix a date');
    }
  }
});

test('AC-11: a date with two readings is asked about, and not drawn until then', async ({
  page,
}) => {
  await start(page, {
    events: [event('Plan', '2026'), event('Launch', '3/4/2027')],
  });
  await expectCallout(
    page,
    '"Launch" starts on 3/4/2027. Is that March 4 or April 3?',
  );
  await expectStatus(page, 'Fix a date');
  await expect(marks(page)).toHaveCount(1);
  await expect(page.getByText('Which day is 3/4/2027?')).toBeVisible();
  const answer = (name) => page.getByRole('button', { name, exact: true });
  await expect(answer('March 4, 2027')).toBeVisible();
  await answer('April 3, 2027').click();
  await expect(cell(page, 'Start', 2)).toHaveValue('April 3, 2027');
  await expect(page.getByText('Which day is 3/4/2027?')).toHaveCount(0);
  await expect(mark(page, 2)).toHaveAccessibleName('Launch, April 3, 2027');
  await expectReady(page);

  await type(page, 'End', 2, '5/6/2027');
  await expect(
    page.getByText('Which day does it end, 5/6/2027?'),
  ).toBeVisible();
  await answer('May 6, 2027').click();
  await expect(cell(page, 'End', 2)).toHaveValue('May 6, 2027');
  await expectReady(page);
});

test('AC-11: the answers stay when the button takes me to the date', async ({
  page,
}) => {
  await start(page, { events: [event('Launch', '3/4/2027', '3/11/2027')] });
  await press(page, 'Go to event 1');
  await expect(cell(page, 'Start', 1)).toBeFocused();
  const asked = page.getByText('Which day is 3/4/2027?');
  await expect(asked).toBeVisible();
  // While I type another one, it waits.
  await cell(page, 'Start', 1).fill('3/5/2027');
  await expect(page.getByText(/^Which day is/)).toHaveCount(0);
  await cell(page, 'End', 1).focus();
  await expect(page.getByText('Which day is 3/5/2027?')).toBeVisible();
});

test('AC-11: after the answer the focus is in the field with the date', async ({
  page,
}) => {
  await start(page, { events: [event('Launch', '3/4/2027')] });
  await press(page, 'March 4, 2027');
  await expect(cell(page, 'Start', 1)).toHaveValue('March 4, 2027');
  await expect(cell(page, 'Start', 1)).toBeFocused();
});

test('AC-12: an event without a date is asked about, and a reason closes it', async ({
  page,
}) => {
  await start(page, {
    events: [event('Plan', '2026'), event('Launch')],
  });
  const away = timeline(page).getByText('Not on the timeline: Launch');
  for (const [typed, message] of [
    ['', 'When was "Launch"? Only events with a date are on the timeline.'],
    [
      'soon',
      '"Launch" starts "soon". A timeline needs a year at least. Or say why it can stay.',
    ],
  ]) {
    await type(page, 'Start', 2, typed);
    await expectCallout(page, message);
    await expectStatus(page, 'Say when');
    await expect(away).toBeVisible();
    await expect(marks(page)).toHaveCount(1);
    await type(page, 'Keep it because', 2, '   ');
    await expectStatus(page, 'Say when');
    await type(page, 'Keep it because', 2, 'Nobody knows yet');
    await expectReady(page);
    await expect(away).toBeVisible();
    await type(page, 'Keep it because', 2, '');
  }
  // Its line is a menu that goes to the row.
  await timeline(page)
    .getByRole('button', { name: /^Not on the timeline: / })
    .click();
  await timeline(page)
    .getByRole('listitem')
    .getByRole('button', { name: /^Launch/ })
    .click();
  await expect(cell(page, 'Start', 2)).toBeFocused();
});

test('AC-13: an end before its start is flagged', async ({ page }) => {
  await start(page, {
    events: [event('Plan', '2026'), event('Launch', 'March 2027', 'May 2026')],
  });
  await expectCallout(
    page,
    '"Launch" ends in May 2026, before it starts in March 2027.',
  );
  await expectStatus(page, 'Check an end');
  // It is drawn at its start only.
  await expect(mark(page, 2)).toHaveAccessibleName(/March 2027/);
  await expect(mark(page, 2)).not.toHaveAccessibleName(/May 2026/);
  for (const [from, to, isWrong] of [
    ['March 2027', '2027', false],
    ['March 14, 2027', 'March 14, 2027', false],
    ['March 14, 2027', 'March 13, 2027', true],
    ['March 31, 2027', 'March 2027', false],
    ['2027', '2026', true],
  ]) {
    await type(page, 'Start', 2, from);
    await type(page, 'End', 2, to);
    if (isWrong) await expectStatus(page, 'Check an end');
    else await expectReady(page);
  }
});

const TEAM = [lane('l1', 'Team A', 'yes'), lane('l2', 'Team B', 'yes')];
const servers = (from, to = '') =>
  event('Move the servers', from, to, { lane: 'l1' });
const backup = (from, to = '', more = {}) =>
  event('Test the backup', from, to, { lane: 'l1', ...more });

test('AC-14: two things at once are flagged on the later one', async ({
  page,
}) => {
  const first = servers('March 1, 2027', 'March 5, 2027');
  await start(page, {
    lanes: TEAM,
    events: [first, backup('March 4, 2027', 'March 9, 2027')],
  });
  const words =
    '"Move the servers" and "Test the backup" are at the same time, and "Team A" does one thing at a time.';
  await expectCallout(page, words);
  await expect(
    callout(page).getByRole('button', { name: 'Go to event 2', exact: true }),
  ).toBeVisible();
  await expectStatus(page, 'Two things at once');
  await expectCounts(page, ['2 events', '0 without a date', '1 to look at']);
  for (const [from, to, isBusy] of [
    // The only day they share is the last of one and the first of the other.
    ['March 5, 2027', 'March 9, 2027', false],
    // Both only say the month, or one of them does.
    ['March 2027', '', false],
    ['March 3, 2027', '', true],
    ['March 6, 2027', '', false],
  ]) {
    await type(page, 'Start', 2, from);
    await type(page, 'End', 2, to);
    if (isBusy) await expectCallout(page, words);
    else await expectReady(page);
  }
  // Both take only that day.
  await type(page, 'Start', 1, 'March 3, 2027');
  await type(page, 'End', 1, '');
  await type(page, 'Start', 2, 'March 3, 2027');
  await expectCallout(page, words);
  // In another lane, and in one for more things.
  await choice(page, 'Lane, event 2').selectOption('l2');
  await expectReady(page);
  await choice(page, 'Lane, event 2').selectOption('l1');
  await expectStatus(page, 'Two things at once');
  await choice(page, 'One thing at a time, lane 1').selectOption('no');
  await expectReady(page);
});

test('AC-15: an event outside every era is flagged, and without eras nothing is', async ({
  page,
}) => {
  await start(page, {
    events: [event('Plan', '2026'), event('Launch', 'March 2027')],
    eras: [
      era('r1', 'Before', '2025', '2026'),
      era('r2', 'After', 'March 31, 2027', '2028'),
    ],
  });
  // One of the days it can be is in an era.
  await expectReady(page);
  await type(page, 'Start', 2, 'March 30, 2027');
  await expectCallout(
    page,
    '"Launch" is not in any of your eras. Is its date right?',
  );
  await expectStatus(page, 'Look at the eras');
  await press(page, 'Delete era 2');
  await expectStatus(page, 'Look at the eras');
  await press(page, 'Delete era 1');
  await expectReady(page);
});

test('AC-16: the same title and start twice is flagged on the second', async ({
  page,
}) => {
  await start(page, {
    events: [
      event('Launch', 'March 2027'),
      event('Plan', '2026'),
      event('LAUNCH', '2027-03'),
    ],
  });
  await expect(callout(page)).toContainText(
    'is there twice, both in March 2027.',
  );
  await expect(
    callout(page).getByRole('button', { name: 'Go to event 3', exact: true }),
  ).toBeVisible();
  await expectStatus(page, 'The same event twice');
  await type(page, 'Start', 3, 'April 2027');
  await expectReady(page);
});

// Events on one day each, with this many empty days between them.
const withGaps = (gaps) => {
  let days = 0;
  return [0, ...gaps].map((gap, index) => {
    if (index > 0) days += gap + 1;
    return event(`Event ${index + 1}`, byDay([2027, 0, 1], days));
  });
};
for (const [gaps, isLong, why] of [
  [[10, 12, 9, 40], true, '40 is more than 3 x 12'],
  [[10, 12, 9, 36], true, '36 is 3 x 12'],
  [[10, 12, 9, 35], false, '35 is less than 3 x 12'],
  [[10, 9, 40], false, 'only three gaps'],
  [[0, 0, 0, 0, 40], false, 'days that follow each other have no gap'],
  [[1, 1, 1, 6], false, 'six days is less than a week'],
  [[1, 1, 1, 7], true, 'a week'],
]) {
  test(`AC-17: gaps of ${gaps.join(', ')} days, ${why}`, async ({ page }) => {
    const events = withGaps(gaps);
    await start(page, { events });
    if (!isLong) return expectReady(page);
    const [before, after] = events.slice(-2);
    await expectCallout(
      page,
      `Nothing happens between ${before.start} and ${after.start}. Is something missing?`,
    );
    await expect(
      callout(page).getByRole('button', {
        name: `Go to event ${events.length}`,
        exact: true,
      }),
    ).toBeVisible();
    await expectStatus(page, 'Explain the gap');
  });
}

test('AC-18: a reason closes what was found, with less weight', async ({
  page,
}) => {
  await start(page, {
    events: [event('Plan', '2026'), event('Launch', 'March 2027', 'May 2026')],
  });
  const row = (name) => page.getByRole('button', { name, exact: true });
  await expect(row('Event 2, something found')).toBeVisible();
  await expectCounts(page, ['2 events', '0 without a date', '1 to look at']);
  await type(page, 'Keep it because', 2, 'The contract says so');
  await expectReady(page);
  await expectCounts(page, ['2 events', '0 without a date', '0 to look at']);
  await expect(row('Event 2, something found')).toHaveCount(0);
  // The closed row shows the reason, in a quieter color than the event.
  if ((await page.getByLabel('Keep it because, event 2').count()) > 0) {
    await press(page, 'Close event 2');
  }
  const line = tableOf(page, 'The events').locator(`[data-row="${idOf(2)}"]`);
  const reason = line.getByText('The contract says so');
  await expect(reason).toBeVisible();
  const colorOf = (one) => one.evaluate((el) => getComputedStyle(el).color);
  expect(await colorOf(reason)).not.toBe(await colorOf(tool.cell(page, 2)));
});

// Each status in R1: what gives it, the words of R3, its button, and where that goes.
const PLAN = event('Plan', '2026');
for (const { status, work, words, button, goesTo } of [
  {
    status: 'Add an event',
    work: { events: [] },
    words: 'What happened first?',
    button: 'Add an event',
    goesTo: /^Event, event 1$/,
  },
  {
    status: 'Name every event',
    work: { events: [PLAN, PLAN, event('  ', '2027')] },
    words: 'Event 3 has no title. What happened?',
    button: 'Go to event 3',
    goesTo: /^Event, event 3$/,
  },
  {
    status: 'Name every lane and era',
    work: { events: [PLAN], lanes: [lane('l1', 'IT'), lane('l2', ' ')] },
    words: 'Lane 2 has no name.',
    button: 'Go to lane 2',
    goesTo: /^Lane, lane 2$/,
  },
  {
    status: 'Name every lane and era',
    work: { events: [PLAN], eras: [era('r1', '', '2026', '2027')] },
    words: 'Era 1 has no name.',
    button: 'Go to era 1',
    goesTo: /^Era, era 1$/,
  },
  {
    status: 'Fix a date',
    work: {
      events: [PLAN, event('Launch', '2026-12-31', 'February 30, 2027')],
    },
    words: '"Launch" ends on February 30, 2027. That day doesn\'t exist.',
    button: 'Go to event 2',
    goesTo: /^End, event 2$/,
  },
  {
    status: 'Say when',
    work: { events: [PLAN, event('Launch')] },
    words: 'When was "Launch"? Only events with a date are on the timeline.',
    button: 'Go to event 2',
    goesTo: /^Start, event 2$/,
  },
  {
    status: 'Check an end',
    work: { events: [PLAN, event('Launch', 'March 2027', 'May 2026')] },
    words: '"Launch" ends in May 2026, before it starts in March 2027.',
    button: 'Go to event 2',
    goesTo: /, event 2$/,
  },
  {
    status: 'Two things at once',
    work: {
      lanes: TEAM,
      events: [
        PLAN,
        servers('March 1, 2027', 'March 5, 2027'),
        backup('March 4, 2027'),
      ],
    },
    words:
      '"Move the servers" and "Test the backup" are at the same time, and "Team A" does one thing at a time.',
    button: 'Go to event 3',
    goesTo: /, event 3$/,
  },
  {
    status: 'Look at the eras',
    work: {
      events: [PLAN, event('Launch', '2028')],
      eras: [era('r1', 'Before', '2026', '2027')],
    },
    words: '"Launch" is not in any of your eras. Is its date right?',
    button: 'Go to event 2',
    goesTo: /, event 2$/,
  },
  {
    status: 'The same event twice',
    work: {
      events: [event('Launch', 'March 2027'), event('Launch', 'March 2027')],
    },
    words: '"Launch" is there twice, both in March 2027.',
    button: 'Go to event 2',
    goesTo: /, event 2$/,
  },
  {
    status: 'Explain the gap',
    work: { events: withGaps([1, 1, 1, 7]) },
    // January 1, 3, 5, 7 and 15.
    words:
      'Nothing happens between January 7, 2027 and January 15, 2027. Is something missing?',
    button: 'Go to event 5',
    goesTo: /, event 5$/,
  },
]) {
  test(`AC-19: "${status}" has its words, and "${button}" goes there`, async ({
    page,
  }) => {
    await start(page, work);
    await expectCallout(page, words);
    await expectStatus(page, status);
    await pressCallout(page, button);
    await expect
      .poll(() => page.evaluate(() => document.activeElement.ariaLabel))
      .toMatch(goesTo);
    await expect(page.locator(':focus')).toBeInViewport();
  });
}

test('AC-19: the first status that fits wins, and nothing shows when it is ready', async ({
  page,
}) => {
  // Every problem at once, taken away one by one.
  await start(page, {
    lanes: TEAM,
    eras: [era('r1', 'All', '2026', '2028')],
    events: [
      event('', '2026'),
      event('Bad', 'February 30, 2027'),
      event('Launch'),
      event('Odd', 'March 2027', 'May 2026'),
    ],
  });
  await expectStatus(page, 'Name every event');
  await type(page, 'Event', 1, 'Plan');
  await expectStatus(page, 'Fix a date');
  await type(page, 'Start', 2, '2027');
  await expectStatus(page, 'Say when');
  await type(page, 'Start', 3, '2028');
  await expectStatus(page, 'Check an end');
  await type(page, 'End', 4, '');
  await expectReady(page);
});

test('AC-20: the bar counts events, those without a date, and those to look at', async ({
  page,
}) => {
  await start(page, { events: [PLAN] });
  await expectCounts(page, ['1 event', '0 without a date', '0 to look at']);
  await start(page, {
    events: [
      PLAN,
      event('Launch'),
      event('Party', 'soon', '', { why: 'Nobody knows' }),
      // Two problems count once: the end, and the same event twice.
      event('Odd', 'March 2027', 'May 2026'),
      event('Odd', 'March 2027', 'May 2026'),
      event('Which', '3/4/2027'),
    ],
  });
  // Without a date: Launch, Party and Which. To look at: Launch, both Odds and Which.
  await expectCounts(page, ['6 events', '3 without a date', '4 to look at']);
});

// Nothing here is in order. In order of time: 4, 2, 6, 1, 5.
const MIXED = {
  lanes: [lane('l1', 'Office'), lane('l2', 'IT')],
  events: [
    event('Fourth', 'June 2027', '', { lane: 'l1' }),
    event('Second', 'March 2027', 'April 2027', { lane: 'l1' }),
    event('No date', '', '', { lane: 'l1' }),
    event('First', '2026', '', { lane: 'l2' }),
    event('Fifth', 'December 1, 2027'),
    event('Third', 'May 3, 2027', '', { lane: 'l2' }),
  ],
};

for (const layout of LAYOUTS) {
  test(`AC-21: ${layout} has each event with a date once, in order of time`, async ({
    page,
  }) => {
    await start(page, {
      ...MIXED,
      layout: layout === 'Vertical' ? 'horizontal' : 'vertical',
    });
    await chooseLayout(page, layout);
    await expect(marks(page)).toHaveCount(5);
    const all = await places(page);
    expect(all.map(({ id }) => id).toSorted()).toEqual(
      [1, 2, 4, 5, 6].map(idOf),
    );
    const side = isDown(page, layout) ? 'top' : 'left';
    const at = (number) => all.find(({ id }) => id === idOf(number))[side];
    // On a phone the swimlane has one lane under the other.
    const groups =
      layout === 'Swimlane' && isPhone(page)
        ? [[2, 1], [4, 6], [5]]
        : [[4, 2, 6, 1, 5]];
    for (const group of groups) {
      const sides = group.map(at);
      expect(sides).toEqual(sides.toSorted((a, b) => a - b));
      expect(new Set(sides).size).toBe(sides.length);
    }
  });
}

for (const [layout, width] of ['Horizontal', 'Swimlane'].flatMap((name) =>
  [1280, 900, 700].map((size) => [name, size]),
)) {
  test(`AC-22: in ${layout} at ${width}px, twice the time is twice the distance`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 800 });
    await start(page, {
      layout: layout.toLowerCase(),
      events: [
        event('Start', 'January 1, 2027'),
        event('30 days on', 'January 31, 2027'),
        event('60 days on', 'March 2, 2027'),
        event('120 days on', 'May 1, 2027'),
        event('20 days long', 'June 1, 2027', 'June 20, 2027'),
        event('40 days long', 'July 1, 2027', 'August 9, 2027'),
      ],
    });
    for (const isZoomed of [false, true]) {
      if (isZoomed) {
        const before = await lengthOf(page);
        await press(page, 'Zoom in');
        await expect.poll(() => lengthOf(page)).toBeGreaterThan(before);
        await drawing(page).evaluate((box) => {
          box.scrollLeft = 0;
        });
      }
      const all = await places(page);
      const x = (number) => middleOf(all.find(({ id }) => id === idOf(number)));
      const month = x(2) - x(1);
      expect(month).toBeGreaterThan(20);
      expectNear(x(3) - x(1), 2 * month, 1.5);
      expectNear(x(4) - x(1), 4 * month, 1.5);
      // 30 days is one month here, so a bar of 20 days is two thirds of it.
      const long = (number) => all.find(({ id }) => id === idOf(number)).width;
      expectNear(long(5), (month * 20) / 30, 2);
      expectNear(long(6), 2 * long(5), 2);
    }
  });
}

// Every title as it is drawn: the event, the box of each line of its words, and its size.
const titlesIn = (page) =>
  drawing(page).evaluate((box) =>
    [...box.querySelectorAll('[data-event]')].flatMap((one) =>
      [...one.querySelectorAll('[aria-hidden="true"]')]
        .filter((title) => title.textContent.trim() !== '')
        .map((title) => {
          const range = document.createRange();
          range.selectNodeContents(title);
          return {
            id: one.dataset.event,
            // A long title is wrapped with line breaks of its own.
            text: title.textContent.replaceAll(/\s/g, ''),
            size: Number.parseFloat(getComputedStyle(title).fontSize),
            lines: [...range.getClientRects()].map((line) => ({
              left: line.left,
              top: line.top,
              right: line.right,
              bottom: line.bottom,
            })),
          };
        }),
    ),
  );
const overlaps = (titles) =>
  titles.flatMap((one, index) =>
    titles
      .slice(index + 1)
      .filter((other) =>
        one.lines.some((a) =>
          other.lines.some(
            (b) =>
              Math.min(a.right, b.right) - Math.max(a.left, b.left) > 0.5 &&
              Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 0.5,
          ),
        ),
      )
      .map((other) => `${one.text} / ${other.text}`),
  );
// Whether each title is inside the paper from left to right.
async function expectReadable(page, titles) {
  const least = isPhone(page) || page.viewportSize().width < 700 ? 16 : 14;
  const { left, right } = await drawing(page).evaluate((box) => {
    const { left: from, right: to } = box.getBoundingClientRect();
    return { left: from, right: to };
  });
  for (const { text, size, lines } of titles) {
    expect(size, text).toBeGreaterThanOrEqual(least);
    for (const line of lines) {
      expect(line.left, text).toBeGreaterThanOrEqual(left);
      expect(line.right, text).toBeLessThanOrEqual(right);
    }
  }
}

test('AC-23: under 700px time runs down in each layout, and every title can be read', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const long = 'A very long title '.repeat(6).trim();
  await start(page, {
    lanes: [lane('l1', 'Office'), lane('l2', 'IT')],
    events: [
      event('One', 'January 1, 2027', '', { lane: 'l1' }),
      event('Two', 'February 1, 2027', '', { lane: 'l2' }),
      event(long, 'July 1, 2027', '', { lane: 'l1' }),
      event('Four', 'December 1, 2027', '', { lane: 'l2', detail: 'At noon' }),
    ],
  });
  for (const layout of LAYOUTS) {
    if (layout !== 'Horizontal') await chooseLayout(page, layout);
    await expect(marks(page)).toHaveCount(4);
    const titles = await titlesIn(page);
    expect(titles.map(({ text }) => text).toSorted()).toEqual(
      ['One', 'Two', long.replaceAll(' ', ''), 'Four'].toSorted(),
    );
    await expectReadable(page, titles);
    expect(overlaps(titles)).toEqual([]);
    expect(await extraWidth(page)).toBeLessThanOrEqual(0);

    const all = await places(page);
    const top = (number) => all.find(({ id }) => id === idOf(number)).top;
    if (layout === 'Swimlane') {
      // A lane with its events, and then the next.
      const names = await Promise.all(
        ['Office', 'IT'].map(
          async (name) =>
            (
              await drawing(page)
                .getByText(name, { exact: true })
                .first()
                .boundingBox()
            ).y,
        ),
      );
      const from = (await drawing(page).boundingBox()).y;
      const scrolled = await drawing(page).evaluate((box) => box.scrollTop);
      const [office, it] = names.map((y) => y - from + scrolled);
      const down = [office, top(1), top(3), it, top(2), top(4)];
      expect(down).toEqual(down.toSorted((a, b) => a - b));
      await expect(
        page.getByRole('button', { name: 'Zoom in', exact: true }),
      ).toHaveCount(0);
      continue;
    }
    const down = [1, 2, 3, 4].map(top);
    expect(down).toEqual(down.toSorted((a, b) => a - b));
    if (layout === 'Horizontal') {
      // Five months is more room than one, up to a limit, and it says so.
      expect(top(3) - top(2)).toBeGreaterThan(top(2) - top(1));
      const room = top(4) - top(3);
      expect(room).toBeLessThan(400);
      await expect(
        timeline(page).getByText(
          'Long stretches are shortened where the line is dashed.',
        ),
      ).toBeVisible();
    } else {
      await expect(drawing(page)).toContainText('At noon');
      await expect(
        timeline(page).getByText('In order of time, not to scale.'),
      ).toBeVisible();
    }
  }
});

// 300 events over two years in 10 lanes, with short and long titles.
const WORDS = ['Move', 'the servers', 'and tell everyone', 'about it', 'twice'];
const CROWD = {
  lanes: Array.from({ length: 10 }, (_, index) =>
    lane(`l${index}`, `Team ${index + 1}`),
  ),
  events: Array.from({ length: 300 }, (_, index) => {
    const from = (index * 7919) % 730;
    return event(
      `${index + 1} ${WORDS.slice(0, 1 + (index % 5)).join(' ')}`,
      byDay([2027, 0, 1], from),
      index % 3 === 0 ? byDay([2027, 0, 1], from + 1 + (index % 40)) : '',
      { lane: `l${index % 10}` },
    );
  }),
};

for (const layout of LAYOUTS) {
  test(`AC-24: 300 events in ${layout} never have two titles over each other`, async ({
    page,
  }) => {
    test.slow(); // It compares every title with every other one, in each view.
    await start(page, {
      ...CROWD,
      layout: layout === 'Vertical' ? 'horizontal' : 'vertical',
    });
    await chooseLayout(page, layout);
    const seen = new Set();
    // Looks at the whole drawing, one view at a time.
    const lookAll = async () => {
      const { across, down } = await drawing(page).evaluate((box) => ({
        across: Math.ceil(box.scrollWidth / box.clientWidth),
        down: Math.ceil(box.scrollHeight / box.clientHeight),
      }));
      for (let y = 0; y < down; y += 1) {
        for (let x = 0; x < Math.min(across, 3); x += 1) {
          await drawing(page).evaluate(
            async (box, [left, top]) => {
              box.scrollTo(left * box.clientWidth, top * box.clientHeight);
              // What comes into view is drawn after the scroll.
              for (let left = 3; left > 0; left -= 1)
                await new Promise(requestAnimationFrame);
            },
            [x, y],
          );
          const titles = await titlesIn(page);
          for (const { id } of titles) seen.add(id);
          expect(overlaps(titles)).toEqual([]);
          // All of it is on the page already, also what is out of view.
          if (titles.length === 300) return;
        }
      }
    };
    await lookAll();
    // Only horizontal, on a screen that isn't narrow, leaves titles out.
    if (layout !== 'Horizontal' || isPhone(page)) expect(seen.size).toBe(300);
    else expect(seen.size).toBeGreaterThan(10);
    if (await page.getByRole('button', { name: 'Zoom in' }).isVisible()) {
      const before = await lengthOf(page);
      await press(page, 'Zoom in');
      // On a phone events this close together have the room they need already.
      if (!isPhone(page))
        await expect.poll(() => lengthOf(page)).toBeGreaterThan(before);
      await lookAll();
    }
  });
}

test('AC-24: 300 events in 10 lanes are drawn in under a second', async ({
  page,
}) => {
  test.slow(); // Eighteen fresh pages. The time to draw is measured on each.
  await start(page, { ...CROWD, layout: 'horizontal' });
  await expect(marks(page).first()).toBeVisible();
  const best = {};
  // The spec says one second. On a busy computer one try can be held up by something
  // else, so each layout gets three, and the fastest counts. Each on a fresh page, where
  // no text has been measured yet.
  for (let round = 0; round < 3; round += 1) {
    for (const [layout, before] of [
      ['vertical', 'horizontal'],
      ['swimlane', 'vertical'],
      ['zigzag', 'swimlane'],
      ['storyline', 'zigzag'],
      ['spine', 'storyline'],
      ['horizontal', 'spine'],
    ]) {
      await page.reload();
      await expect(
        page.locator(`[data-layout="${before}"] [data-event] button`).first(),
      ).toBeVisible();
      await page.getByRole('button', { name: /^Layout: / }).click();
      const time = await page.evaluate(async (name) => {
        const button = [
          ...document.querySelectorAll('ul[aria-label^="Layout: "] button'),
        ].find((one) => one.textContent.toLowerCase().startsWith(name));
        const from = performance.now();
        button.click();
        while (
          !document.querySelector(`[data-layout="${name}"] [data-event] button`)
        ) {
          if (performance.now() - from > 10_000) throw new Error('Not drawn');
          await new Promise(requestAnimationFrame);
        }
        // The frame that shows it.
        await new Promise(requestAnimationFrame);
        await new Promise(requestAnimationFrame);
        return performance.now() - from;
      }, layout);
      best[layout] = Math.min(best[layout] ?? Infinity, time);
    }
  }
  for (const [layout, time] of Object.entries(best)) {
    expect(time, `${layout} in milliseconds`).toBeLessThan(1000);
  }
});

test('AC-25: a line says how many titles do not fit, and each still has a mark', async ({
  page,
}) => {
  // Under 700px every title shows, so this is about a wider screen.
  if (isPhone(page)) await page.setViewportSize({ width: 1280, height: 800 });
  await start(page, { ...CROWD, layout: 'horizontal' });
  await expect(marks(page)).toHaveCount(300);
  const shown = new Set((await titlesIn(page)).map(({ id }) => id));
  await expect(
    timeline(page).getByText(
      `${300 - shown.size} titles don't fit. Zoom in, or use Vertical.`,
      { exact: true },
    ),
  ).toBeVisible();
  const hidden = CROWD.events
    .map((one, index) => ({ ...one, number: index + 1 }))
    .filter(({ number }) => !shown.has(idOf(number)));
  for (const { name, number, start: from } of [
    hidden[0],
    hidden[Math.floor(hidden.length / 2)],
    hidden.at(-1),
  ]) {
    // Marks can lie over each other, and the keyboard reaches them all.
    await mark(page, number).focus();
    await page.keyboard.press('Enter');
    await expect(details(page)).toContainText(name);
    await expect(details(page)).toContainText(from);
    await page.keyboard.press('Escape');
  }
});

// How far each event is from the middle of the view, the nearest first.
const fromMiddle = (page, isTall) =>
  drawing(page).evaluate((box, down) => {
    const view = box.getBoundingClientRect();
    const middle = down
      ? view.top + view.height / 2
      : view.left + view.width / 2;
    return [...box.querySelectorAll('[data-event]')]
      .map((one) => {
        const at = one.querySelector('button').getBoundingClientRect();
        return {
          id: one.dataset.event,
          far: (down ? at.top : at.left + at.width / 2) - middle,
        };
      })
      .toSorted((a, b) => Math.abs(a.far) - Math.abs(b.far));
  }, isTall);

test('AC-26: the event in the middle stays there in another layout', async ({
  page,
}) => {
  await start(page, {
    layout: 'horizontal',
    events: Array.from({ length: 40 }, (_, index) =>
      event(`Event ${index + 1}`, byDay([2027, 0, 1], index * 10), '', {
        detail: 'A line of detail that takes some room. '.repeat(6),
      }),
    ),
  });
  const zoom = page.getByRole('button', { name: 'Zoom in', exact: true });
  for (let left = 4; left > 0; left -= 1) await zoom.click();
  // Event 30, far from the middle of the whole timeline.
  const wanted = idOf(30);
  await drawing(page).evaluate(async (box) => {
    const last = () => {
      box.scrollTo(box.scrollWidth, box.scrollHeight);
      return new Promise(requestAnimationFrame);
    };
    await last();
    await last();
  });
  await expect
    .poll(async () => {
      const all = await fromMiddle(page, isPhone(page));
      const one = all.find(({ id }) => id === wanted);
      const far = one?.far ?? -100;
      if (Math.abs(far) < 5) return 'in the middle';
      await drawing(page).evaluate(
        (box, [by, down]) => box.scrollBy(down ? 0 : by, down ? by : 0),
        [far, isPhone(page)],
      );
      return far;
    })
    .toBe('in the middle');
  for (const layout of ['Swimlane', 'Vertical', 'Horizontal', 'Vertical']) {
    await chooseLayout(page, layout);
    // The names of the lanes and the axis take some of the view.
    await expect
      .poll(async () => {
        const [nearest] = await fromMiddle(page, isDown(page, layout));
        return `${layout} ${nearest.id} ${Math.abs(nearest.far) < 90}`;
      })
      .toBe(`${layout} ${wanted} true`);
  }
});

const DETAILED = {
  lanes: [lane('l1', 'IT')],
  eras: [era('r1', 'Getting ready', 'March 2027', 'July 2027')],
  events: [
    event('Plan', 'March 2027'),
    event('Move the servers', '7/30/2027', 'August 1, 2027', {
      lane: 'l1',
      detail: 'Over a weekend, so nobody has to wait.',
    }),
  ],
};
for (const layout of ['Horizontal', 'Swimlane']) {
  test(`AC-27: pressing an event in ${layout} shows its details, and goes to its row`, async ({
    page,
  }) => {
    await start(page, { ...DETAILED, layout: layout.toLowerCase() });
    await mark(page, 2).click();
    for (const words of [
      'Move the servers',
      'July 30, 2027 to August 1, 2027',
      'Took 3 days',
      'Lane: IT',
      'Era: Getting ready',
      'Over a weekend, so nobody has to wait.',
    ]) {
      await expect(
        details(page).getByText(words, { exact: true }),
      ).toBeVisible();
    }
    await expect(details(page)).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(details(page)).toHaveCount(0);
    await expect(mark(page, 2)).toBeFocused();
    await mark(page, 1).click();
    await expect(details(page)).toContainText('Plan');
    await expect(details(page)).not.toContainText('Took');
    await details(page)
      .getByRole('button', { name: 'Close', exact: true })
      .click();
    await expect(details(page)).toHaveCount(0);
    await mark(page, 2).click();
    await details(page)
      .getByRole('button', { name: 'Go to its row', exact: true })
      .click();
    await expect(details(page)).toHaveCount(0);
    await expect(cell(page, 'Event', 2)).toBeFocused();
    await expect(cell(page, 'Event', 2)).toBeInViewport();
  });
}

test('AC-27: vertical has the details in view, and a press goes to the row', async ({
  page,
}) => {
  await start(page, { ...DETAILED, layout: 'vertical' });
  const one = page.locator(`[data-event="${idOf(2)}"]`);
  for (const words of [
    'Move the servers',
    'IT',
    'Over a weekend, so nobody has to wait.',
  ]) {
    await expect(one.getByText(words, { exact: true })).toBeVisible();
  }
  await mark(page, 2).click();
  await expect(cell(page, 'Event', 2)).toBeFocused();
  await expect(details(page)).toHaveCount(0);
});

test('AC-28: an event with only a year is drawn over that year', async ({
  page,
}) => {
  await start(page, {
    layout: 'swimlane',
    events: [
      event('Whole year', '2027'),
      event('First day', 'January 1, 2027'),
      event('Last day', 'December 31, 2027'),
      event('Later', '2028'),
      event('Real bar', '2027', '2027'),
    ],
  });
  await mark(page, 1).click();
  await expect(details(page).getByText(/^some time in 2027$/i)).toBeVisible();
  await page.keyboard.press('Escape');
  // Lighter than one with a start and an end.
  const look = (number) =>
    mark(page, number).evaluate((one) => {
      const { backgroundColor, borderTopStyle } = getComputedStyle(one);
      return { backgroundColor, borderTopStyle };
    });
  expect((await look(1)).borderTopStyle).toBe('dashed');
  expect((await look(5)).borderTopStyle).toBe('solid');
  expect((await look(1)).backgroundColor).not.toBe(
    (await look(5)).backgroundColor,
  );
  if (isPhone(page)) await page.setViewportSize({ width: 1280, height: 800 });
  for (const layout of ['Horizontal', 'Swimlane']) {
    await chooseLayout(page, layout);
    const all = await places(page);
    const at = (number) => all.find(({ id }) => id === idOf(number));
    // The mark of a day is 12px wide, and its day is about one.
    expectNear(at(1).left, middleOf(at(2)), 3);
    expectNear(at(1).left + at(1).width, middleOf(at(3)), 3);
    expectNear(at(4).left, at(1).left + at(1).width, 2);
  }
});

const YEARS = {
  layout: 'horizontal',
  events: Array.from({ length: 30 }, (_, index) =>
    event(`Event ${index + 1}`, byDay([2020, 0, 1], index * 90)),
  ),
};
const zoomButton = (page, name) =>
  page.getByRole('button', { name, exact: true });
const expectLonger = (page, than) =>
  expect.poll(() => lengthOf(page)).toBeGreaterThan(than + 1);
const expectShorter = (page, than) =>
  expect.poll(() => lengthOf(page)).toBeLessThan(than - 1);

test('AC-29: the buttons zoom in, zoom out and fit', async ({ page }) => {
  await start(page, YEARS);
  const whole = await lengthOf(page);
  await expect(zoomButton(page, 'Zoom out')).toBeDisabled();
  await press(page, 'Zoom in');
  await expectLonger(page, whole);
  const once = await lengthOf(page);
  await press(page, 'Zoom in');
  await expectLonger(page, once);
  await press(page, 'Zoom out');
  await expect.poll(() => lengthOf(page)).toBe(once);
  await press(page, 'Zoom in');
  await press(page, 'Fit to screen');
  await expect.poll(() => lengthOf(page)).toBe(whole);
  await expect(zoomButton(page, 'Zoom out')).toBeDisabled();
});

test('AC-29: zoom goes up to a day of 40 pixels, and no further', async ({
  page,
}) => {
  if (isPhone(page)) await page.setViewportSize({ width: 1280, height: 800 });
  await start(page, {
    layout: 'horizontal',
    events: [
      event('One', 'January 1, 2027'),
      event('Two', 'January 11, 2027'),
      event('Three', 'December 1, 2027'),
    ],
  });
  for (let left = 30; left > 0; left -= 1) {
    if (await zoomButton(page, 'Zoom in').isDisabled()) break;
    await press(page, 'Zoom in');
  }
  await expect(zoomButton(page, 'Zoom in')).toBeDisabled();
  await drawing(page).evaluate((box) => box.scrollTo(0, 0));
  // 10 days of 40 pixels.
  await expect
    .poll(async () => {
      const all = await places(page);
      const x = (number) => {
        const one = all.find(({ id }) => id === idOf(number));
        return one ? middleOf(one) : 0;
      };
      return Math.round(x(2) - x(1));
    })
    .toBe(400);
});

test('AC-29: the keyboard zooms, fits and moves along the timeline', async ({
  page,
}) => {
  await start(page, YEARS);
  const whole = await lengthOf(page);
  const { keyboard } = page;
  await drawing(page).focus();
  await keyboard.press('+');
  await expectLonger(page, whole);
  const once = await lengthOf(page);
  await keyboard.press('+');
  await expectLonger(page, once);
  const twice = await lengthOf(page);
  await keyboard.press('-');
  await expectShorter(page, twice);
  await keyboard.press('+');
  await keyboard.press('End');
  const size = await drawing(page).evaluate((box, isTall) => {
    return isTall ? box.clientHeight : box.clientWidth;
  }, isPhone(page));
  const end = (await lengthOf(page)) - size;
  await expect.poll(() => placeOf(page)).toBeGreaterThan(end - 2);
  await keyboard.press('Home');
  await expect.poll(() => placeOf(page)).toBe(0);
  await keyboard.press(isPhone(page) ? 'ArrowDown' : 'ArrowRight');
  await expect.poll(() => placeOf(page)).toBeGreaterThan(10);
  // It glides. Going back while it still moves ends somewhere else in Safari.
  let before = -1;
  await expect
    .poll(async () => {
      const isStill = before === (await placeOf(page));
      before = await placeOf(page);
      return isStill;
    })
    .toBe(true);
  await keyboard.press(isPhone(page) ? 'ArrowUp' : 'ArrowLeft');
  await expect.poll(() => placeOf(page)).toBe(0);
  await keyboard.press('0');
  await expect.poll(() => lengthOf(page)).toBe(whole);
  await expect(drawing(page)).toBeFocused();
});

test('AC-29: Ctrl with the wheel zooms at the pointer, and the wheel alone scrolls the page', async ({
  page,
}) => {
  await start(page, YEARS);
  await drawing(page).scrollIntoViewIfNeeded();
  const whole = await lengthOf(page);
  // On a phone only the first ones are in view.
  const { x, y } = await mark(page, isPhone(page) ? 2 : 20).boundingBox();
  await page.mouse.move(x + 6, y + 6);
  await page.keyboard.down('Control');
  await page.mouse.wheel(0, -200);
  await expectLonger(page, whole);
  await page.keyboard.up('Control');
  // What was under the pointer is still there.
  if (!isPhone(page)) {
    await expect
      .poll(async () => Math.round((await mark(page, 20).boundingBox()).x - x))
      .toBeLessThan(15);
    expect((await mark(page, 20).boundingBox()).x - x).toBeGreaterThan(-15);
  }
  const zoomed = await lengthOf(page);
  await page.keyboard.down('Control');
  await page.mouse.wheel(0, 200);
  await expectShorter(page, zoomed);
  await page.keyboard.up('Control');
  if (!isPhone(page)) {
    const now = await lengthOf(page);
    const place = await placeOf(page);
    const before = await page.evaluate(() => window.scrollY);
    await page.mouse.wheel(0, 200);
    await expect
      .poll(() => page.evaluate(() => window.scrollY))
      .toBeGreaterThan(before);
    expect(await lengthOf(page)).toBe(now);
    expect(await placeOf(page)).toBe(place);
  }
});

test('AC-29: two fingers zoom, and one finger moves', async ({
  page,
  browserName,
}) => {
  await start(page, YEARS);
  await drawing(page).scrollIntoViewIfNeeded();
  const whole = await lengthOf(page);
  const box = await drawing(page).boundingBox();
  const middle = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  const isTall = isPhone(page);
  // Two fingers this far to both sides of the middle.
  const apart = (far) =>
    [-far, far].map((by, id) => ({
      x: middle.x + (isTall ? 0 : by),
      y: middle.y + (isTall ? by : 0),
      id,
    }));
  const steps = [40, 60, 80, 100, 120];

  if (browserName === 'chromium') {
    const client = await page.context().newCDPSession(page);
    const touch = (kind, touchPoints) =>
      client.send('Input.dispatchTouchEvent', { type: kind, touchPoints });
    await touch('touchStart', apart(40));
    for (const far of steps) await touch('touchMove', apart(far));
    await touch('touchEnd', []);
    await expectLonger(page, whole);

    await drawing(page).evaluate((one) => one.scrollTo(0, 0));
    await expect.poll(() => placeOf(page)).toBe(0);
    const at = (by) => [
      {
        x: middle.x + (isTall ? 0 : by),
        y: middle.y + (isTall ? by : 0),
        id: 0,
      },
    ];
    await touch('touchStart', at(60));
    for (const by of [40, 20, 0, -20, -40, -60, -80])
      await touch('touchMove', at(by));
    await touch('touchEnd', []);
    await expect.poll(() => placeOf(page)).toBeGreaterThan(20);
    return;
  }
  // Playwright only has real fingers in Chromium. The others get the same events.
  const send = (names, far) =>
    drawing(page).evaluate(
      (one, [kinds, points]) => {
        for (const { x, y, id } of points) {
          for (const kind of kinds) {
            one.dispatchEvent(
              new PointerEvent(kind, {
                pointerId: id + 10,
                pointerType: 'touch',
                isPrimary: id === 0,
                clientX: x,
                clientY: y,
                bubbles: true,
                cancelable: true,
              }),
            );
          }
        }
        const [, touchKind] = kinds;
        const event = new Event(touchKind, { bubbles: true, cancelable: true });
        const touches = points.map(({ x, y, id }) => ({
          identifier: id,
          clientX: x,
          clientY: y,
          target: one,
        }));
        const isEnd = touchKind === 'touchend';
        Object.defineProperties(event, {
          touches: { value: isEnd ? [] : touches },
          targetTouches: { value: isEnd ? [] : touches },
          changedTouches: { value: touches },
        });
        one.dispatchEvent(event);
      },
      [names, apart(far)],
    );
  await send(['pointerdown', 'touchstart'], 40);
  for (const far of steps) await send(['pointermove', 'touchmove'], far);
  await send(['pointerup', 'touchend'], 120);
  await expectLonger(page, whole);
  // One finger is left to the browser, which scrolls the box in both directions.
  const allowed = await drawing(page).evaluate(
    (one) => getComputedStyle(one).touchAction,
  );
  expect(allowed).toMatch(/^(auto|pan-x pan-y|manipulation)$/);
});

for (const width of [1280, 390]) {
  test(`AC-30: at ${width}px the page never scrolls sideways, at any zoom`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 800 });
    await start(page, {
      layout: 'horizontal',
      lanes: [lane('l1', 'Office', 'no', 'green')],
      eras: [era('r1', 'x'.repeat(60), '1', '2027')],
      events: [
        event('x'.repeat(120), '1', '', { lane: 'l1' }),
        event('Now', 'March 14, 2027', 'March 20, 2027', { lane: 'l1' }),
        event('Far', '9999'),
      ],
    });
    for (const layout of LAYOUTS) {
      if (layout !== 'Horizontal') await chooseLayout(page, layout);
      expect(await extraWidth(page)).toBeLessThanOrEqual(0);
      const zoomIn = zoomButton(page, 'Zoom in');
      for (let left = 40; left > 0; left -= 1) {
        if (!(await zoomIn.isVisible()) || (await zoomIn.isDisabled())) break;
        await zoomIn.click();
        expect(await extraWidth(page)).toBeLessThanOrEqual(0);
      }
      // Also when someone tries.
      await page.evaluate(() => window.scrollTo(500, window.scrollY));
      expect(await page.evaluate(() => window.scrollX)).toBe(0);
    }
  });
}

test('AC-31: each era lies behind its events, with its name in view', async ({
  page,
}) => {
  await start(page, {
    layout: 'horizontal',
    lanes: [lane('l1', 'Office')],
    eras: [
      era('r1', 'Getting ready', 'January 2027', 'August 2027'),
      era('r2', 'The move', 'May 2027', 'December 2027', 'blue'),
    ],
    events: Array.from({ length: 12 }, (_, index) =>
      event(`Event ${index + 1}`, `${index + 1}/${index + 14}/2027`, '', {
        lane: 'l1',
      }),
    ).map((one, index) => ({
      ...one,
      // From January 14 to December 25, each on a day that has one reading.
      start: byDay([2027, index, 14 + index], 0),
    })),
  });
  const name = (words) => drawing(page).getByText(words, { exact: true });
  const expectInPaper = async (words) => {
    await expect(name(words).first()).toBeVisible();
    await expect(name(words).first()).toBeInViewport({ ratio: 0.9 });
  };
  // Nothing of an era may lie over a mark.
  const expectOnTop = async () => {
    const covered = await drawing(page).evaluate((box) => {
      const view = box.getBoundingClientRect();
      return [...box.querySelectorAll('[data-event]')]
        .map((one) => {
          const button = one.querySelector('button');
          const { left, top, width, height } = button.getBoundingClientRect();
          const [x, y] = [left + width / 2, top + height / 2];
          const isIn =
            x > view.left + 150 &&
            x < view.right - 5 &&
            y > view.top + 100 &&
            y < Math.min(view.bottom, window.innerHeight) - 5;
          const hit = document.elementFromPoint(x, y);
          return isIn && !one.contains(hit) ? one.dataset.event : '';
        })
        .filter(Boolean);
    });
    expect(covered).toEqual([]);
  };
  for (const layout of ['Horizontal', 'Swimlane']) {
    if (layout !== 'Horizontal') await chooseLayout(page, layout);
    await drawing(page).scrollIntoViewIfNeeded();
    await expectInPaper('Getting ready');
    if (!isPhone(page)) await expectInPaper('The move');
    await expectOnTop();
    if (isPhone(page)) continue;
    // Far into both of them the names are still there.
    for (let left = 4; left > 0; left -= 1) await press(page, 'Zoom in');
    const wanted = idOf(7);
    await drawing(page).evaluate((box) => box.scrollTo(0, 0));
    await expect
      .poll(async () => {
        const all = await fromMiddle(page, false);
        const far = all.find(({ id }) => id === wanted)?.far ?? 400;
        if (Math.abs(far) < 5) return true;
        await drawing(page).evaluate((box, by) => box.scrollBy(by, 0), far);
        return false;
      })
      .toBe(true);
    await expectInPaper('Getting ready');
    await expectInPaper('The move');
    await expectOnTop();
    await press(page, 'Fit to screen');
  }
  await chooseLayout(page, 'Vertical');
  await expect(name('Getting ready').first()).toBeVisible();
  await expect(name('The move').first()).toBeVisible();
});

const today = (page) => drawing(page).getByText('Today', { exact: true });
const goToToday = (page) =>
  page.getByRole('button', { name: 'Go to today', exact: true });
const inPaper = (page, locator) =>
  drawing(page).evaluate((box, one) => {
    if (!one) return false;
    const view = box.getBoundingClientRect();
    const at = one.getBoundingClientRect();
    return (
      at.left >= view.left &&
      at.right <= view.right + 1 &&
      at.top >= view.top &&
      at.bottom <= view.bottom + 1
    );
  }, locator);

test('AC-32: "Go to today" fits on the smallest phone', async ({ page }) => {
  test.skip(!isPhone(page), 'This is about a small screen');
  await page.clock.setFixedTime(new Date(2027, 5, 15, 12));
  await page.setViewportSize({ width: 320, height: 700 });
  await start(page, {
    events: Array.from({ length: 30 }, (_, index) =>
      event(`Step ${index}`, `${1980 + 2 * index}`),
    ),
  });
  await drawing(page).evaluate((box) => box.scrollTo(0, 0));
  await expect(goToToday(page)).toBeVisible();
  const wide = await page.evaluate(() => document.body.scrollWidth);
  expect(wide).toBeLessThanOrEqual(320);
  const { height } = await goToToday(page).boundingBox();
  expect(height).toBeLessThan(50);
});

test('AC-27: typing another date with the details open keeps every key', async ({
  page,
}) => {
  await start(page, {
    events: [event('Launch', '2001-08-15'), event('After', 'March 1, 2030')],
  });
  await marks(page).first().click();
  const box = page.getByRole('dialog', { name: 'Launch' });
  await expect(box).toBeVisible();
  const date = page.getByRole('textbox', { name: 'Start, event 1' });
  await date.click();
  await date.press('ControlOrMeta+A');
  await date.pressSequentially('March 14, 2027', { delay: 60 });
  await expect(date).toHaveValue('March 14, 2027');
  await expect(date).toBeFocused();
  await expect(box).toHaveCount(0);
});

test('AC-27: nothing of the drawing lies over the details', async ({
  page,
}) => {
  await start(page, {
    layout: isPhone(page) ? 'horizontal' : 'swimlane',
    lanes: [lane('l1', 'Office', 'no', 'green')],
    events: [
      event('First', '2020', '', { lane: 'l1' }),
      event('Launch', 'March 14, 2027', '', { lane: 'l1' }),
    ],
  });
  for (let index = 0; index < 2; index += 1) {
    await marks(page).nth(index).press('Enter');
    const box = page.getByRole('dialog', {
      name: ['First', 'Launch'][index],
    });
    await expect(box).toBeVisible();
    const covered = await box.evaluate((own) => {
      const style = document.createElement('style');
      style.textContent = '* { pointer-events: auto !important; }';
      document.head.append(style);
      const { left, top, right, bottom } = own.getBoundingClientRect();
      const over = [];
      for (let x = left + 12; x < right - 8; x += 20) {
        for (let y = top + 12; y < Math.min(bottom - 8, innerHeight); y += 12) {
          const [found] = document.elementsFromPoint(x, y);
          if (found && !own.contains(found) && found.closest('[data-paper]')) {
            over.push(`${x} ${y} ${found.textContent.slice(0, 20)}`);
          }
        }
      }
      style.remove();
      return over;
    });
    expect(covered).toEqual([]);
    await box.getByRole('button', { name: 'Close' }).click();
  }
});

test('AC-27: a menu lies over the details', async ({ page }) => {
  await start(page, {
    events: [event('Launch', 'March 14, 2027'), event('After', '2030')],
  });
  await marks(page).first().click();
  await expect(page.getByRole('dialog', { name: 'Launch' })).toBeVisible();
  await press(page, /^Layout: /);
  // A press fails when something lies over it.
  await page
    .getByRole('button', { name: /^Vertical/ })
    .click({ timeout: 5000 });
  await expect(page.locator('[data-layout="vertical"]')).toBeVisible();
});

test('AC-29: zooming on a phone keeps the event in the middle', async ({
  page,
}) => {
  test.skip(!isPhone(page), 'Wide screens keep the day under the middle');
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await start(page, {
    layout: 'horizontal',
    events: Array.from({ length: 60 }, (_, index) =>
      event(`Event ${index + 1}`, byDay([2000, 0, 1], index * 120)),
    ),
  });
  await drawing(page).evaluate((box) => box.scrollTo(0, 1500));
  const inMiddle = () =>
    drawing(page).evaluate((box) => {
      const view = box.getBoundingClientRect();
      const middle = view.top + view.height / 2;
      const far = (one) => {
        const at = one.getBoundingClientRect();
        return Math.abs(at.top + at.height / 2 - middle);
      };
      return [...box.querySelectorAll('[data-event] > button')].sort(
        (a, b) => far(a) - far(b),
      )[0].parentElement.dataset.event;
    });
  await expect.poll(inMiddle).toBeTruthy();
  await page.waitForTimeout(200);
  const before = await inMiddle();
  for (let left = 4; left > 0; left -= 1) {
    await press(page, 'Zoom in');
    await page.waitForTimeout(200);
  }
  expect(await inMiddle()).toBe(before);
  await press(page, 'Back to your timelines');
  await page.waitForTimeout(200);
  expect(errors).toEqual([]);
});

test('AC-27: the buttons stay in view under a long detail', async ({
  page,
}) => {
  await start(page, {
    events: [
      event('Launch', 'March 14, 2027', '', { detail: 'Long. '.repeat(160) }),
    ],
  });
  await marks(page).first().click();
  const box = page.getByRole('dialog', { name: 'Launch' });
  await expect(box).toBeVisible();
  const paper = await timeline(page).locator('[data-paper]').boundingBox();
  for (const name of ['Go to its row', 'Close']) {
    const own = await box.getByRole('button', { name }).boundingBox();
    expect(own.y + own.height).toBeLessThanOrEqual(paper.y + paper.height + 1);
  }
});

test('AC-32: today has a line, and "Go to today" goes there', async ({
  page,
}) => {
  await page.clock.setFixedTime(new Date(2027, 5, 15, 12));
  await start(page, {
    layout: 'horizontal',
    events: Array.from({ length: 37 }, (_, index) =>
      event(`Event ${index + 1}`, byDay([2026, 0, 1], index * 30)),
    ),
  });
  await expect(today(page)).toHaveCount(1);
  if (!isPhone(page)) {
    // The whole timeline is in view, and June 15 is between May 26 and June 25.
    await expect(goToToday(page)).toHaveCount(0);
    const all = await places(page);
    const x = (await today(page).boundingBox()).x;
    const from = (await drawing(page).boundingBox()).x;
    const at = (number) =>
      middleOf(all.find(({ id }) => id === idOf(number))) + from;
    // January 1, 2026 and 17 x 30 days is May 26, 2027.
    // June 15 is 20 of the 30 days after it. The word is beside its line.
    const line = at(18) + ((at(19) - at(18)) * 20) / 30;
    const { width } = await today(page).boundingBox();
    expect(line).toBeGreaterThan(x - 10);
    expect(line).toBeLessThan(x + width + 10);
  }
  for (let left = 4; left > 0; left -= 1) await press(page, 'Zoom in');
  await drawing(page).evaluate((box) => box.scrollTo(0, 0));
  await goToToday(page).click();
  await expect(goToToday(page)).toHaveCount(0);
  await expect
    .poll(async () => inPaper(page, await today(page).elementHandle()))
    .toBe(true);
  // Without the line, neither shows.
  await look(page, 'Show today');
  await expect(today(page)).toHaveCount(0);
  await expect(goToToday(page)).toHaveCount(0);
});

for (const [when, day] of [
  ['before the first date', new Date(2025, 11, 31, 12)],
  ['after the last date', new Date(2028, 0, 1, 12)],
]) {
  test(`AC-32: today ${when} shows nothing`, async ({ page }) => {
    await page.clock.setFixedTime(day);
    await start(page, {
      layout: 'horizontal',
      events: [
        event('One', 'January 1, 2026'),
        event('Two', 'June 1, 2026'),
        event('Three', 'December 31, 2027'),
      ],
    });
    for (const layout of LAYOUTS) {
      if (layout !== 'Horizontal') await chooseLayout(page, layout);
      await expect(marks(page)).toHaveCount(3);
      await expect(today(page)).toHaveCount(0);
      await expect(goToToday(page)).toHaveCount(0);
    }
  });
}

for (const [what, events] of [
  ['one event', [event('Alone', 'March 14, 2027')]],
  ['one event in a year', [event('Alone', '2027')]],
  [
    'all events on one day',
    ['Alone', 'Too', 'Three'].map((name) => event(name, 'March 14, 2027')),
  ],
]) {
  test(`AC-33: with ${what} it still draws, and fits`, async ({ page }) => {
    await start(page, { layout: 'horizontal', events });
    for (const layout of LAYOUTS) {
      if (layout !== 'Horizontal') await chooseLayout(page, layout);
      const expectDrawn = async () => {
        await expect(marks(page)).toHaveCount(events.length);
        const [first] = await places(page);
        for (const value of Object.values(first).slice(1)) {
          expect(Number.isFinite(value)).toBe(true);
        }
        expect(await inPaper(page, await mark(page, 1).elementHandle())).toBe(
          true,
        );
        // In horizontal a title can be left out for want of room, but not all of them.
        const titles = await titlesIn(page);
        if (layout === 'Horizontal') expect(titles).not.toEqual([]);
        else expect(titles).toHaveLength(events.length);
      };
      await expectDrawn();
      const fit = zoomButton(page, 'Fit to screen');
      if (await fit.isVisible()) {
        await fit.click();
        await expectDrawn();
        const isWhole = await drawing(page).evaluate(
          (box) => box.scrollWidth <= box.clientWidth + 1,
        );
        expect(isWhole).toBe(true);
      }
    }
  });
}

// The values of DESIGN.md, as a browser says them.
const rgb = (hex) =>
  `rgb(${[1, 3, 5].map((at) => Number.parseInt(hex.slice(at, at + 2), 16)).join(', ')})`;
const PAPERS = {
  Sage: '#fbfcf9',
  Ocean: '#f8fbfd',
  Plum: '#fcf9fc',
  Ember: '#fdfaf6',
  Slate: '#f9fafb',
  Night: '#1a1f27',
};
const barOf = (page, number) =>
  mark(page, number).evaluate((one) => {
    const { backgroundColor, borderTopColor } = getComputedStyle(one);
    return [backgroundColor, borderTopColor];
  });
const paperColor = (page) =>
  paper(page).evaluate((one) => getComputedStyle(one).backgroundColor);

test('AC-34: the drawing follows the theme and the colors, also after a refresh', async ({
  page,
}) => {
  await start(page, {
    layout: 'swimlane',
    lanes: [lane('l1', 'Office')],
    eras: [era('r1', 'Getting ready', '2027', '2028')],
    events: [
      event('One', '2027', 'March 2028', { lane: 'l1' }),
      event('Two', '2027', 'March 2028', { lane: 'l1' }),
      event('Three', '2027', 'March 2028'),
    ],
  });
  for (const [name, hex] of Object.entries(PAPERS)) {
    await look(page, name);
    await expect.poll(() => paperColor(page)).toBe(rgb(hex));
  }
  await look(page, 'Sage');
  const plain = ['#dcebdf', '#2f6b4a'].map(rgb);
  await expect.poll(() => barOf(page, 1)).toEqual(plain);

  await choice(page, 'Color, lane 1').selectOption({ label: 'Blue' });
  await choice(page, 'Color, event 2').selectOption({ label: 'Red' });
  await choice(page, 'Color, era 1').selectOption({ label: 'Orange' });
  const expectColors = async () => {
    await expect
      .poll(() => barOf(page, 1))
      .toEqual(['#d6e6f8', '#2563a8'].map(rgb));
    // Its own color goes before that of its lane.
    await expect
      .poll(() => barOf(page, 2))
      .toEqual(['#fadcde', '#b3323c'].map(rgb));
    await expect.poll(() => barOf(page, 3)).toEqual(plain);
    const strip = await drawing(page)
      .getByText('Getting ready', { exact: true })
      .first()
      .evaluate((one) => {
        const at = one.getBoundingClientRect();
        const style = document.createElement('style');
        style.textContent =
          '[data-paper] * { pointer-events: auto !important }';
        document.head.append(style);
        const under = document
          .elementsFromPoint(at.left + 5, at.top + at.height / 2)
          .map((other) => getComputedStyle(other).backgroundColor);
        style.remove();
        return under.find((color) => color !== 'rgba(0, 0, 0, 0)');
      });
    expect(strip).toBe(rgb('#fde0c8'));
    await expect(
      timeline(page)
        .getByRole('list', { name: 'Colors of the lanes' })
        .getByRole('listitem'),
    ).toHaveText(['Office']);
  };
  await drawing(page).scrollIntoViewIfNeeded();
  await expectColors();
  await tool.expectSaved(page, '"color":"orange"');
  await page.reload();
  await drawing(page).scrollIntoViewIfNeeded();
  await expectColors();

  await look(page, 'Night');
  await expect
    .poll(() => barOf(page, 1))
    .toEqual(['#21436b', '#82b5f0'].map(rgb));
  await tool.expectSaved(page, '"theme":"night"');
  await page.reload();
  await expect.poll(() => paperColor(page)).toBe(rgb(PAPERS.Night));
});

const COLORS = [
  '',
  'green',
  'blue',
  'purple',
  'red',
  'orange',
  'yellow',
  'brown',
  'gray',
];
// The contrast of every text on the paper with what is behind it, where it is under 4.5,
// and how many texts there were.
const contrasts = (page) =>
  paper(page).evaluate((sheetOfPaper) => {
    const style = document.createElement('style');
    // Every part has to be found under a point.
    style.textContent = '[data-paper] * { pointer-events: auto !important }';
    document.head.append(style);
    const parse = (color) => {
      const [r, g, b, a = 1] = color.match(/[\d.]+/g).map(Number);
      if (!color.startsWith('rgb')) throw new Error(`Can't read ${color}`);
      return [r, g, b, a];
    };
    const light = (parts) => {
      const [r, g, b] = parts.slice(0, 3).map((part) => {
        const share = part / 255;
        return share <= 0.04045
          ? share / 12.92
          : ((share + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const texts = [...sheetOfPaper.querySelectorAll('*')].filter((one) =>
      [...one.childNodes].some(
        (node) => node.nodeType === Node.TEXT_NODE && node.data.trim() !== '',
      ),
    );
    const low = [];
    let count = 0;
    for (const one of texts) {
      one.scrollIntoView({ block: 'center', inline: 'center' });
      const range = document.createRange();
      range.selectNodeContents(one);
      const [line] = range.getClientRects();
      const x = line.left + Math.min(4, line.width / 2);
      const y = line.top + line.height / 2;
      const under = document.elementsFromPoint(x, y);
      const from = under.indexOf(one);
      if (from === -1) continue; // Under the axis, while something else is over it.
      const back = under
        .slice(from)
        .map((other) => parse(getComputedStyle(other).backgroundColor))
        .find(([, , , a]) => a > 0);
      if (!back || back[3] < 1)
        throw new Error(`No color under ${one.textContent}`);
      const [a, b] = [light(parse(getComputedStyle(one).color)), light(back)];
      const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
      count += 1;
      if (ratio < 4.5) low.push(`${one.textContent}: ${ratio.toFixed(2)}`);
    }
    style.remove();
    return { low, count };
  });

for (const theme of Object.keys(PAPERS)) {
  test(`AC-35: text is readable on every color in ${theme}`, async ({
    page,
  }) => {
    await page.clock.setFixedTime(new Date(2030, 5, 15, 12));
    await start(page, {
      theme: theme.toLowerCase(),
      layout: 'swimlane',
      lanes: COLORS.map((color, index) =>
        lane(`l${index}`, `Lane ${color}`, 'no', color),
      ),
      eras: COLORS.map((color, index) =>
        era(`r${index}`, `Era ${color}`, '2026', '2035', color),
      ),
      events: COLORS.flatMap((color, index) => [
        event(`Bar ${color}`, '2027', '2034', {
          color,
          detail: 'Some detail',
        }),
        event(`In lane ${color}`, '2028', '2033', { lane: `l${index}` }),
        event(`Year ${color}`, '2029', '', { color }),
        event('', '2027', '2034', { color }),
      ]),
    });
    expect(await paperColor(page)).toBe(rgb(PAPERS[theme]));
    for (const layout of ['Swimlane', 'Horizontal', 'Vertical']) {
      if (layout !== 'Swimlane') await chooseLayout(page, layout);
      const { low, count } = await contrasts(page);
      expect(low).toEqual([]);
      // At least the eras and the lanes in the legend: 9 and 8. The others have more.
      expect(count).toBeGreaterThanOrEqual(layout === 'Horizontal' ? 17 : 44);
    }
  });
}

test('AC-36: lanes, eras and findings have words, not only a color', async ({
  page,
}) => {
  await start(page, {
    layout: 'swimlane',
    lanes: [
      lane('l1', 'Office', 'no', 'green'),
      lane('l2', 'IT', 'yes', 'red'),
    ],
    eras: [
      era('r1', 'Getting ready', '2026', '2026', 'green'),
      era('r2', 'The move', '2027', '2027', 'red'),
    ],
    events: [
      event('Plan', '2026', '', { lane: 'l1' }),
      event('Launch', 'March 2027', 'May 2026', { lane: 'l2' }),
      event('Party', 'June 2027'),
    ],
  });
  for (const layout of ['Swimlane', 'Vertical', 'Horizontal']) {
    if (layout !== 'Swimlane') await chooseLayout(page, layout);
    for (const words of ['Getting ready', 'The move']) {
      await expect(
        drawing(page).getByText(words, { exact: true }).first(),
      ).toBeVisible();
    }
    await expect(
      timeline(page)
        .getByRole('list', { name: 'Colors of the lanes' })
        .getByRole('listitem'),
    ).toHaveText(['Office', 'IT']);
    // In horizontal the lane of an event is in its details.
    if (layout === 'Horizontal') continue;
    for (const words of ['Office', 'IT']) {
      await expect(
        drawing(page).getByText(words, { exact: true }).first(),
      ).toBeVisible();
    }
  }
  await mark(page, 2).click();
  await expect(details(page)).toContainText('Lane: IT');
  await page.keyboard.press('Escape');
  await expect(
    page.getByRole('button', { name: 'Event 2, something found', exact: true }),
  ).toBeVisible();
  await expectCallout(
    page,
    '"Launch" ends in May 2026, before it starts in March 2027.',
  );
});

test('AC-37: a refresh keeps the work and the open timeline', ({ page }) =>
  check.refresh(page));

test('AC-38: a failed save says so and keeps the work', ({ page }) =>
  check.failedSave(page));

test('AC-39: in two tabs, either version can be kept', ({ page }) =>
  check.twoTabs(page));

test('AC-40: work that cannot be read is kept until "Start again"', ({
  page,
}) => check.damaged(page));

test('AC-41: a timeline is copied as Markdown', ({ page }) =>
  check.markdown(page));

test('AC-41: one without events says so in Markdown', async ({ page }) => {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await start(page, { events: [] });
  const text = await copied(page, 'Copy as Markdown');
  expect(text).toMatch(/^## Mine\n/);
  expect(text).toContain('No events yet.');
  expect(text).not.toContain('### Lanes');
  expect(text).not.toContain('### Eras');
});

test('AC-42: the CSV has a row for each event, lane and era', ({ page }) =>
  check.csv(page));

test('AC-43: a comma, a quote and a formula stay text in the CSV', ({ page }) =>
  check.csvCell(page));

test('AC-43: a date has an apostrophe in the CSV, so Excel leaves it alone', async ({
  page,
}) => {
  await start(page, {
    events: [
      event('One', 'March 2027', '2027-03-14'),
      event('+1', '-44', '@noon', { detail: "=1+1, 'twas", why: '-5' }),
    ],
  });
  const { text } = await download(page, 'Download CSV');
  const [, one, two] = text.split('\r\n');
  expect(one).toContain(",One,'March 2027,'2027-03-14,");
  expect(two).toContain(",'+1,'-44,'@noon,,\"'=1+1, 'twas\",,'-5,");
});

test('AC-44: a restore asks first, and cancelling changes nothing', ({
  page,
}) => check.restore(page));

test('AC-45: a file that is not a backup changes nothing', ({ page }) =>
  check.badBackup(page));

test('AC-46: an exported CSV comes back with nothing lost', ({ page }) =>
  check.csvBack(page));

// Everything that a timeline can have, twice, with names that are the same.
const FULL = ['The same', 'The same', 'Empty'].map((title, index) => ({
  title,
  layout: LAYOUTS[index].toLowerCase(),
  theme: ['night', 'ocean', 'plum'][index],
  today: index === 0 ? 'no' : 'yes',
  lanes:
    index === 2
      ? []
      : [
          lane(`a${index}`, 'Team, "A"', 'yes', 'green'),
          lane(`b${index}`, 'Team, "A"', 'no', 'gray'),
        ],
  eras:
    index === 2
      ? []
      : [
          era(`c${index}`, 'Era', '2026', 'March 2027', 'red'),
          era(`d${index}`, 'Era', '2026', '3/14/2028'),
        ],
  rows:
    index === 2
      ? []
      : [
          event('=SUM(A1), "all"', 'March 14, 2027', 'April 2027', {
            lane: `b${index}`,
            detail: "'quoted' Café 🎉; +1",
            color: 'yellow',
            why: '-5',
          }),
          event('@home', '3/4/2027', '', { lane: `a${index}` }),
          event('Later', 'soon', '2027'),
        ],
}));

test('AC-46: lanes and eras with the same name, and two with the same title, come back', async ({
  page,
}) => {
  await tool.start(page, FULL);
  await tool.expectSaved(page, '"selectedId":"i0"');
  const before = await tool.savedWork(page);
  const { text } = await download(page, 'Download CSV');
  await tool.empty(page);
  await tool.openImport(page);
  await chooseCsv(page, text);
  await expect(cannotAdd(page)).toHaveCount(0);
  await press(page, 'Add 3 timelines');
  await tool.expectSaved(page, 'SUM(A1)');
  expect(await tool.savedWork(page)).toEqual(before);
});

test('AC-47: copied Markdown can be pasted in', ({ page }) =>
  check.markdownBack(page));

test('AC-48: an import adds to the end, and Undo takes it all back', ({
  page,
}) => check.importAdds(page));

test('AC-49: cancelling adds nothing', ({ page }) => check.cancelImport(page));

test('AC-50: a file that cannot be used says why and adds nothing', ({
  page,
}) => check.wrongFile(page));

test('AC-51: one with a problem is named, and the good one is offered', ({
  page,
}) => check.oneBad(page));

test('AC-52: a file saved by Excel, in another order, is read correctly', async ({
  page,
}) => {
  await page.goto(tool.path);
  await tool.openImport(page);
  const text =
    'start;EVENT;Row;TIMELINE;lane\r\n3/14/2027;"Café\ntwo";event 1;Señor;Büro\r\n;Büro;lane 1;Señor;\r\n';
  await chooseCsv(page, Buffer.from(text, 'latin1'));
  await press(page, 'Add 1 timeline');
  await expect(tool.title(page)).toHaveValue('Señor');
  await expect(tool.cell(page, 1)).toHaveValue('Café two');
  await expect(cell(page, 'Start', 1)).toHaveValue('3/14/2027');
  await expect(field(page, 'Lane, lane 1')).toHaveValue('Büro');
  await expect(mark(page, 1)).toHaveCount(0);
  await expect(marks(page)).toHaveAccessibleName(/^Café two, March 14, 2027/);
});

test('AC-53: text with no column of its own is not lost silently', async ({
  page,
}) => {
  await page.goto(tool.path);
  await tool.openImport(page);
  await chooseCsv(
    page,
    'timeline,row,event\nOne,event 1,a, b\nTwo,event 1,c\n',
  );
  await expect(cannotAdd(page)).toHaveText([
    'OneRow 2 has text after its last column. Put quotes around a text with a comma in it.',
  ]);
  await expect(canAdd(page)).toHaveText([/^Two/]);
  await press(page, 'Choose something else');
  await chooseCsv(page, 'timeline,,row,event,owner\nOne,lost,event 1,a,Ann\n');
  const panel = region(page, 'Import timelines');
  await expect(panel).toContainText(
    'There is text under a column with no heading. It will not be imported.',
  );
  await expect(panel).toContainText('This column was not used: owner.');
  await press(page, 'Add 1 timeline');
  await tool.expectSaved(page, '"name":"a"');
  expect(await tool.savedText(page)).not.toMatch(/lost|Ann/);
});

test('AC-53: a note in pasted text is named', ({ page }) =>
  check.strayNote(page));

test('AC-54: Undo of an import goes away once an imported timeline is changed', ({
  page,
}) => check.undoGone(page));

// R20 has the names of the parts of a file from Chronos, but not how a date, a photo or
// an era is written in its JSON. What is used here for those is what the tool reads.
async function chooseFile(page, name, mimeType, content) {
  await page.goto(tool.path);
  await tool.openImport(page);
  const [chooser] = await Promise.all([
    page.waitForEvent('filechooser'),
    press(page, 'Choose a file'),
  ]);
  await chooser.setFiles({ name, mimeType, buffer: Buffer.from(content) });
}
const chooseJson = (page, data) =>
  chooseFile(page, 'chronos.json', 'application/json', JSON.stringify(data));
const fromChronos = (parts) => ({
  chronosExport: true,
  timeline: {
    title: 'Old story',
    orientation: 'swimlane',
    events: [],
    ...parts,
  },
});

test('AC-55: a JSON file from Chronos comes in with its lanes, eras and colors', async ({
  page,
}) => {
  await chooseJson(
    page,
    fromChronos({
      events: [
        {
          title: 'Sign the lease',
          startDate: '2027-03-14',
          swimlane: 'Office',
          description: '<p><b>Ten</b> years</p>',
          color: '#b3323c',
        },
        {
          title: 'Move the servers',
          startDate: '2027-07-30',
          endDate: '2027-08-01',
          swimlane: 'IT',
        },
        { title: 'Party', startDate: '2027-09-00', swimlane: 'Office' },
        { title: 'Next', startDate: '2028-00-00' },
      ],
      colors: {
        eras: [
          {
            label: 'Getting ready',
            startDate: '2027-03-01',
            endDate: '2027-12-31',
            color: '#2563a8',
          },
          { label: 'After', startDate: '2028-00-00', endDate: '2029-00-00' },
        ],
      },
    }),
  );
  await expect(canAdd(page)).toHaveText([
    /^Old story.*4 events, 2 lanes, 2 eras/,
  ]);
  await press(page, 'Add 1 timeline');
  await expect(tool.title(page)).toHaveValue('Old story');
  const [one] = await tool.savedWork(page);
  expect(one.layout).toBe('swimlane');
  expect(one.lanes.map(({ name }) => name)).toEqual(['Office', 'IT']);
  expect(
    one.events.map((row) => [
      row.name,
      row.start,
      row.end,
      row.lane,
      row.detail,
      row.color,
    ]),
  ).toEqual([
    ['Sign the lease', 'March 14, 2027', '', 'lanes 1', 'Ten years', 'red'],
    ['Move the servers', 'July 30, 2027', 'August 1, 2027', 'lanes 2', '', ''],
    ['Party', 'September 2027', '', 'lanes 1', '', ''],
    ['Next', '2028', '', '', '', ''],
  ]);
  expect(
    one.eras.map((row) => [row.name, row.start, row.end, row.color]),
  ).toEqual([
    ['Getting ready', 'March 1, 2027', 'December 31, 2027', 'blue'],
    ['After', '2028', '2029', ''],
  ]);
});

test('AC-55: a layout of Chronos that is not here becomes the one in R20', async ({
  page,
}) => {
  for (const [given, wanted] of [
    ['horizontal', 'horizontal'],
    ['vertical', 'vertical'],
    ['newspaper', 'horizontal'],
    ['filmstrip', 'horizontal'],
    ['tree', 'horizontal'],
    ['zigzag', 'zigzag'],
    ['storyline', 'storyline'],
    ['spine', 'spine'],
  ]) {
    await chooseJson(
      page,
      fromChronos({
        orientation: given,
        events: [{ title: 'One', startDate: '2027-03-14' }],
      }),
    );
    await press(page, 'Add 1 timeline');
    await expect(drawing(page)).toHaveAttribute('data-layout', wanted);
    await tool.empty(page);
  }
});

test('AC-55: with more than 10 lanes it is not imported, and says so', async ({
  page,
}) => {
  await chooseJson(
    page,
    fromChronos({
      events: Array.from({ length: 11 }, (_, index) => ({
        title: `Event ${index + 1}`,
        startDate: '2027-03-14',
        swimlane: `Lane ${index + 1}`,
      })),
    }),
  );
  await expect(cannotAdd(page)).toHaveText([/^Old story.*11 lanes.*10/]);
  await expect(canAdd(page)).toHaveCount(0);
});

const CHRONOS_CSV =
  'title,startYear,startMonth,startDay,startEra,endYear,endMonth,endDay,endEra,description,category,color,tags,videoUrl';

test('AC-56: a CSV file from Chronos comes in with its dates', async ({
  page,
}) => {
  const read = async () => {
    await press(page, 'Add 1 timeline');
    await expect(tool.title(page)).toHaveValue('Timeline from Chronos');
    const [{ events }] = await tool.savedWork(page);
    await tool.empty(page);
    return events.map((one) => [one.name, one.start, one.end, one.detail]);
  };
  await chooseFile(
    page,
    'chronos.csv',
    'text/csv',
    `${CHRONOS_CSV}\nOne,2020,3,4,AD,2020,3,9,AD,"Hello, all",,,,\nTwo,2021,,,AD,,,,,,,,,\nThree,2021,6,,AD,2022,,,AD,,,,,\n`,
  );
  await expect(canAdd(page)).toHaveText([/^Timeline from Chronos/]);
  expect(await read()).toEqual([
    ['One', 'March 4, 2020', 'March 9, 2020', 'Hello, all'],
    ['Two', '2021', '', ''],
    ['Three', 'June 2021', '2022', ''],
  ]);
  await chooseFile(
    page,
    'template.csv',
    'text/csv',
    'title,startDate,endDate,description\nOne,2020-03-04,2020-03-09,Hello\n',
  );
  expect(await read()).toEqual([
    ['One', 'March 4, 2020', 'March 9, 2020', 'Hello'],
  ]);
});

test('AC-57: the preview names what is left out or cut', async ({ page }) => {
  await chooseJson(
    page,
    fromChronos({
      orientation: 'map',
      events: [
        {
          title: 'With photos',
          startDate: '2027-03-14',
          photos: ['data:image/png;base64,AAAA'],
          location: 'Paris',
        },
        {
          title: 'Too long',
          startDate: '2027-03-15',
          description: 'y'.repeat(1001),
        },
        {
          title: 'Just fits',
          startDate: '2027-03-16',
          description: 'z'.repeat(1000),
        },
        { title: 'No date' },
      ],
    }),
  );
  const line = (words) =>
    canAdd(page).filter({ hasText: words }).filter({ hasNotText: 'Old story' });
  await expect(line('Photos')).toContainText('1 event: "With photos"');
  await expect(line('Places')).toContainText('1 event: "With photos"');
  await expect(line('cut at 1,000 characters')).toContainText(
    '1 event: "Too long"',
  );
  await expect(line('without a date')).toContainText('1 event: "No date"');
  expect(await tool.savedText(page)).not.toContain('Too long');
  await press(page, 'Add 1 timeline');
  const [{ layout, events }] = await tool.savedWork(page);
  expect(layout).toBe('horizontal');
  expect(events.map(({ name }) => name)).toEqual([
    'With photos',
    'Too long',
    'Just fits',
  ]);
  expect(events[1].detail).toBe('y'.repeat(1000));
  expect(await tool.savedText(page)).not.toMatch(/base64|Paris/);
});

test('AC-57: events before the year 1 are left out by name', async ({
  page,
}) => {
  await chooseFile(
    page,
    'chronos.csv',
    'text/csv',
    `${CHRONOS_CSV}\nOne,2020,3,4,AD,,,,,,,,,\nCaesar,44,3,15,BC,,,,,,,,,\n`,
  );
  await expect(region(page, 'Import timelines')).toContainText(
    /before the year 1: 1 event: "Caesar"/,
  );
  await press(page, 'Add 1 timeline');
  const [{ events }] = await tool.savedWork(page);
  expect(events.map(({ name }) => name)).toEqual(['One']);
});

test('AC-58: the file of a whole Chronos account is refused, and nothing of it shows', async ({
  page,
}) => {
  // The spec doesn't say how that file looks, so the exact words aren't checked here.
  await chooseJson(page, {
    chronosExport: true,
    user: { name: 'Secret Ann', email: 'secret@example.com' },
    timelines: [
      fromChronos({
        title: 'Secret story',
        events: [{ title: 'Secret day', startDate: '2027-03-14' }],
      }).timeline,
    ],
  });
  await expect(alert(page)).toBeVisible();
  await expect(canAdd(page)).toHaveCount(0);
  await expect(page.getByRole('main')).not.toContainText(/secret/i);
  const stored = await page.evaluate(() => JSON.stringify({ ...localStorage }));
  expect(stored).not.toMatch(/secret/i);
});

test('AC-59: the copy and the skill hold the same text', ({ page }) =>
  check.copySkill(page));

test('AC-60: none of my text is in the instructions', ({ page }) =>
  check.noWorkInSkill(page));

test('AC-61: the instructions pasted into Import give one ready timeline', ({
  page,
}) => check.skillExample(page));

test('AC-62: the instructions say to keep dates exact, what to flag, and to ask', ({
  page,
}) => check.skillRules(page));

test('AC-63: a blocked copy says so and selects the text', ({ page }) =>
  check.blockedCopy(page));

test('AC-64: the zip holds one folder with a skill agents accept', ({ page }) =>
  check.zip(page));

test('AC-65: Tab reaches everything in the editor, in order, with a ring', async ({
  page,
}) => {
  test.slow(); // About 90 stops, there and back.
  await page.clock.setFixedTime(new Date(2020, 0, 1, 12));
  await tool.startGood(page);
  await tool.expectSaved(page, 'Office move');
  await page.reload();
  await expect(tool.title(page)).toBeVisible();
  const row = (labels, name) => [
    ...labels.map((label) => `${label}, ${name}`),
    `Delete ${name}`,
  ];
  const adds = (one, many) => [`Add ${one}`, `Add several at once, ${many}`];
  const stops = await unfoldRows(page, [
    'The timeline',
    // On a phone the swimlane has no zoom.
    ...(isPhone(page) ? [] : ['Zoom out', 'Zoom in', 'Fit to screen']),
    'Layout: Swimlane',
    'Look',
    'The drawing',
    'Sign the lease, March 14, 2027',
    ...[1, 2, 3].flatMap((number) =>
      row(
        ['Event', 'Start', 'End', 'Lane', 'Detail', 'Color', 'Keep it because'],
        `event ${number}`,
      ),
    ),
    ...adds('an event', 'events'),
    ...[1, 2].flatMap((number) =>
      row(['Lane', 'One thing at a time', 'Color'], `lane ${number}`),
    ),
    ...adds('a lane', 'lanes'),
    ...[1, 2].flatMap((number) =>
      row(['Era', 'Start', 'End', 'Color'], `era ${number}`),
    ),
    ...adds('an era', 'eras'),
  ]);
  const names = [
    ...itemStops(page, 'timeline', 'timelines', ['Office moveReady']),
    'Name of the timeline',
    'Export',
    'More for this timeline',
    ...stops,
    'Like this tool? Here are the agentic instructions.',
    'Read the guide',
  ];
  // The ring on the paper has a color of its own, so this only asks for one.
  const expectStop = async (name) => {
    await expect
      .poll(async () => (await readFocus(page))?.name, { message: name })
      .toBe(name);
    const { ring } = await readFocus(page);
    expect(ring, name).not.toBe('none');
  };
  await goToTop(page);
  for (const name of names) {
    await pressTab(page);
    await expectStop(name);
  }
  for (const name of names.slice(0, -1).reverse()) {
    await pressTab(page, 'Shift+Tab');
    await expectStop(name);
  }
  await page.getByRole('link', { name: 'Read the guide' }).focus();
  await expectPageEnd(page);

  await expectMenu(page, 'Export', [
    'Copy as Markdown',
    'Download CSV',
    ...FROM_MENU,
  ]);
  await expectMenu(page, 'More for this timeline', [
    'Duplicate timeline',
    'Delete timeline',
  ]);
  // The one that is on gets the focus first, so the first one is on here.
  await chooseLayout(page, 'Horizontal');
  await expectMenu(page, 'Layout: Horizontal', LAYOUTS);
  await expectMenu(page, 'Look', [...Object.keys(PAPERS), 'Show today']);
});

test('AC-65: the arrow keys reach every event, and Enter opens it', async ({
  page,
}) => {
  await start(page, { ...MIXED, layout: 'horizontal' });
  const { keyboard } = page;
  // Tab goes to the first one in view, so the drawing has to be in its place.
  await expect(mark(page, 4)).toHaveAttribute('tabindex', '0');
  await drawing(page).focus();
  await keyboard.press('Tab');
  // In order of time: 4, 2, 6, 1, 5.
  for (const number of [4, 2, 6, 1, 5]) {
    await expect(mark(page, number)).toBeFocused();
    await keyboard.press('ArrowRight');
  }
  await keyboard.press('Home');
  await expect(mark(page, 4)).toBeFocused();
  await keyboard.press('ArrowDown');
  await expect(mark(page, 2)).toBeFocused();
  await keyboard.press('ArrowLeft');
  await expect(mark(page, 4)).toBeFocused();
  await keyboard.press('End');
  await expect(mark(page, 5)).toBeFocused();
  await keyboard.press('Enter');
  await expect(details(page)).toBeFocused();
  await expect(details(page)).toContainText('Fifth');
  await keyboard.press('Tab');
  await expect(
    details(page).getByRole('button', { name: 'Go to its row', exact: true }),
  ).toBeFocused();
  await keyboard.press('Enter');
  await expect(cell(page, 'Event', 5)).toBeFocused();
});

test('AC-65: the question about a date is answered by keyboard', async ({
  page,
}) => {
  await start(page, { events: [event('Launch', '3/4/2027')] });
  await page
    .getByRole('button', { name: 'March 4, 2027', exact: true })
    .focus();
  await page.keyboard.press('Enter');
  await expect(cell(page, 'Start', 1)).toHaveValue('March 4, 2027');
});

test('AC-65: a timeline is made, copied and deleted by keyboard alone', ({
  page,
}) => check.keyboard(page));

test('AC-66: the page does not scroll sideways, also with long words', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await check.narrow(page);
});

test('AC-66: every layout can be read with texts at their limit', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await start(page, {
    layout: 'horizontal',
    lanes: [lane('l1', 'l'.repeat(60), 'no', 'green')],
    eras: [era('r1', 'r'.repeat(60), '2027', '2028')],
    events: ['a', 'b'].map((letter, index) =>
      event(letter.repeat(120), `March ${14 + index}, 2027`, '', {
        lane: 'l1',
        detail: 'd'.repeat(1000),
        why: 'w'.repeat(200),
      }),
    ),
  });
  for (const layout of LAYOUTS) {
    if (layout !== 'Horizontal') await chooseLayout(page, layout);
    const titles = await titlesIn(page);
    expect(titles.map(({ text }) => text)).toEqual([
      'a'.repeat(120),
      'b'.repeat(120),
    ]);
    await expectReadable(page, titles);
    expect(overlaps(titles)).toEqual([]);
    expect(await extraWidth(page)).toBeLessThanOrEqual(0);
    // Nothing in the drawing needs a scroll to the side.
    expect(
      await drawing(page).evaluate((box) => box.scrollWidth - box.clientWidth),
    ).toBeLessThanOrEqual(0);
  }
  await chooseLayout(page, 'Horizontal');
  await mark(page, 1).click();
  await expect(details(page)).toContainText('d'.repeat(1000));
  expect(
    await details(page).evaluate((box) => box.scrollWidth - box.clientWidth),
  ).toBeLessThanOrEqual(0);
  expect(await extraWidth(page)).toBeLessThanOrEqual(0);
});

test('AC-67: the samples show every status', ({ page }) => check.samples(page));

test('AC-68: changing a sample leaves my own timelines alone', ({ page }) =>
  check.ownApart(page));

// Given events, when I choose zigzag, storyline or spine, then each event with a date is in it once, in order of time.
for (const layout of STORIES) {
  test(`AC-69: ${layout} has each event with a date once, in order of time`, async ({
    page,
  }) => {
    await start(page, {
      ...DETAILED,
      events: [
        ...DETAILED.events,
        event('Hire someone'),
        event('Sign the lease', 'January 5, 2027'),
        event('Look back', '2028'),
      ],
    });
    await chooseLayout(page, layout);
    await expect(marks(page)).toHaveCount(4);
    // Sign the lease, Plan, Move the servers, Look back.
    const all = (await places(page)).toSorted((a, b) => a.top - b.top);
    expect(all.map(({ id }) => id)).toEqual([4, 1, 2, 5].map(idOf));
    const titles = await titlesIn(page);
    await expectReadable(page, titles);
    expect(overlaps(titles)).toEqual([]);
    expect(await extraWidth(page)).toBeLessThanOrEqual(0);
    for (const words of ['Getting ready', 'Over a weekend, so nobody']) {
      await expect(drawing(page).getByText(words).first()).toBeVisible();
    }
    await expect(
      timeline(page).getByText('In order of time, not to scale.'),
    ).toBeVisible();
    await expect(
      page.getByRole('button', { name: 'Zoom in', exact: true }),
    ).toHaveCount(0);
    await mark(page, 2).click();
    await expect(cell(page, 'Event', 2)).toBeFocused();
  });
}

// Given I go through all six layouts and back, then the events, colors, zoom and place are as they were.
test('AC-70: through all six layouts and back, everything is as it was', async ({
  page,
}) => {
  await start(page, {
    layout: 'horizontal',
    lanes: [lane('l1', 'Office', 'no', 'purple')],
    events: Array.from({ length: 40 }, (_, index) =>
      event(`Event ${index + 1}`, byDay([2027, 0, 1], index * 10), '', {
        lane: index % 2 ? 'l1' : '',
        color: index % 5 ? '' : 'red',
        detail: 'A line of detail that takes some room.',
      }),
    ),
  });
  const zoom = page.getByRole('button', { name: 'Zoom in', exact: true });
  for (let left = 3; left > 0; left -= 1) await zoom.click();
  const saved = () =>
    page.evaluate(() => {
      const { timelines } = JSON.parse(
        localStorage.getItem('aw:timeline-builder:v1'),
      );
      const [{ events, lanes, eras, theme }] = timelines;
      return JSON.stringify({ events, lanes, eras, theme });
    });
  const colors = () =>
    marks(page).evaluateAll((all) =>
      Object.fromEntries(
        all.map((one) => [
          one.parentElement.dataset.event,
          getComputedStyle(one).borderTopColor,
        ]),
      ),
    );
  const was = {
    work: await saved(),
    colors: await colors(),
    long: await lengthOf(page),
    place: await placeOf(page),
  };
  const [{ id }] = await fromMiddle(page, isPhone(page));
  const list = [...LAYOUTS.slice(1), 'Horizontal'];
  for (const layout of list) {
    await chooseLayout(page, layout);
    // The event in the middle stays in the middle.
    await expect
      .poll(async () => {
        const all = await fromMiddle(page, isDown(page, layout));
        const one = all.find((other) => other.id === id);
        return one !== undefined && Math.abs(one.far) < 170;
      }, layout)
      .toBe(true);
    const now = await colors();
    for (const [key, color] of Object.entries(was.colors)) {
      if (now[key]) expect(now[key], `${layout} ${key}`).toBe(color);
    }
  }
  expect(await saved()).toBe(was.work);
  expectNear(await lengthOf(page), was.long, 2);
  expectNear(await placeOf(page), was.place, 40);
});

// Given no eras, or events outside every era, then storyline still shows every event.
const THREE = [
  event('Before it', 'January 5, 2027'),
  event('In it', 'March 1, 2027'),
  event('After it', 'June 1, 2027'),
];
test('AC-71: storyline shows every event without eras', async ({ page }) => {
  await start(page, { layout: 'storyline', events: THREE });
  await expect(marks(page)).toHaveCount(3);
});
test('AC-71: storyline shows events outside every era in their place', async ({
  page,
}) => {
  await start(page, {
    layout: 'storyline',
    events: THREE,
    eras: [
      era('r1', 'Moving', 'February 2027', 'April 2027'),
      era('r2', 'Later', '2030', '2031'),
    ],
  });
  await expect(marks(page)).toHaveCount(3);
  const all = await places(page);
  const top = (number) => all.find(({ id }) => id === idOf(number)).top;
  const eraTop = async (name) => {
    const { y } = await drawing(page)
      .getByText(name, { exact: true })
      .boundingBox();
    const scrolled = await drawing(page).evaluate((box) => box.scrollTop);
    return y - (await drawing(page).boundingBox()).y + scrolled;
  };
  const down = [top(1), await eraTop('Moving'), top(2) + 20, top(3)];
  expect(down).toEqual(down.toSorted((a, b) => a - b));
  expect(await eraTop('Later')).toBeGreaterThan(top(3));
});

// The downloads.
const FROM_MENU = ['Download picture', 'Download web page', 'Download slides'];
const HEADINGS = {
  'Download picture': 'Download a picture',
  'Download web page': 'Download a web page',
  'Download slides': 'Download slides',
};
async function openDownload(page, name) {
  await page.getByRole('button', { name: 'Export', exact: true }).click();
  await page.getByRole('button', { name, exact: true }).click();
  const box = region(page, HEADINGS[name]);
  await expect(box).toBeVisible();
  return box;
}
async function saved(page, name) {
  const [file] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('main').getByRole('button', { name }).click(),
  ]);
  const bytes = await readFile(await file.path());
  return { name: file.suggestedFilename(), bytes };
}
// The width and height in a PNG, after its first 16 bytes.
const sizeOf = (bytes) => {
  expect(bytes.subarray(1, 4).toString()).toBe('PNG');
  return [bytes.readUInt32BE(16), bytes.readUInt32BE(20)];
};
// The files in a zip that isn't compressed: [{ name, bytes }].
function filesIn(zip) {
  const files = [];
  let at = 0;
  while (zip.readUInt32LE(at) === 0x04034b50) {
    const [size, long, more] = [
      zip.readUInt32LE(at + 18),
      zip.readUInt16LE(at + 26),
      zip.readUInt16LE(at + 28),
    ];
    const from = at + 30 + long + more;
    files.push({
      name: zip.subarray(at + 30, at + 30 + long).toString(),
      bytes: zip.subarray(from, from + size),
    });
    at = from + size;
  }
  return files;
}
// Remembers every text that is drawn in a picture.
const watchText = (page) =>
  page.addInitScript(() => {
    window.drawn = [];
    const own = CanvasRenderingContext2D.prototype.fillText;
    CanvasRenderingContext2D.prototype.fillText = function (text, ...rest) {
      window.drawn.push({ text, font: this.font });
      return own.call(this, text, ...rest);
    };
  });
const drawnIn = (page) => page.evaluate(() => window.drawn);
const SECRETS = {
  events: [
    event('Open', 'March 14, 2027', '', { detail: 'With cake' }),
    event('Party', 'March 2027', '2028', { why: 'Secret reason' }),
    event('Secret plan'),
    event('Close', '2029', '', { why: 'Secret reason' }),
    // It is found twice, and it ends before it starts.
    event('Close', '2029', '2028'),
  ],
};
const withOther = (page) =>
  tool.start(page, [
    { title: 'Mine', rows: SECRETS.events, layout: 'vertical' },
    { title: 'Secret other', rows: [event('Secret day', '2027')] },
  ]);

// Given a timeline, when I download a picture of what is on screen or of all of it, then I get a PNG at least 1,920 pixels wide with the title on top.
for (const layout of ['horizontal', 'swimlane', 'vertical', 'storyline']) {
  test(`AC-72: a picture of ${layout}, of what is on screen and of all of it`, async ({
    page,
  }) => {
    await watchText(page);
    await start(page, { ...DETAILED, layout });
    for (const what of ['What is on screen', 'The whole timeline']) {
      const box = await openDownload(page, 'Download picture');
      await expect(box).toBeFocused();
      await box.getByLabel(what).check();
      await expect(box.getByRole('img')).toBeVisible();
      await page.evaluate(() => {
        window.drawn = [];
      });
      const { name, bytes } = await saved(page, 'Download picture');
      expect(name).toBe('Mine.png');
      const [wide, tall] = sizeOf(bytes);
      expect(wide).toBeGreaterThanOrEqual(1920);
      expect(wide * tall).toBeLessThanOrEqual(16_000_000);
      const drawn = (await drawnIn(page)).map(({ text }) => text);
      expect(drawn[0]).toBe('Mine');
      expect(drawn.join(' ')).toContain('Move the servers');
      await expect(
        page.getByRole('button', { name: 'Export', exact: true }),
      ).toBeFocused();
    }
  });
}
test('AC-72: the picture is of the part and the zoom on screen', async ({
  page,
}) => {
  test.skip(isPhone(page), 'A phone shows one long column.');
  await watchText(page);
  await start(page, {
    layout: 'horizontal',
    events: [event('First', '2001'), event('Last', '2040')],
  });
  const zoom = page.getByRole('button', { name: 'Zoom in', exact: true });
  for (let left = 4; left > 0; left -= 1) await zoom.click();
  await drawing(page).focus();
  await page.keyboard.press('End');
  const box = await openDownload(page, 'Download picture');
  await expect(box).toContainText('1 event is outside it.');
  await saved(page, 'Download picture');
  const texts = (await drawnIn(page)).map(({ text }) => text);
  expect(texts).toContain('Last');
  expect(texts).not.toContain('First');
  await expect(box).toHaveCount(0);
});
test('AC-72: "Cancel" and Escape go back to the timeline', async ({ page }) => {
  await start(page, DETAILED);
  for (const name of FROM_MENU) {
    const box = await openDownload(page, name);
    expect(await extraWidth(page)).toBeLessThanOrEqual(0);
    if (name === 'Download slides') await page.keyboard.press('Escape');
    else await box.getByRole('button', { name: 'Cancel' }).click();
    await expect(timeline(page)).toBeVisible();
    await expect(
      page.getByRole('button', { name: 'Export', exact: true }),
    ).toBeFocused();
  }
});
test('AC-72: without a date there is nothing to download', async ({ page }) => {
  await start(page, { events: [event('Some day')] });
  await page.getByRole('button', { name: 'Export', exact: true }).click();
  await expect(
    page.getByRole('button', { name: 'Download CSV', exact: true }),
  ).toBeVisible();
  for (const name of FROM_MENU) {
    await expect(page.getByRole('button', { name, exact: true })).toHaveCount(
      0,
    );
  }
});

test('AC-72: all of it is at the zoom on screen, or too long to be sharp', async ({
  page,
}) => {
  test.skip(isPhone(page), 'Without zoom.');
  await start(page, {
    layout: 'horizontal',
    events: [event('First', '1990'), event('Last', '2029')],
  });
  const zoom = page.getByRole('button', { name: 'Zoom in', exact: true });
  for (let left = 9; left > 0; left -= 1) await zoom.click();
  const box = await openDownload(page, 'Download picture');
  await box.getByLabel('The whole timeline').check();
  await expect(
    box.getByText(
      'The whole timeline is too long for one sharp picture at this zoom. Zoom out, or download the web page.',
    ),
  ).toBeVisible();
});
test('AC-78: "Cancel" while the web page is made leaves nothing behind', async ({
  page,
}) => {
  await start(page, DETAILED);
  let files = 0;
  page.on('download', () => {
    files += 1;
  });
  await openDownload(page, 'Download web page');
  await page.evaluate(() => {
    const own = crypto.subtle.digest.bind(crypto.subtle);
    crypto.subtle.digest = async (...all) => {
      await new Promise((resolve) => setTimeout(resolve, 500));
      return own(...all);
    };
  });
  await press(page, 'Download web page');
  await press(page, 'Cancel');
  await cell(page, 'Event', 1).focus();
  await page.waitForTimeout(1500);
  await expect(cell(page, 'Event', 1)).toBeFocused();
  expect(files).toBe(0);
});
test('AC-72: pressing twice gives one picture', async ({ page }) => {
  await start(page, DETAILED);
  let files = 0;
  page.on('download', () => {
    files += 1;
  });
  const box = await openDownload(page, 'Download picture');
  await box
    .getByRole('button', { name: 'Download picture' })
    .evaluate((button) => {
      button.click();
      button.click();
    });
  await expect(box).toHaveCount(0);
  await page.waitForTimeout(500);
  expect(files).toBe(1);
});

// Given a timeline too long for one sharp picture, then nothing is made, and a line says what to do.
test('AC-73: a timeline too long for one picture is refused', async ({
  page,
}) => {
  await start(page, {
    layout: 'vertical',
    events: Array.from({ length: 300 }, (_, index) =>
      event(`Event ${index}`, byDay([2027, 0, 1], index), '', {
        detail: 'A long detail. '.repeat(30).trim(),
      }),
    ),
  });
  const box = await openDownload(page, 'Download picture');
  await box.getByLabel('The whole timeline').check();
  await expect(
    box.getByText(
      'The whole timeline is too long for one sharp picture in this layout. Use Horizontal, or download the web page.',
    ),
  ).toBeVisible();
  await expect(box.getByRole('img')).toHaveCount(0);
  const button = box.getByRole('button', { name: 'Download picture' });
  await expect(button).toHaveAttribute('aria-disabled', 'true');
  let files = 0;
  page.on('download', () => {
    files += 1;
  });
  await button.click({ force: true });
  await box.getByLabel('What is on screen').check();
  await expect(box.getByRole('img')).toBeVisible();
  expect(files).toBe(0);
});

// Given reasons, findings, events without a date and other timelines, then none of them is in a picture or on a slide.
test('AC-74: a picture and a slide hold only what is on the timeline', async ({
  page,
}) => {
  await watchText(page);
  await withOther(page);
  await tool.open(page, 'Mine');
  const box = await openDownload(page, 'Download picture');
  await expect(
    box.getByText(
      'The title is on top. Reasons, what was found and 1 event without a date are not in it.',
    ),
  ).toBeVisible();
  await box.getByLabel('The whole timeline').check();
  await saved(page, 'Download picture');
  await openDownload(page, 'Download slides');
  const { bytes } = await saved(page, /^Download \d+ slides$/);
  const names = filesIn(bytes).map(({ name }) => name);
  expect(names).toHaveLength(5);
  const all = (await drawnIn(page)).map(({ text }) => text).join(' ');
  expect(all).toContain('Party');
  expect(all + names.join(' ')).not.toMatch(
    /secret|explain|gap|fix|say when|check/i,
  );
});

// Opens the downloaded web page from the disk, without the internet.
async function openPage(page, bytes, size) {
  const path = test.info().outputPath('page.html');
  await writeFile(path, bytes);
  const context = await page.context().browser().newContext({ viewport: size });
  const own = await context.newPage();
  const asked = [];
  const errors = [];
  own.on('request', (request) => {
    if (!request.url().startsWith('file:')) asked.push(request.url());
  });
  own.on('pageerror', ({ message }) => errors.push(message));
  own.on('console', (line) => {
    if (line.type() === 'error') errors.push(line.text());
  });
  own.on('dialog', (dialog) => {
    errors.push('A dialog opened');
    dialog.dismiss();
  });
  await own.goto(pathToFileURL(path).href);
  await expect(own.locator('.mark').first()).toBeVisible();
  return { own, asked, errors, close: () => context.close() };
}
const webPage = async (page) => {
  await openDownload(page, 'Download web page');
  return saved(page, 'Download web page');
};

// Given a timeline, when I download the web page and open it from the disk without the internet, then its layouts, zoom, today and details work, at 1280 and 390px and by keyboard.
for (const [width, height] of [
  [1280, 800],
  [390, 844],
]) {
  test(`AC-75: the web page works from the disk at ${width}px`, async ({
    page,
  }) => {
    const now = await page.evaluate(() => new Date().getFullYear());
    await start(page, {
      ...DETAILED,
      layout: 'horizontal',
      events: [
        ...DETAILED.events,
        event('Long ago', String(now - 3)),
        event('Far away', String(now + 3)),
      ],
    });
    const { name, bytes } = await webPage(page);
    expect(name).toBe('Mine.html');
    const { own, asked, errors, close } = await openPage(page, bytes, {
      ...{ width, height },
    });
    await expect(own).toHaveTitle('Mine');
    await expect(own.getByRole('heading', { level: 1 })).toHaveText('Mine');
    const layout = own.getByLabel('Layout');
    const events = own.locator('#box [data-event]');
    const wide = () =>
      own.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    for (const [value, words] of Object.entries(sheet.fields.layout.choices)) {
      await layout.selectOption({ label: words });
      await expect(events).toHaveCount(4);
      expect(await wide(), value).toBeLessThanOrEqual(0);
      const isBox = ['horizontal', 'swimlane'].includes(value);
      await expect(events.getByRole('button')).toHaveCount(isBox ? 4 : 0);
      if (!isBox) {
        await expect(
          own.getByText('Over a weekend, so nobody').first(),
        ).toBeVisible();
      }
    }
    await layout.selectOption({ label: 'Horizontal' });
    // Zoom, where the layout has it.
    const zoomIn = own.getByRole('button', { name: 'Zoom in' });
    if (width > 700) {
      const long = () =>
        own.locator('.canvas').evaluate((one) => one.offsetWidth);
      const was = await long();
      await zoomIn.click();
      expect(await long()).toBeGreaterThan(was * 1.3);
      await own.getByRole('button', { name: 'Fit to screen' }).click();
      expect(await long()).toBe(was);
      await own.locator('#box').focus();
      await own.keyboard.press('+');
      expect(await long()).toBeGreaterThan(was * 1.3);
      await own.keyboard.press('0');
      expect(await long()).toBe(was);
    }
    // Today.
    const today = own.locator('#box').getByText('Today', { exact: true });
    const toggle = own.getByRole('button', { name: 'Show today' });
    if ((await toggle.getAttribute('aria-pressed')) === 'false') {
      await toggle.click();
    }
    await expect(today.first()).toBeAttached();
    await toggle.click();
    await expect(today).toHaveCount(0);
    // The details, by keyboard.
    await own.locator('#box [data-event] button[tabindex="0"]').focus();
    await own.keyboard.press('Home');
    const named = own
      .locator('#box')
      .getByRole('button', { name: /^Move the servers/ });
    for (let left = 4; left > 0; left -= 1) {
      if (await named.evaluate((one) => one === document.activeElement)) break;
      await own.keyboard.press('ArrowRight');
    }
    await expect(named).toBeFocused();
    await own.keyboard.press('Enter');
    const dialog = own.getByRole('dialog', { name: 'Move the servers' });
    await expect(dialog).toBeFocused();
    for (const words of [
      'July 30, 2027 to August 1, 2027',
      'Lane: IT',
      'Era: Getting ready',
      'Over a weekend, so nobody has to wait.',
    ]) {
      await expect(dialog.getByText(words, { exact: true })).toBeVisible();
    }
    await own.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
    await expect(named).toBeFocused();
    expect({ asked, errors }).toEqual({ asked: [], errors: [] });
    await close();
  });
}
test('AC-75: on paper the web page is a list from top to bottom', async ({
  page,
}) => {
  await start(page, DETAILED);
  const { bytes } = await webPage(page);
  const { own, close } = await openPage(page, bytes, {
    width: 1280,
    height: 800,
  });
  await own.emulateMedia({ media: 'print' });
  await expect(own.locator('#box')).toBeHidden();
  await expect(own.locator('.list > li')).toHaveText([
    /^Getting ready March 2027 to July 2027$/,
    /Some time in March 2027\s*Plan/,
    /July 30, 2027 to August 1, 2027\s*Move the servers\s*IT\s*Over a weekend/,
  ]);
  await close();
});

// Given `</script><script>`, `<img onerror>`, `javascript:` addresses, quotes, `<!--` and line separators in every text of the timeline, when I open the web page, then each is shown as text and no code runs.
const ATTACKS = [
  '</script><script>window.bad=1</script>',
  '<img src=x onerror=window.bad=1>',
  'javascript:window.bad=1',
  '"\' onclick="window.bad=1" x=\'',
  '<!-- <script> --!> ]]>',
  '</title></style><svg onload=window.bad=1>',
  'line\u2028and\u2029end &lt;b&gt;',
];
for (const [index, attack] of ATTACKS.entries()) {
  test(`AC-76: no code runs in the web page, text ${index + 1}`, async ({
    page,
  }) => {
    await tool.start(page, [
      {
        title: attack,
        layout: 'swimlane',
        lanes: [lane('l1', attack)],
        eras: [era('r1', attack, 'March 2027', 'July 2027')],
        rows: [
          event(attack, 'March 14, 2027', '', { lane: 'l1', detail: attack }),
        ],
      },
    ]);
    const { bytes } = await webPage(page);
    const { own, asked, errors, close } = await openPage(page, bytes, {
      ...{ width: 1280, height: 800 },
    });
    const flat = (text) => text.replace(/\s+/g, ' ').trim();
    const texts = async (place) =>
      (await own.locator(place).allTextContents()).map(flat);
    expect(await texts('h1')).toEqual([flat(attack)]);
    await own.locator('#box .mark').first().click();
    expect(await texts('#details .name')).toEqual([flat(attack)]);
    expect((await texts('#details .about')).join(' ')).toContain(
      `Lane: ${flat(attack)}`,
    );
    expect((await texts('.list')).join(' ')).toContain(flat(attack));
    const found = await own.evaluate(() => ({
      bad: window.bad,
      scripts: document.scripts.length,
      others: document.querySelectorAll(
        'img, a, iframe, object, link, body svg:not(#zoom svg)',
      ).length,
      handlers: [...document.querySelectorAll('*')].filter((one) =>
        one.getAttributeNames().some((name) => name.startsWith('on')),
      ).length,
    }));
    expect(found).toEqual({
      bad: undefined,
      scripts: 2,
      others: 0,
      handlers: 0,
    });
    expect({ asked, errors }).toEqual({ asked: [], errors: [] });
    await close();
  });
}

// Given the web page is open, then it makes no request to any site, keeps nothing in the browser, and its own policy blocks a request that somebody tries to add.
test('AC-77: the web page asks nothing, keeps nothing and blocks what is added', async ({
  page,
}) => {
  await start(page, DETAILED);
  const { bytes } = await webPage(page);
  expect(bytes.toString()).not.toMatch(/https?:|@import|url\(|<link|<a /);
  const { own, asked, close } = await openPage(page, bytes, {
    ...{ width: 1280, height: 800 },
  });
  for (const label of ['Vertical', 'Zigzag', 'Horizontal']) {
    await own.getByLabel('Layout').selectOption({ label });
  }
  await own.locator('#box .mark').first().click();
  expect(asked).toEqual([]);
  const kept = await own.evaluate(async () => {
    const count = (store) => {
      try {
        return store().length;
      } catch {
        return 0;
      }
    };
    return [
      count(() => localStorage),
      count(() => sessionStorage),
      document.cookie.length,
    ];
  });
  expect(kept).toEqual([0, 0, 0]);
  const blocked = await own.evaluate(async () => {
    const all = [];
    document.addEventListener('securitypolicyviolation', (event) =>
      all.push(event.effectiveDirective.replace(/-(elem|attr)$/, '')),
    );
    const image = document.createElement('img');
    image.src = 'https://example.com/a.png';
    const script = document.createElement('script');
    script.textContent = 'window.bad = 1';
    document.body.append(image, script);
    const answer = await fetch('https://example.com/').then(
      () => 'answered',
      () => 'blocked',
    );
    await new Promise((resolve) => {
      setTimeout(resolve, 300);
    });
    return { all: [...new Set(all)].sort(), answer, bad: window.bad };
  });
  expect(blocked).toEqual({
    all: ['connect-src', 'img-src', 'script-src'],
    answer: 'blocked',
    bad: undefined,
  });
  await close();
});

// Given reasons, findings, events without a date and other timelines, then none of them is in the file, and before the download the page said what is in it and how many events.
test('AC-78: the web page holds only what is on the timeline, and says so first', async ({
  page,
}) => {
  await withOther(page);
  await tool.open(page, 'Mine');
  const box = await openDownload(page, 'Download web page');
  await expect(
    box.getByText(
      'The title "Mine", 4 events with their dates and details and the colors.',
    ),
  ).toBeVisible();
  await expect(
    box.getByText(
      '1 event without a date, "Keep it because", what was found, your other timelines and your name.',
    ),
  ).toBeVisible();
  const { bytes } = await saved(page, 'Download web page');
  const text = bytes.toString();
  expect(text).toContain('With cake');
  expect(text).not.toMatch(
    /secret|keep it because|explain the gap|"why"|twice|before it starts/i,
  );
  // Nor the ids that the work has in the browser.
  expect(text).not.toMatch(/"i0-\d/);
});

test('AC-78: a lane that nothing in the file is in stays out', async ({
  page,
}) => {
  await start(page, {
    lanes: [lane('l1', 'IT'), lane('l2', 'Secret lane')],
    events: [event('Open', '2001', '', { lane: 'l1' }), event('Some day')],
  });
  const box = await openDownload(page, 'Download web page');
  await expect(
    box.getByText(/^1 event without a date, 1 lane without an event that has/),
  ).toBeVisible();
  const { bytes } = await saved(page, 'Download web page');
  expect(bytes.toString()).not.toContain('Secret lane');
  const { own, close } = await openPage(page, bytes, {
    ...{ width: 1280, height: 800 },
  });
  // All of it is long ago.
  await expect(own.getByRole('button', { name: 'Show today' })).toHaveCount(0);
  await close();
});

// Given 300 events with texts at their limit, then the file still opens, and its name is one that Windows and a Mac accept.
test('AC-79: a full timeline still opens, with a name that fits', async ({
  page,
}) => {
  const title = 'CON: a/b\\c*?"<>| '.padEnd(120, 'w. ');
  await tool.start(page, [
    {
      title,
      layout: 'horizontal',
      rows: Array.from({ length: 300 }, (_, index) =>
        event(
          `${index} `.padEnd(120, 'long word '),
          byDay([2027, 0, 1], index * 3),
          '',
          { detail: 'word '.repeat(200) },
        ),
      ),
    },
  ]);
  const { name, bytes } = await webPage(page);
  expect(name).toMatch(/\.html$/);
  // eslint-disable-next-line no-control-regex -- They can't be in a name.
  expect(name).not.toMatch(/[<>:"/\\|?*\u0000-\u001f]|[ .]\.html$/);
  expect(name).not.toMatch(/^(con|prn|aux|nul)\./i);
  expect(name.length).toBeLessThan(200);
  const { own, errors, close } = await openPage(page, bytes, {
    ...{ width: 1280, height: 800 },
  });
  await own.getByLabel('Layout').selectOption({ label: 'Vertical' });
  await expect(own.locator('#box [data-event]')).toHaveCount(300);
  expect(errors).toEqual([]);
  await close();
});

// Given a timeline, when I download slides, then I get a zip with a cover and one PNG of 1080 x 1350 for each event with a date, in order.
test('AC-80: slides are a cover and a picture for each event, in order', async ({
  page,
}) => {
  await watchText(page);
  await start(page, {
    events: [
      event('Open the new shop!', 'May 2, 2027'),
      event('Sign / lease', 'March 14, 2027', '', { detail: 'Ten years' }),
      event('Some day'),
      event('', '2030'),
    ],
  });
  const box = await openDownload(page, 'Download slides');
  await expect(
    box.getByText(
      'A zip with 4 pictures of 1080 by 1350 pixels: a cover, and one for each event with a date, in order of time.',
    ),
  ).toBeVisible();
  const { name, bytes } = await saved(page, 'Download 4 slides');
  // On Linux, Playwright's WebKit gives an underscore for the space.
  expect(name.replace('_', ' ')).toBe('Mine slides.zip');
  const files = filesIn(bytes);
  expect(files.map((file) => file.name)).toEqual([
    '01-cover.png',
    '02-sign-lease.png',
    '03-open-the-new-shop.png',
    '04-event.png',
  ]);
  for (const file of files) expect(sizeOf(file.bytes)).toEqual([1080, 1350]);
  const texts = (await drawnIn(page)).map(({ text }) => text);
  expect(texts.slice(0, 3)).toEqual([
    'Mine',
    'March 14, 2027 to 2030',
    '3 events',
  ]);
  await expect(
    page.getByRole('button', { name: 'Export', exact: true }),
  ).toBeFocused();
});

// Given a text that doesn't fit at the smallest size, then that slide is named before the download, and no slide has cut text.
test('AC-81: a slide that is too long is named first, and nothing is cut', async ({
  page,
}) => {
  await watchText(page);
  const long = 'mmmmmmmm '.repeat(110).trim();
  const fits = 'A line of words that has to fit. '.repeat(20).trim();
  await start(page, {
    events: [
      event('Launch', 'March 14, 2027', '', { detail: long }),
      event('Party', 'March 15, 2027', '', { detail: fits }),
      event('Close', 'March 16, 2027', '', { detail: long }),
    ],
  });
  const box = await openDownload(page, 'Download slides');
  await expect(
    box.getByRole('heading', { name: "2 slides won't be made" }),
  ).toBeVisible();
  await expect(
    box.getByText(
      'The detail of "Launch" is too long for a slide. Shorten it, or leave the detail off this slide.',
    ),
  ).toBeVisible();
  await expect(
    box.getByRole('button', { name: 'Download 2 slides' }),
  ).toBeVisible();
  await box.getByLabel('Leave the detail off the slide of "Launch"').check();
  await expect(
    box.getByRole('button', { name: 'Download 3 slides' }),
  ).toBeVisible();
  await box
    .getByRole('button', { name: 'Leave the detail off all of them' })
    .click();
  // The button is gone, and the focus goes on.
  await expect(
    box.getByRole('button', { name: 'Download 4 slides' }),
  ).toBeFocused();
  await expect(
    box.getByRole('heading', { name: 'Every slide will be made' }),
  ).toBeVisible();
  await expect(
    box.getByText('The detail of "Launch" is left off.', { exact: true }),
  ).toBeVisible();
  const { bytes } = await saved(page, 'Download 4 slides');
  expect(filesIn(bytes)).toHaveLength(4);
  const drawn = await drawnIn(page);
  expect(drawn.map(({ text }) => text).join(' ')).toContain(fits);
  for (const { font } of drawn) {
    expect(Number(/(\d+(\.\d+)?)px/.exec(font)[1])).toBeGreaterThanOrEqual(28);
  }
});

// Given 300 events, then I see how far it is, I can stop it, and the page keeps working.
test('AC-82: making 300 slides says how far it is, and can be stopped', async ({
  page,
}) => {
  await start(page, {
    events: Array.from({ length: 300 }, (_, index) =>
      event(`Event ${index}`, byDay([2027, 0, 1], index)),
    ),
  });
  let files = 0;
  page.on('download', () => {
    files += 1;
  });
  const box = await openDownload(page, 'Download slides');
  await box.getByRole('button', { name: 'Download 301 slides' }).click();
  await expect(
    box.getByText(/^Making slide \d+ of 301$/).first(),
  ).toBeVisible();
  const stop = box.getByRole('button', { name: 'Stop' });
  await expect(stop).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(box.getByRole('status')).toHaveText(
    'Stopped. Nothing was downloaded.',
  );
  await expect(
    box.getByRole('button', { name: 'Download 301 slides' }),
  ).toBeFocused();
  // Escape stops it too, and leaving the page by "Back" on a phone.
  await page.keyboard.press('Enter');
  await expect(stop).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(box.getByRole('status')).toHaveText(
    'Stopped. Nothing was downloaded.',
  );
  if (isPhone(page)) {
    await box.getByRole('button', { name: 'Download 301 slides' }).click();
    await expect(stop).toBeFocused();
    await page.goBack();
    await expect(stop).toBeHidden();
    await page.waitForTimeout(500);
    await page.goForward();
    await expect(stop).toHaveCount(0);
  }
  await box.getByRole('button', { name: 'Cancel' }).click();
  await type(page, 'Event', 1, 'Still here');
  await expect(cell(page, 'Event', 1)).toHaveValue('Still here');
  expect(files).toBe(0);
});

// The site as it is live, where this tool opened in milestone 67.
test.describe('the live site', () => {
  test.use({ baseURL: LIVE });

  for (const [what, name] of [
    ['a new one is on top', 'newOnTop'],
    ['a refresh keeps the work', 'refresh'],
    ['the CSV comes back', 'csvBack'],
    ['the Markdown comes back', 'markdownBack'],
    ['a restore asks first', 'restore'],
    ['the zip holds a skill agents accept', 'zip'],
    ['the page does not scroll sideways', 'narrow'],
    ['the samples show every status', 'samples'],
  ]) {
    test(`live: ${what}`, ({ page }) => tool.check[name](page));
  }

  test('live: the home page and the guide lead to it', async ({ page }) => {
    await page.goto('/');
    await field(page, 'What do you need to do?').fill('timeline');
    await page
      .getByRole('list', { name: 'Matching tools' })
      .getByRole('link', { name: /^Timeline builder/ })
      .click();
    await expect(page).toHaveURL('/tools/timeline-builder');
    await page.goto('/tools/timeline-builder/guide');
    await expect(
      page.getByRole('heading', { name: 'Which date is wrong?' }),
    ).toBeVisible();
  });
});
