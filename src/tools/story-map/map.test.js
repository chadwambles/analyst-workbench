import { describe, expect, test } from 'vitest';
import { moveRow } from '../../lib/sheet/work.js';
import { mapOf, mapText } from './map.js';
import { GYM, GYM_COPY, SMALL, storyMap } from './testMap.js';

const small = (changes) => storyMap({ ...SMALL, ...changes });
const storiesOf = (map) =>
  mapOf(map).activities.flatMap(({ steps }) =>
    steps.flatMap(({ stories }) => stories.map(({ text }) => text)),
  );

describe('R10: the map', () => {
  test('AC-22: each story is under its step, with its release', () => {
    expect(mapOf(GYM)).toEqual({
      activities: [
        {
          id: 'a1',
          text: 'Find a class',
          note: '',
          steps: [
            {
              id: 's1',
              text: 'See the class schedule',
              note: '',
              stories: [
                {
                  id: 't1',
                  text: 'See every class with its time',
                  release: 'r1',
                },
                { id: 't2', text: 'Show only yoga', release: 'r2' },
              ],
            },
          ],
        },
        {
          id: 'a2',
          text: 'Book it',
          note: '',
          steps: [
            {
              id: 's2',
              text: 'Choose a time',
              note: '',
              stories: [{ id: 't3', text: 'Take an open spot', release: 'r1' }],
            },
          ],
        },
        {
          id: 'a3',
          text: 'Pay',
          note: 'Left out of the first release: People pay at the desk for now',
          steps: [
            {
              id: 's3',
              text: 'Pay with a card',
              note: '',
              stories: [{ id: 't4', text: 'Pay in the app', release: 'r2' }],
            },
          ],
        },
      ],
      releases: [
        { id: 'r1', text: 'First version' },
        { id: 'r2', text: 'Summer' },
      ],
      noRelease: false,
      notOnMap: '',
    });
  });

  test('a new map has nothing on it', () => {
    expect(mapOf(storyMap({}))).toEqual({
      activities: [],
      releases: [],
      noRelease: false,
      notOnMap: '',
    });
  });

  test('only activities with a name are on it', () => {
    const { activities } = mapOf(storyMap({ activities: ['', 'Pay', '  '] }));
    expect(activities.map(({ id }) => id)).toEqual(['a2']);
  });

  test('AC-17: the order is that of the tables', () => {
    const map = small({
      stories: [
        ['One', 1, 1],
        ['Two', 1, 1],
        ['Three', 1, 1],
      ],
    });
    expect(storiesOf(map)).toEqual(['One', 'Two', 'Three']);
    expect(storiesOf(moveRow(map, 'stories', 't3', 1))).toEqual([
      'Three',
      'One',
      'Two',
    ]);
    const ids = (moved) => mapOf(moved).activities.map(({ id }) => id);
    expect(ids(moveRow(map, 'activities', 'a2', 1))).toEqual(['a2', 'a1']);
  });

  test.each([
    ['without a story', ['Get a receipt', 2], 'No story yet'],
    ['with only spaces', ['Get a receipt', 2, '  '], 'No story yet'],
    [
      'AC-14: with a reason',
      ['Get a receipt', 2, 'They get one by email'],
      'Left out: They get one by email',
    ],
  ])('a step %s', (_, step, note) => {
    const { activities } = mapOf(small({ steps: [...SMALL.steps, step] }));
    expect(activities[1].steps.map((one) => one.note)).toEqual(['', note]);
  });

  test.each([
    ['without a reason', 'Pay', 'Nothing in the first release'],
    ['with only spaces', ['Pay', '  '], 'Nothing in the first release'],
    [
      'AC-20: with a reason',
      ['Pay', 'They pay at the desk'],
      'Left out of the first release: They pay at the desk',
    ],
  ])('an activity with nothing in the first release, %s', (_, pay, note) => {
    const { activities } = mapOf(
      small({
        activities: ['Book', pay],
        stories: [
          ['Take an open spot', 1, 1],
          ['Pay in the app', 2, 2],
        ],
      }),
    );
    expect(activities.map((one) => one.note)).toEqual(['', note]);
  });

  test.each([
    [
      'every step left out',
      [
        ['Pay', 2, ' No card yet '],
        ['Tip', 2, 'Later'],
      ],
      '',
    ],
    [
      'one step left out',
      [
        ['Pay', 2, 'No card yet'],
        ['Tip', 2],
      ],
      'Nothing in the first release',
    ],
    [
      'only a step of another activity left out',
      [['Rate', 1, 'Later']],
      'Nothing in the first release',
    ],
  ])('an activity with %s', (_, own, note) => {
    const map = small({
      activities: [' Book ', 'Pay'],
      steps: [[' Choose ', 1], ...own],
      stories: [[' Take ', 1, 1]],
    });
    const [book, pay] = mapOf(map).activities;
    expect(pay.note).toBe(note);
    // Spaces around a text are not shown.
    expect([book.text, book.steps[0].text]).toEqual(['Book', 'Choose']);
    expect(pay.steps.map((step) => step.note)).toEqual(
      own
        .filter(([, activity]) => activity === 2)
        .map(([, , keep]) =>
          keep ? `Left out: ${keep.trim()}` : 'No story yet',
        ),
    );
  });

  test('a reason has no spaces around it', () => {
    const { activities } = mapOf(
      small({ activities: ['Book', ['Pay', ' At the desk ']], stories: [] }),
    );
    expect(activities[1].note).toBe(
      'Left out of the first release: At the desk',
    );
  });

  test('AC-21: another release at the top is the first one', () => {
    const { activities, releases } = mapOf(moveRow(GYM, 'releases', 'r2', 1));
    expect(releases.map(({ text }) => text)).toEqual([
      'Summer',
      'First version',
    ]);
    // Only "Book it" has nothing in "Summer".
    expect(activities.map(({ note }) => note)).toEqual([
      '',
      'Nothing in the first release',
      '',
    ]);
  });

  test('a story on the map without a release needs the last row', () => {
    const map = mapOf(small({ stories: [['Take an open spot', 1]] }));
    expect(map.noRelease).toBe(true);
    expect(map.activities[0].steps[0].stories).toEqual([
      { id: 't1', text: 'Take an open spot', release: '' },
    ]);
    // This one is not on the map.
    expect(mapOf(small({ stories: ['Take an open spot'] })).noRelease).toBe(
      false,
    );
  });
});

describe('AC-25: what is not on the map yet', () => {
  test.each([
    [
      'two stories and a step, as in the spec',
      {
        steps: [...SMALL.steps, 'Get a receipt'],
        stories: [
          ['One', 1, 1],
          'Two',
          ['Three', 1, 1],
          ['Four', 2, 1],
          ['Five', 2, 1],
          'Six',
        ],
      },
      'Not on the map yet: stories 2, 6 and step 3.',
    ],
    [
      'one story',
      { stories: [...SMALL.stories, 'Three'] },
      'Not on the map yet: story 3.',
    ],
    [
      'one step',
      { steps: [...SMALL.steps, 'Get a receipt'] },
      'Not on the map yet: step 3.',
    ],
    [
      'one of each',
      {
        steps: [...SMALL.steps, 'Get a receipt'],
        stories: [...SMALL.stories, 'Three'],
      },
      'Not on the map yet: story 3 and step 3.',
    ],
  ])('%s', (_, changes, line) => {
    expect(mapOf(small(changes)).notOnMap).toBe(line);
  });
});

describe('R11: the text of "Copy map"', () => {
  test('AC-26: a heading for each release, without what has no story in it', () => {
    expect(mapText(GYM).trimEnd()).toBe(GYM_COPY);
  });

  test('stories without a release come last', () => {
    const map = small({
      stories: [
        ['Book for a friend', 1],
        ['Take an open spot', 1, 1],
        ['Pay in the app', 2, 2],
        ['Pay later', 2],
      ],
    });
    expect(mapText(map).trimEnd()).toBe(`## First version

### Book

- Choose a time
  - Take an open spot

## Summer

### Pay

- Pay with a card
  - Pay in the app

## No release yet

### Book

- Choose a time
  - Book for a friend

### Pay

- Pay with a card
  - Pay later`);
  });

  test('typed symbols stay as they are', () => {
    const map = small({ stories: [['Show *new* <b>classes</b>', 1, 1]] });
    expect(mapText(map)).toContain('  - Show \\*new\\* \\<b\\>classes\\</b\\>');
  });

  test('steps and stories of one activity stay under one heading', () => {
    const map = storyMap({
      activities: ['Pay'],
      steps: [
        ['Pay with a card', 1],
        ['Get a receipt', 1],
      ],
      releases: ['First version'],
      stories: [
        ['Pay in the app', 1, 1],
        ['Send it by email', 2, 1],
        ['Pay with a saved card', 1, 1],
      ],
    });
    expect(mapText(map).trimEnd()).toBe(`## First version

### Pay

- Pay with a card
  - Pay in the app
  - Pay with a saved card
- Get a receipt
  - Send it by email`);
  });
});
