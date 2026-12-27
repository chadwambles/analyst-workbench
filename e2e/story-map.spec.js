import { sheet } from '../src/tools/story-map/logic.js';
import {
  GYM,
  GYM_COPY,
  GYM_TEXT,
  SMALL,
  storyMap,
} from '../src/tools/story-map/testMap.js';
import { typeChoice } from './keyboard.js';
import {
  callout,
  choice,
  copied,
  extraWidth,
  field,
  isPhone,
  press,
  toolFor,
  undo,
} from './sheet.js';
import { expect, test } from './test.js';

// Every criterion in specs/story-map.md has a test here. What works the same in
// every tool of this kind is checked by sheet.js.

const facts = {
  id: 'story-map',
  titleLabel: 'Name of the map',
  status: 'Add an activity',
  statuses: [
    'Add an activity',
    'Fill in every name',
    'Give every activity a step',
    'Say where it goes',
    'Add a release',
    'Give every step a story',
    'Choose a release',
    'Finish the first release',
    'Ready',
  ],
  table: 'stories',
  label: 'Story',
  other: { part: 'release', value: '' },
  good: { title: GYM.title, text: GYM_TEXT },
  csv: {
    name: 'story-maps.csv',
    header:
      'map,row,activity,leave it out because,step,part of activity,release,story,part of step,in release,missing,map number',
    items: [
      storyMap({ activities: ['Book, or wait'], stories: ['007'] }, 'Gym'),
    ],
    lines: [
      'Nothing in it,,,,,,,,,,Add an activity,1',
      'Gym,activity 1,"Book, or wait",,,,,,,,Give every activity a step,2',
      "Gym,story 1,,,,,,'007,,,Give every activity a step,2",
    ],
  },
  skill: 'build-story-map',
  mustSay: [
    'Never make up an activity or a story.',
    'for the least people need for each activity in the first release',
    'Keep the order in which people do things.',
  ],
  // The example under "Exports" in the spec.
  example: {
    title: GYM.title,
    detail: '3 activities, 3 steps, 2 releases, 4 stories.',
  },
  heading: 'What do people do with your product, from start to finish?',
  text: 'List the big things people do, the steps in each one, and the user stories for each step. Then split them into releases. The tool shows whether the first release works from start to finish.',
  samples: 13,
};
const tool = toolFor(sheet, facts);
const { check } = tool;

test('AC-1: the first map is made, open, and ready for its title', ({ page }) =>
  check.first(page));

test('AC-2: a new map goes to the top', ({ page }) => check.newOnTop(page));

test('AC-3: a deleted map comes back in its place', ({ page }) =>
  check.deleteItem(page));

test('AC-4: a copy is on top, and changes on its own', ({ page }) =>
  check.duplicate(page));

test('AC-5: a title stops at 80 characters, and is never empty', ({ page }) =>
  check.title(page));

test('AC-6: a new story is at the end, ready to type in', ({ page }) =>
  check.addRow(page));

test('AC-7: a deleted story comes back in its place', ({ page }) =>
  check.deleteRow(page));

test('AC-8: rows from a spreadsheet are added at once, and Undo takes them away', ({
  page,
}) => check.addSeveral(page));

test('AC-9: a pasted row that does not fit is named, and nothing is added', ({
  page,
}) => check.badSeveral(page));

test('AC-10: a map with 200 stories is full, and says so', ({ page }) =>
  check.full(page));

// Opens a map called "Mine" with these rows. See testMap.js.
const startMap = (page, rows) => tool.start(page, [storyMap(rows, 'Mine')]);
const type = async (page, name, text) => {
  await field(page, name).fill(text);
  await field(page, name).press('Tab');
};
const choose = (page, name, label) =>
  choice(page, name).selectOption({ label });
// What a dropdown says now.
const expectChosen = (page, name, words) =>
  expect(choice(page, name).locator('option:checked')).toHaveText(words);
const expectCallout = (page, message) =>
  expect(callout(page).getByText(message, { exact: true })).toBeVisible();
const pressCallout = (page, name) =>
  callout(page).getByRole('button', { name, exact: true }).click();
async function expectStatus(page, status) {
  await tool.showList(page);
  await expect(tool.entries(page)).toHaveText([`Mine${status}`]);
  await tool.open(page, 'Mine');
}

const theMap = (page) =>
  page.getByRole('region', { name: 'The map', exact: true });
const mapTable = (page) =>
  theMap(page).getByRole('table', { name: 'The map', exact: true });
const storyButton = (page, text) =>
  page.getByRole('button', { name: text, exact: true });
const mapStory = (page, text) => theMap(page).locator(storyButton(page, text));
// On a phone the release is beside the story, and else it is the row.
const expectInRelease = (page, story, release) =>
  expect(
    theMap(page)
      .getByRole(isPhone(page) ? 'listitem' : 'row')
      .filter({ has: storyButton(page, story) })
      .last(),
  ).toContainText(release);
// The stories on the map, in order.
const expectStories = (page, stories) =>
  expect(
    theMap(page)
      .getByRole('button')
      .filter({ hasNotText: /^(Copy map|The map)$/ }),
  ).toHaveText(stories);

test('AC-7: a deleted story comes back with its step and release', async ({
  page,
}) => {
  await tool.start(page, [GYM]);
  await press(page, 'Delete story 2');
  await expect(tool.cell(page, 2)).toHaveValue('Take an open spot');
  await undo(page).click();
  await expect(tool.cell(page, 2)).toHaveValue('Show only yoga');
  await expectChosen(page, 'Step, story 2', '1. See the class schedule');
  await expectChosen(page, 'Release, story 2', '2. Summer');
});

test('AC-11: a new activity is at the end, ready to type in', async ({
  page,
}) => {
  await startMap(page, { activities: ['Book'] });
  await press(page, 'Add an activity');
  await expect(field(page, 'Activity, activity 2')).toBeFocused();
  await page.keyboard.type('Pay');
  await page.keyboard.press('Tab');
  await tool.expectSaved(page, 'Pay');
  const [{ activities }] = await tool.savedWork(page);
  expect(activities.map(({ text }) => text)).toEqual(['Book', 'Pay']);
});

test('AC-12: an activity without a step gets one from the callout', async ({
  page,
}) => {
  await startMap(page, {
    ...SMALL,
    steps: [['Choose a time', 1]],
    stories: [['Take an open spot', 1, 1]],
  });
  await expectCallout(page, 'What do people do first in "Pay"?');
  await expectStatus(page, 'Give every activity a step');
  await pressCallout(page, 'Add a step');
  await expect(field(page, 'Step, step 2')).toHaveValue('');
  await expectChosen(page, 'Activity, step 2', '2. Pay');
});

test('AC-13: a deleted step empties its stories, and Undo brings back both', async ({
  page,
}) => {
  await tool.start(page, [GYM]);
  // Saves the work once, so that there is something to compare with.
  await tool.rename(page, 'Same');
  const before = await tool.savedWork(page);
  await press(page, 'Delete step 1');
  await expect(field(page, 'Step, step 1')).toHaveValue('Choose a time');
  await expect(choice(page, 'Step, story 1')).toHaveValue('');
  await expect(choice(page, 'Step, story 2')).toHaveValue('');
  await expectChosen(page, 'Step, story 3', '1. Choose a time');
  await undo(page).click();
  await expect(field(page, 'Step, step 1')).toHaveValue(
    'See the class schedule',
  );
  for (const story of [1, 2]) {
    await expectChosen(
      page,
      `Step, story ${story}`,
      '1. See the class schedule',
    );
  }
  await expectChosen(page, 'Step, story 3', '2. Choose a time');
  expect(await tool.savedWork(page)).toEqual(before);
});

test('AC-14: a step without a story is named, unless there is a reason', async ({
  page,
}) => {
  await startMap(page, {
    ...SMALL,
    steps: [...SMALL.steps, ['Get a receipt', 2]],
  });
  await expectCallout(
    page,
    'Nothing is planned for "Get a receipt". What do people need there? If it can wait, write why under "Leave it out because".',
  );
  await expect(theMap(page)).toContainText('No story yet');
  await expectStatus(page, 'Give every step a story');
  await type(page, 'Leave it out because, step 3', 'They get one by email');
  await expect(callout(page)).toHaveCount(0);
  await expect(theMap(page)).toContainText('Left out: They get one by email');
  await expect(theMap(page)).not.toContainText('No story yet');
  await expectStatus(page, 'Ready');
});

test('R8: "Add a story" for a step fills in the step', async ({ page }) => {
  await startMap(page, { ...SMALL, stories: [['Take an open spot', 1, 1]] });
  await pressCallout(page, 'Add a story');
  await expectChosen(page, 'Step, story 2', '2. Pay with a card');
  await expect(choice(page, 'Release, story 2')).toHaveValue('');
});

test('AC-15: a story needs a step, and then a release', async ({ page }) => {
  await startMap(page, {
    ...SMALL,
    stories: [...SMALL.stories, 'Pay with a voucher'],
  });
  await expectCallout(page, 'Which step is "Pay with a voucher" for?');
  await expectStatus(page, 'Say where it goes');
  await pressCallout(page, 'Go to story 3');
  await expect(choice(page, 'Step, story 3')).toBeFocused();
  await expect(choice(page, 'Step, story 3').locator('option')).toHaveText([
    'Choose',
    '1. Choose a time',
    '2. Pay with a card',
  ]);
  await choose(page, 'Step, story 3', '2. Pay with a card');

  await expectCallout(page, 'Which release does "Pay with a voucher" go in?');
  await expectStatus(page, 'Choose a release');
  await pressCallout(page, 'Go to story 3');
  await expect(choice(page, 'Release, story 3')).toBeFocused();
  await choose(page, 'Release, story 3', '2. Summer');
  await expect(callout(page)).toHaveCount(0);
  await expectStatus(page, 'Ready');

  // It can be emptied again.
  await choose(page, 'Release, story 3', 'Choose');
  await expectCallout(page, 'Which release does "Pay with a voucher" go in?');
});

test('AC-16: a story moves to another release with only the keyboard', async ({
  page,
}) => {
  await startMap(page, SMALL);
  await expectInRelease(page, 'Take an open spot', 'First version');
  await choice(page, 'Step, story 1').focus();
  await page.keyboard.press('Tab');
  await expect(choice(page, 'Release, story 1')).toBeFocused();
  await typeChoice(page, '2');
  await page.keyboard.press('Tab');
  await expectChosen(page, 'Release, story 1', '2. Summer');
  await expectInRelease(page, 'Take an open spot', 'Summer');
  await expectInRelease(page, 'Pay in the app', 'First version');
});

test('AC-17: a story with the place 1 is at the top, also in the map', async ({
  page,
}) => {
  await startMap(page, {
    ...SMALL,
    stories: [
      ['Pick a day', 1, 1],
      ['Pick an hour', 1, 1],
      ['Pick a teacher', 1, 1],
    ],
  });
  await expectStories(page, ['Pick a day', 'Pick an hour', 'Pick a teacher']);
  const place = choice(page, 'Place, story 3');
  await expect(place.locator('option')).toHaveText(['1', '2', '3']);
  await expect(place).toHaveValue('3');
  await place.selectOption('1');
  const order = ['Pick a teacher', 'Pick a day', 'Pick an hour'];
  for (const [index, text] of order.entries()) {
    await expect(tool.cell(page, index + 1)).toHaveValue(text);
  }
  await expectStories(page, order);
});

// Nothing for "Pay" in the first release.
const STUCK = {
  ...SMALL,
  stories: [
    ['Take an open spot', 1, 1],
    ['Pay in the app', 2, 2],
  ],
};
const STUCK_AT_PAY =
  'With "First version", people get stuck at "Pay". What is the least they need there? If it can wait, write why under "Leave it out because".';

test('AC-18: a first release that skips an activity is named', async ({
  page,
}) => {
  await startMap(page, STUCK);
  await expectCallout(page, STUCK_AT_PAY);
  await expect(theMap(page)).toContainText('Nothing in the first release');
  await expectStatus(page, 'Finish the first release');
});

test('AC-19: the callout adds a story with its release and step', async ({
  page,
}) => {
  await startMap(page, STUCK);
  await pressCallout(page, 'Add a story');
  await expect(tool.cell(page, 3)).toHaveValue('');
  await expectChosen(page, 'Release, story 3', '1. First version');
  await expectChosen(page, 'Step, story 3', '2. Pay with a card');
  await type(page, 'Story, story 3', 'Pay at the desk');
  await expect(callout(page)).toHaveCount(0);
  await expectStatus(page, 'Ready');
});

test('AC-20: an activity can be left out with a reason, and the map says why', async ({
  page,
}) => {
  await startMap(page, STUCK);
  await expectCallout(page, STUCK_AT_PAY);
  await type(
    page,
    'Leave it out because, activity 2',
    'People pay at the desk for now',
  );
  await expect(callout(page)).toHaveCount(0);
  await expect(theMap(page)).toContainText(
    'Left out of the first release: People pay at the desk for now',
  );
  await expectStatus(page, 'Ready');
});

test('AC-21: the release at the top is the first one', async ({ page }) => {
  await startMap(page, {
    ...SMALL,
    stories: [...SMALL.stories, ['Book for a friend', 1, 2]],
  });
  const expectCounts = (first) =>
    expect(
      page.getByRole('list', { name: 'Counts' }).getByRole('listitem'),
    ).toHaveText([
      '2 activities',
      '2 steps',
      '3 stories',
      `${first} in the first release`,
    ]);
  await expect(callout(page)).toHaveCount(0);
  await expectCounts(2);
  await choice(page, 'Place, release 2').selectOption('1');
  await expect(field(page, 'Release, release 1')).toHaveValue('Summer');
  await expectCallout(
    page,
    'With "Summer", people get stuck at "Pay". What is the least they need there? If it can wait, write why under "Leave it out because".',
  );
  await expectCounts(1);
  // The stories keep their release, which has another number now.
  await expectChosen(page, 'Release, story 1', '2. First version');
  await expectStatus(page, 'Finish the first release');
});

const setWidth = (page, width) =>
  page.setViewportSize({ width, height: page.viewportSize().height });
// The headings above a story in the map, by where they are on the screen.
const headingsAbove = (page, story) =>
  mapStory(page, story).evaluate((button) => {
    const row = button.closest('tr');
    const { left, right } = button.getBoundingClientRect();
    const middle = (left + right) / 2;
    return [...button.closest('table').querySelectorAll('th')]
      .filter((heading) => {
        const box = heading.getBoundingClientRect();
        return (
          !row.contains(heading) && box.left <= middle && box.right >= middle
        );
      })
      .map((heading) => heading.textContent)
      .join(' ');
  });

test('AC-22: on a wide screen a story is under its step, in the row of its release', async ({
  page,
}) => {
  await setWidth(page, 1280);
  await tool.start(page, [GYM]);
  await expect(mapTable(page)).toBeVisible();
  const steps = GYM.steps.map(({ text }) => text);
  for (const [story, activity, step, release] of [
    ['See every class with its time', 'Find a class', 0, 'First version'],
    ['Show only yoga', 'Find a class', 0, 'Summer'],
    ['Take an open spot', 'Book it', 1, 'First version'],
    ['Pay in the app', 'Pay', 2, 'Summer'],
  ]) {
    await expectInRelease(page, story, release);
    const above = await headingsAbove(page, story);
    expect(above).toContain(activity);
    expect(steps.filter((text) => above.includes(text))).toEqual([steps[step]]);
  }
  expect(await extraWidth(page)).toBeLessThanOrEqual(0);
});

// The boxes in the map that can be moved sideways.
const wideBoxes = (page) =>
  theMap(page).evaluate(
    (region) =>
      [region, ...region.querySelectorAll('*')].filter(
        (box) =>
          box.scrollWidth > box.clientWidth + 1 &&
          ['auto', 'scroll'].includes(getComputedStyle(box).overflowX),
      ).length,
  );

test('AC-23: on a phone it is a list for each activity, and nothing scrolls sideways', async ({
  page,
}) => {
  await setWidth(page, 390);
  await tool.start(page, [GYM]);
  await expect(mapStory(page, 'Show only yoga')).toBeVisible();
  await expect(mapTable(page)).toHaveCount(0);
  // From top to bottom, in one column.
  await expect(theMap(page)).toContainText(
    /Find a class.*See the class schedule.*See every class with its time.*First version.*Show only yoga.*Summer.*Book it.*Choose a time.*Take an open spot.*First version.*Pay.*Pay with a card.*Pay in the app.*Summer/is,
    { useInnerText: true },
  );
  await expect(theMap(page)).toContainText(
    'Left out of the first release: People pay at the desk for now',
  );
  // A list with the stories of one activity, and of no other.
  await expect(
    theMap(page)
      .getByRole('list')
      .filter({ has: storyButton(page, 'Show only yoga') })
      .filter({ hasNot: storyButton(page, 'Take an open spot') })
      .first(),
  ).toBeVisible();
  expect(await wideBoxes(page)).toBe(0);
  expect(await extraWidth(page)).toBeLessThanOrEqual(0);
});

test('R10: the map is a table from 700px, and lists below that', async ({
  page,
}) => {
  await setWidth(page, 700);
  await tool.start(page, [GYM]);
  await expect(mapTable(page)).toBeVisible();
  await setWidth(page, 699);
  await expect(mapTable(page)).toHaveCount(0);
  await expect(mapStory(page, 'Pay in the app')).toBeVisible();
});

test('R10: the map is there once an activity has a name', async ({ page }) => {
  await startMap(page, { activities: [''] });
  await expect(field(page, 'Activity, activity 1')).toBeVisible();
  await expect(theMap(page)).toHaveCount(0);
  await type(page, 'Activity, activity 1', 'Book');
  await expect(theMap(page)).toContainText('Book');
});

test('R10: a story without a release is in the last row', async ({ page }) => {
  await setWidth(page, 1280);
  await startMap(page, {
    ...SMALL,
    stories: [['Book for a friend', 1], ...SMALL.stories],
  });
  const last = mapTable(page).getByRole('row').last();
  await expect(last).toContainText('No release yet');
  await expect(last.getByRole('button')).toHaveText(['Book for a friend']);
  await choose(page, 'Release, story 1', '2. Summer');
  await expectInRelease(page, 'Book for a friend', 'Summer');
  await expect(theMap(page)).not.toContainText('No release yet');
});

test('AC-24: a story in the map goes to its release in the table', async ({
  page,
}) => {
  await tool.start(page, [GYM]);
  await mapStory(page, 'Take an open spot').click();
  await expect(choice(page, 'Release, story 3')).toBeFocused();
  await expect(choice(page, 'Release, story 3')).toBeInViewport();
  await mapStory(page, 'Show only yoga').focus();
  await page.keyboard.press('Enter');
  await expect(choice(page, 'Release, story 2')).toBeFocused();
});

test('AC-25: a story without a step is named under the map', async ({
  page,
}) => {
  await startMap(page, {
    ...SMALL,
    stories: [...SMALL.stories, ['Pay with a voucher', 0, 1]],
  });
  const line = theMap(page).getByText('Not on the map yet: story 3.', {
    exact: true,
  });
  await expect(line).toBeVisible();
  await expect(mapStory(page, 'Pay with a voucher')).toHaveCount(0);
  await choose(page, 'Step, story 3', '2. Pay with a card');
  await expect(line).toHaveCount(0);
  await expect(mapStory(page, 'Pay with a voucher')).toBeVisible();
});

test('AC-26: "Copy map" copies a list with a heading for each release', async ({
  page,
}) => {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await tool.start(page, [GYM]);
  expect((await copied(page, 'Copy map')).trimEnd()).toBe(GYM_COPY);
});

test('AC-27: a refresh keeps the work and the open map', ({ page }) =>
  check.refresh(page));

test('AC-28: a failed save says so and keeps the work', ({ page }) =>
  check.failedSave(page));

test('AC-29: in two tabs, either version can be kept', ({ page }) =>
  check.twoTabs(page));

test('AC-30: work that cannot be read is kept until "Start again"', ({
  page,
}) => check.damaged(page));

test('AC-31: a ready map is copied as Markdown', ({ page }) =>
  check.markdown(page));

test('AC-32: the CSV has a row for each story', ({ page }) => check.csv(page));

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

test('AC-45: Undo of an import goes away once an imported map is changed', ({
  page,
}) => check.undoGone(page));

test('AC-46: the copy and the skill hold the same text', ({ page }) =>
  check.copySkill(page));

test('AC-47: none of my text is in the instructions', ({ page }) =>
  check.noWorkInSkill(page));

test('AC-48: the instructions pasted into Import give one ready map', ({
  page,
}) => check.skillExample(page));

test('AC-49: the instructions say what the agent must not do', ({ page }) =>
  check.skillRules(page));

test('AC-50: a blocked copy says so and selects the text', ({ page }) =>
  check.blockedCopy(page));

test('AC-51: the zip holds one folder with a skill agents accept', ({ page }) =>
  check.zip(page));

// The stories on the map go row by row, and on a phone activity by activity.
const stopsFor = (page) => [
  'The map',
  'Copy map',
  ...(isPhone(page) ? [1, 2, 3, 4] : [1, 3, 2, 4]).map(
    (story) => GYM.stories[story - 1].text,
  ),
  ...[1, 2, 3].flatMap((row) => [
    `Place, activity ${row}`,
    `Activity, activity ${row}`,
    `Leave it out because, activity ${row}`,
    `Delete activity ${row}`,
  ]),
  'Add an activity',
  'Add several at once, activities',
  ...[1, 2, 3].flatMap((row) => [
    `Place, step ${row}`,
    `Step, step ${row}`,
    `Activity, step ${row}`,
    `Leave it out because, step ${row}`,
    `Delete step ${row}`,
  ]),
  'Add a step',
  'Add several at once, steps',
  ...[1, 2].flatMap((row) => [
    `Place, release ${row}`,
    `Release, release ${row}`,
    `Delete release ${row}`,
  ]),
  'Add a release',
  'Add several at once, releases',
  ...[1, 2, 3, 4].flatMap((row) => [
    `Place, story ${row}`,
    `Story, story ${row}`,
    `Step, story ${row}`,
    `Release, story ${row}`,
    `Delete story ${row}`,
  ]),
  'Add a story',
  'Add several at once, stories',
];

test('AC-52: Tab reaches everything in the editor, in order, with a full ring', ({
  page,
}) => toolFor(sheet, { ...facts, stops: stopsFor(page) }).check.tabOrder(page));

test('AC-53: a map is made, copied and deleted by keyboard alone', ({ page }) =>
  check.keyboard(page));

test('AC-54: the page does not scroll sideways, also with long words', ({
  page,
}) => check.narrow(page));

test('AC-54: the map does not make the page scroll sideways, also with long words', async ({
  page,
}) => {
  const [name, long] = ['x'.repeat(80), 'x'.repeat(200)];
  await startMap(page, {
    activities: [
      [name, long],
      [name, long],
    ],
    steps: [
      [name, 1],
      [name, 1, long],
      [name, 2],
    ],
    releases: [name, name],
    stories: [
      [long, 1, 1],
      [long, 3, 2],
      [long, 3],
    ],
  });
  await expect(theMap(page)).toContainText(`Left out: ${long}`);
  expect(await extraWidth(page)).toBeLessThanOrEqual(0);
  if (isPhone(page)) expect(await wideBoxes(page)).toBe(0);
});

test('AC-55: the samples show every status', ({ page }) => check.samples(page));

test('AC-56: changing a sample leaves my own maps alone', ({ page }) =>
  check.ownApart(page));
