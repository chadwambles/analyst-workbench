import { createItem, newRow } from '../../lib/sheet/work.js';
import { sheet } from './logic.js';

// A map for the tests of this tool. activities: text, or [text, keep]. steps:
// [text, activity, keep]. releases: text. stories: [text, step, release]. An
// activity, a step or a release is its number, and 0 is none. The ids are a1, s1,
// r1 and t1, and so on.
export function storyMap(
  { activities = [], steps = [], releases = [], stories = [] },
  title = 'Gym',
) {
  const idOf = (letter, number) => (number ? `${letter}${number}` : '');
  const rowsOf = (table, letter, all, partsOf) =>
    all.map((one, index) =>
      newRow(
        sheet,
        table,
        idOf(letter, index + 1),
        partsOf(...(Array.isArray(one) ? one : [one])),
      ),
    );
  return {
    ...createItem(sheet, title, '2027-05-20T09:00:00.000Z'),
    title,
    activities: rowsOf('activities', 'a', activities, (text, keep = '') => ({
      text,
      keep,
    })),
    steps: rowsOf('steps', 's', steps, (text, activity = 0, keep = '') => ({
      text,
      activity: idOf('a', activity),
      keep,
    })),
    releases: rowsOf('releases', 'r', releases, (text) => ({ text })),
    stories: rowsOf('stories', 't', stories, (text, step = 0, release = 0) => ({
      text,
      step: idOf('s', step),
      release: idOf('r', release),
    })),
  };
}

// The map under "Exports" in the spec.
export const GYM = storyMap(
  {
    activities: [
      'Find a class',
      'Book it',
      ['Pay', 'People pay at the desk for now'],
    ],
    steps: [
      ['See the class schedule', 1],
      ['Choose a time', 2],
      ['Pay with a card', 3],
    ],
    releases: ['First version', 'Summer'],
    stories: [
      ['See every class with its time', 1, 1],
      ['Show only yoga', 1, 2],
      ['Take an open spot', 2, 1],
      ['Pay in the app', 3, 2],
    ],
  },
  'Book a class at the gym',
);

export const GYM_TEXT = `## Book a class at the gym

### Activities

| Activity | Leave it out because |
| --- | --- |
| Find a class |  |
| Book it |  |
| Pay | People pay at the desk for now |

### Steps

| Step | Part of activity | Leave it out because |
| --- | --- | --- |
| See the class schedule | 1. Find a class |  |
| Choose a time | 2. Book it |  |
| Pay with a card | 3. Pay |  |

### Releases

| Release |
| --- |
| First version |
| Summer |

### Stories

| Story | Part of step | In release |
| --- | --- | --- |
| See every class with its time | 1. See the class schedule | 1. First version |
| Show only yoga | 1. See the class schedule | 2. Summer |
| Take an open spot | 2. Choose a time | 1. First version |
| Pay in the app | 3. Pay with a card | 2. Summer |
`;

// What "Copy map" copies of it.
export const GYM_COPY = `## First version

### Find a class

- See the class schedule
  - See every class with its time

### Book it

- Choose a time
  - Take an open spot

## Summer

### Find a class

- See the class schedule
  - Show only yoga

### Pay

- Pay with a card
  - Pay in the app`;

// A small Ready map: two activities with a step each, and a story in both.
export const SMALL = {
  activities: ['Book', 'Pay'],
  steps: [
    ['Choose a time', 1],
    ['Pay with a card', 2],
  ],
  releases: ['First version', 'Summer'],
  stories: [
    ['Take an open spot', 1, 1],
    ['Pay in the app', 2, 1],
  ],
};
