import { describe, expect, test } from 'vitest';
import {
  copyItem,
  deleteRows,
  holdRow,
  moveRow,
  restoreRow,
} from '../../lib/sheet/work.js';
import { counts, nextStep, sheet } from './logic.js';
import { GYM, SMALL, storyMap } from './testMap.js';

// SMALL, with other rows in some of its tables.
const small = (changes) => storyMap({ ...SMALL, ...changes });
const statusOf = (changes) => sheet.status(small(changes));

test('the sheet has the names and limits of the spec', () => {
  const keep = { name: 'leave it out because', limit: 200 };
  expect(sheet).toMatchObject({
    key: 'maps',
    item: 'map',
    items: 'maps',
    untitled: 'Untitled map',
    column: 'map',
    ready: 'Ready',
    tables: {
      activities: {
        item: 'activity',
        items: 'activities',
        limit: 15,
        parts: { text: { name: 'activity', limit: 80 }, keep },
      },
      steps: {
        item: 'step',
        items: 'steps',
        limit: 60,
        parts: {
          text: { name: 'step', limit: 80 },
          activity: { name: 'part of activity', rowOf: 'activities' },
          keep,
        },
      },
      releases: {
        item: 'release',
        items: 'releases',
        limit: 10,
        parts: { text: { name: 'release', limit: 80 } },
      },
      stories: {
        item: 'story',
        items: 'stories',
        limit: 200,
        parts: {
          text: { name: 'story', limit: 200 },
          step: { name: 'part of step', rowOf: 'steps' },
          release: { name: 'in release', rowOf: 'releases' },
        },
      },
    },
  });
  // The order of the rows and the columns in the CSV.
  expect(
    Object.entries(sheet.tables).map(([name, { parts }]) => [
      name,
      ...Object.keys(parts),
    ]),
  ).toEqual([
    ['activities', 'text', 'keep'],
    ['steps', 'text', 'activity', 'keep'],
    ['releases', 'text'],
    ['stories', 'text', 'step', 'release'],
  ]);
});

describe('R1 and R3: the status and the callout', () => {
  test.each([
    [
      'a new map',
      storyMap({}),
      'Add an activity',
      'What is the first thing people come to do?',
      'Add an activity',
      'activities',
    ],
    [
      'an activity without a name',
      small({ activities: ['Book', ''] }),
      'Fill in every name',
      'Activity 2 has no name. What do people do there?',
      'Go to activity 2',
      { row: 'a2', part: 'text' },
    ],
    [
      'a step with a name of only spaces',
      small({
        steps: [
          ['Choose a time', 1],
          ['   ', 2],
        ],
      }),
      'Fill in every name',
      'Step 2 has no name. What do people do there?',
      'Go to step 2',
      { row: 's2', part: 'text' },
    ],
    [
      'a release without a name',
      small({ releases: ['First version', ''] }),
      'Fill in every name',
      'Release 2 has no name. What will you call it?',
      'Go to release 2',
      { row: 'r2', part: 'text' },
    ],
    [
      'a story without text',
      small({
        stories: [
          ['Take an open spot', 1, 1],
          ['', 2, 1],
        ],
      }),
      'Fill in every name',
      'Story 2 has no text. What can people do with it?',
      'Go to story 2',
      { row: 't2', part: 'text' },
    ],
    [
      'AC-12: an activity without a step',
      small({
        steps: [['Choose a time', 1]],
        stories: [['Take an open spot', 1, 1]],
      }),
      'Give every activity a step',
      'What do people do first in "Pay"?',
      'Add a step',
      { add: 'steps', parts: { activity: 'a2' } },
    ],
    [
      'a step without an activity',
      small({
        activities: ['Pay'],
        steps: [['Pay with a card', 1], ['Choose a time']],
      }),
      'Say where it goes',
      'Which activity is "Choose a time" a part of?',
      'Go to step 2',
      { row: 's2', part: 'activity' },
    ],
    [
      'AC-15: a story without a step',
      small({ stories: [['Take an open spot', 1, 1], ['Pay with a card']] }),
      'Say where it goes',
      'Which step is "Pay with a card" for?',
      'Go to story 2',
      { row: 't2', part: 'step' },
    ],
    [
      'no releases',
      small({ releases: [], stories: [] }),
      'Add a release',
      'What should people get first?',
      'Add a release',
      'releases',
    ],
    [
      'AC-14: a step without a story',
      small({ stories: [['Pay in the app', 2, 1]] }),
      'Give every step a story',
      'Nothing is planned for "Choose a time". What do people need there? If it can wait, write why under "Leave it out because".',
      'Add a story',
      { add: 'stories', parts: { step: 's1' } },
    ],
    [
      'AC-15: a story without a release',
      small({
        stories: [
          ['Take an open spot', 1, 1],
          ['Pay with a card', 2],
        ],
      }),
      'Choose a release',
      'Which release does "Pay with a card" go in?',
      'Go to story 2',
      { row: 't2', part: 'release' },
    ],
    [
      'AC-18, AC-19: an activity without a story in the first release',
      small({
        steps: [
          ['Choose a time', 1],
          ['Pay with a card', 2],
          ['Get a receipt', 2],
        ],
        stories: [
          ['Take an open spot', 1, 1],
          ['Pay in the app', 2, 2],
          ['Send it by email', 3, 2],
        ],
      }),
      'Finish the first release',
      'With "First version", people get stuck at "Pay". What is the least they need there? If it can wait, write why under "Leave it out because".',
      'Add a story',
      { add: 'stories', parts: { release: 'r1', step: 's2' } },
    ],
  ])('%s', (_, map, status, message, action, goTo) => {
    expect(sheet.status(map)).toBe(status);
    expect(nextStep(map)).toEqual({ message, action, goTo });
  });

  test.each([
    ['the map in the spec', GYM],
    ['a small one', small({})],
  ])('%s is ready, without a callout', (_, map) => {
    expect(sheet.status(map)).toBe('Ready');
    expect(nextStep(map)).toBeNull();
  });
});

describe('R1: the first rule that fits wins', () => {
  test.each([
    [
      'no activities, and a step without a name',
      { activities: [], steps: [''], stories: [] },
      'Add an activity',
    ],
    [
      'a story without text, and an activity without a step',
      { steps: [['Choose a time', 1]], stories: [['', 1, 1]] },
      'Fill in every name',
    ],
    [
      'an activity without a step, and a step without an activity',
      { steps: [['Choose a time', 1], 'Pay with a card'] },
      'Give every activity a step',
    ],
    [
      'a story without a step, and no releases',
      { releases: [], stories: ['Take an open spot'] },
      'Say where it goes',
    ],
    [
      'no releases, and steps without a story',
      { releases: [], stories: [] },
      'Add a release',
    ],
    [
      'a step without a story, and a story without a release',
      { stories: [['Take an open spot', 1]] },
      'Give every step a story',
    ],
    [
      'a story without a release, and nothing in the first one',
      {
        stories: [
          ['Take an open spot', 1, 1],
          ['Pay in the app', 2],
        ],
      },
      'Choose a release',
    ],
  ])('%s', (_, changes, status) => {
    expect(statusOf(changes)).toBe(status);
  });

  test.each([
    [
      'an activity before a step',
      { activities: ['Book', ''], steps: [''] },
      'Activity 2 has no name. What do people do there?',
    ],
    [
      'a step before a release',
      { steps: [['Choose a time', 1], ''], releases: [''] },
      'Step 2 has no name. What do people do there?',
    ],
    [
      'a release before a story',
      { releases: ['First version', ''], stories: [''] },
      'Release 2 has no name. What will you call it?',
    ],
    [
      'the first of two stories',
      { stories: [['Take an open spot', 1, 1], '', ' '] },
      'Story 2 has no text. What can people do with it?',
    ],
    [
      'a step without an activity before a story without a step',
      {
        activities: ['Book'],
        steps: [['Choose a time', 1], 'Pay with a card'],
        stories: ['Take an open spot'],
      },
      'Which activity is "Pay with a card" a part of?',
    ],
  ])('with the same status: %s', (_, changes, message) => {
    expect(nextStep(small(changes)).message).toBe(message);
  });
});

describe('leaving something out', () => {
  // The third step has no story.
  const steps = (...keep) => ({
    steps: [...SMALL.steps, ['Get a receipt', 2, ...keep]],
  });
  // Nothing for "Pay" in the first release.
  const pay = (...keep) => ({
    activities: ['Book', ['Pay', ...keep]],
    stories: [
      ['Take an open spot', 1, 1],
      ['Pay in the app', 2, 2],
    ],
  });

  test.each([
    ['AC-14: a step without a reason', steps(), 'Give every step a story'],
    ['AC-14: a step with a reason', steps('They get one by email'), 'Ready'],
    ['a step with only spaces', steps('   '), 'Give every step a story'],
    ['AC-18: an activity without a reason', pay(), 'Finish the first release'],
    ['AC-20: an activity with a reason', pay('They pay at the desk'), 'Ready'],
    ['an activity with only spaces', pay('  '), 'Finish the first release'],
  ])('%s', (_, changes, status) => {
    expect(statusOf(changes)).toBe(status);
  });

  test('the reason of an activity counts for its steps too', () => {
    expect(
      statusOf({ activities: ['Book', 'Pay', ['Cancel', 'Call us for now']] }),
    ).toBe('Ready');
    expect(
      statusOf({
        activities: ['Book', ['Pay', 'They pay at the desk']],
        stories: [['Take an open spot', 1, 1]],
      }),
    ).toBe('Ready');
  });

  test('an activity with a reason beside each step needs none of its own', () => {
    const steps = [
      ['Choose a time', 1],
      ['Pay with a card', 2, 'They pay at the desk'],
    ];
    const stories = [['Take an open spot', 1, 1]];
    expect(statusOf({ steps, stories })).toBe('Ready');
    expect(statusOf({ steps: [...steps, ['Get a receipt', 2]], stories })).toBe(
      'Give every step a story',
    );
  });

  test('AC-19: the new story goes to a step that was not left out', () => {
    const { goTo } = nextStep(
      small({
        steps: [
          ['Choose a time', 1],
          ['Get a receipt', 2, 'They get one by email'],
          ['Pay with a card', 2],
        ],
        stories: [
          ['Take an open spot', 1, 1],
          ['Pay in the app', 3, 2],
        ],
      }),
    );
    expect(goTo.parts.step).toBe('s3');
  });
});

describe('R9: the first release', () => {
  test('a story in any step of an activity is enough', () => {
    expect(
      statusOf({
        steps: [...SMALL.steps, ['Get a receipt', 2]],
        stories: [
          ['Take an open spot', 1, 1],
          ['Pay in the app', 2, 2],
          ['Send it by email', 3, 1],
        ],
      }),
    ).toBe('Ready');
  });

  test('later releases can leave activities out', () => {
    expect(
      statusOf({ stories: [...SMALL.stories, ['Book for a friend', 1, 2]] }),
    ).toBe('Ready');
  });

  test('AC-21: it is the one at the top', () => {
    const map = small({
      stories: [...SMALL.stories, ['Book for a friend', 1, 2]],
    });
    const moved = moveRow(map, 'releases', 'r2', 1);
    expect(sheet.status(moved)).toBe('Finish the first release');
    expect(nextStep(moved)).toEqual({
      message:
        'With "Summer", people get stuck at "Pay". What is the least they need there? If it can wait, write why under "Leave it out because".',
      action: 'Add a story',
      goTo: { add: 'stories', parts: { release: 'r2', step: 's2' } },
    });
    expect(sheet.status(moveRow(moved, 'releases', 'r1', 1))).toBe('Ready');
  });
});

describe('R4: the counts', () => {
  const words = (map) => counts(map).map((one) => `${one.count} ${one.words}`);

  test.each([
    [
      'the map in the spec',
      GYM,
      ['3 activities', '3 steps', '4 stories', '2 in the first release'],
    ],
    [
      'a new map',
      storyMap({}),
      ['0 activities', '0 steps', '0 stories', '0 in the first release'],
    ],
    [
      'one of each',
      storyMap({
        activities: ['Book'],
        steps: [['Choose a time', 1]],
        releases: ['First version'],
        stories: [['Take an open spot', 1, 1]],
      }),
      ['1 activity', '1 step', '1 story', '1 in the first release'],
    ],
    [
      'stories without a release',
      small({ releases: [], stories: [['Take an open spot', 1]] }),
      ['2 activities', '2 steps', '1 story', '0 in the first release'],
    ],
  ])('%s', (_, map, expected) => {
    expect(words(map)).toEqual(expected);
  });
});

describe('R7: deleting a row that others point to', () => {
  test.each([
    ['activities', 'a1', 'steps', 'activity', ['', 'a2', 'a3']],
    ['steps', 's1', 'stories', 'step', ['', '', 's2', 's3']],
    ['releases', 'r1', 'stories', 'release', ['', 'r2', '', 'r2']],
  ])('%s', (table, id, others, part, left) => {
    const deleted = deleteRows(sheet, GYM, table, [id]);
    expect(deleted[others].map((row) => row[part])).toEqual(left);
    const held = holdRow(sheet, GYM, table, id);
    expect(restoreRow(sheet, deleted, held)).toEqual(GYM);
  });
});

test('AC-4: a copy points to rows of its own', () => {
  let count = 0;
  const copy = copyItem(sheet, GYM, () => `new${(count += 1)}`, '');
  expect(copy.title).toBe('Copy of Book a class at the gym');
  expect(copy.steps[1].activity).toBe(copy.activities[1].id);
  expect(copy.stories[1].step).toBe(copy.steps[0].id);
  expect(copy.stories[1].release).toBe(copy.releases[1].id);
  expect(copy.stories[1].release).not.toBe('r2');
  expect(sheet.status(copy)).toBe('Ready');
});
