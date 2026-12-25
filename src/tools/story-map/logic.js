// The rules from specs/story-map.md. map.js has the map itself. src/lib/sheet/
// holds, saves, exports and imports the maps.
import { isFilled } from '../../lib/sheet/work.js';
import { stuckAt } from './map.js';

export const STATUS = {
  noActivities: 'Add an activity',
  noName: 'Fill in every name',
  noStep: 'Give every activity a step',
  noPlace: 'Say where it goes',
  noReleases: 'Add a release',
  noStory: 'Give every step a story',
  noRelease: 'Choose a release',
  stuck: 'Finish the first release',
  ready: 'Ready',
};

// Each table, in the order in which they are looked at.
const TABLES = [
  ['activities', 'activity', 'has no name. What do people do there?'],
  ['steps', 'step', 'has no name. What do people do there?'],
  ['releases', 'release', 'has no name. What will you call it?'],
  ['stories', 'story', 'has no text. What can people do with it?'],
];
const capital = (words) => words[0].toUpperCase() + words.slice(1);

// The button that goes to a part of a row.
const goTo = (map, table, row, part) => ({
  action: `Go to ${sheet.tables[table].item} ${map[table].indexOf(row) + 1}`,
  goTo: { row: row.id, part },
});
const quoted = ({ text }) => `"${text.trim()}"`;

function nameGap(map) {
  for (const [table, one, question] of TABLES) {
    const row = map[table].find(({ text }) => !isFilled(text));
    if (row) {
      return {
        status: 'noName',
        message: `${capital(one)} ${map[table].indexOf(row) + 1} ${question}`,
        ...goTo(map, table, row, 'text'),
      };
    }
  }
  return null;
}

function placeGap(map) {
  const { activities, steps, stories } = map;
  const bare = activities.find(
    ({ id, keep }) =>
      !isFilled(keep) && !steps.some(({ activity }) => activity === id),
  );
  if (bare) {
    return {
      status: 'noStep',
      message: `What do people do first in ${quoted(bare)}?`,
      action: 'Add a step',
      goTo: { add: 'steps', parts: { activity: bare.id } },
    };
  }
  const step = steps.find(({ activity }) => !activity);
  if (step) {
    return {
      status: 'noPlace',
      message: `Which activity is ${quoted(step)} a part of?`,
      ...goTo(map, 'steps', step, 'activity'),
    };
  }
  const story = stories.find((one) => !one.step);
  return (
    story && {
      status: 'noPlace',
      message: `Which step is ${quoted(story)} for?`,
      ...goTo(map, 'stories', story, 'step'),
    }
  );
}

// The first step of an activity, before one that was left out with a reason.
function stepFor({ id }, steps) {
  const own = steps.filter(({ activity }) => activity === id);
  return own.find(({ keep }) => !isFilled(keep)) ?? own[0];
}

function releaseGap(map) {
  const { steps, releases, stories } = map;
  if (releases.length === 0) {
    return {
      status: 'noReleases',
      message: 'What should people get first?',
      action: 'Add a release',
      goTo: 'releases',
    };
  }
  const leftOut = new Set(
    map.activities.filter(({ keep }) => isFilled(keep)).map(({ id }) => id),
  );
  const step = steps.find(
    ({ id, activity, keep }) =>
      !isFilled(keep) &&
      !leftOut.has(activity) &&
      !stories.some((story) => story.step === id),
  );
  if (step) {
    return {
      status: 'noStory',
      message: `Nothing is planned for ${quoted(step)}. What do people need there? If it can wait, write why under "Leave it out because".`,
      action: 'Add a story',
      goTo: { add: 'stories', parts: { step: step.id } },
    };
  }
  const story = stories.find(({ release }) => !release);
  if (story) {
    return {
      status: 'noRelease',
      message: `Which release does ${quoted(story)} go in?`,
      ...goTo(map, 'stories', story, 'release'),
    };
  }
  // With a reason beside each of its steps, it needs none of its own.
  const stuck = stuckAt(map).find(
    ({ id, keep }) =>
      !isFilled(keep) &&
      steps.some((one) => one.activity === id && !isFilled(one.keep)),
  );
  return (
    stuck && {
      status: 'stuck',
      message: `With ${quoted(releases[0])}, people get stuck at ${quoted(stuck)}. What is the least they need there? If it can wait, write why under "Leave it out because".`,
      action: 'Add a story',
      goTo: {
        add: 'stories',
        parts: {
          release: releases[0].id,
          step: stepFor(stuck, steps).id,
        },
      },
    }
  );
}

// R1. The most important thing that is missing: { status, message, action, goTo },
// or nothing.
function firstGap(map) {
  if (map.activities.length === 0) {
    return {
      status: 'noActivities',
      message: 'What is the first thing people come to do?',
      action: 'Add an activity',
      goTo: 'activities',
    };
  }
  return nameGap(map) ?? placeGap(map) ?? releaseGap(map);
}

// R3. What to do next: { message, action, goTo }, or null when it is Ready.
export function nextStep(map) {
  const gap = firstGap(map);
  return gap
    ? { message: gap.message, action: gap.action, goTo: gap.goTo }
    : null;
}

// R4.
export function counts({ activities, steps, releases, stories }) {
  const first = stories.filter(
    ({ release }) => release && release === releases[0].id,
  );
  const words = (rows, one, many) => (rows.length === 1 ? one : many);
  return [
    {
      id: 'activities',
      count: activities.length,
      words: words(activities, 'activity', 'activities'),
    },
    { id: 'steps', count: steps.length, words: words(steps, 'step', 'steps') },
    {
      id: 'stories',
      count: stories.length,
      words: words(stories, 'story', 'stories'),
    },
    { id: 'first', count: first.length, words: 'in the first release' },
  ];
}

const KEEP = { name: 'leave it out because', limit: 200 };

export const sheet = {
  key: 'maps',
  item: 'map',
  items: 'maps',
  untitled: 'Untitled map',
  column: 'map',
  example: 'Book a class at the gym',
  main: 'stories',
  fields: {},
  tables: {
    activities: {
      item: 'activity',
      items: 'activities',
      limit: 15,
      parts: { text: { name: 'activity', limit: 80 }, keep: KEEP },
    },
    steps: {
      item: 'step',
      items: 'steps',
      limit: 60,
      parts: {
        text: { name: 'step', limit: 80 },
        activity: {
          name: 'part of activity',
          label: 'activity',
          rowOf: 'activities',
        },
        keep: KEEP,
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
        step: { name: 'part of step', label: 'step', rowOf: 'steps' },
        release: { name: 'in release', label: 'release', rowOf: 'releases' },
      },
    },
  },
  ready: STATUS.ready,
  status: (map) => STATUS[firstGap(map)?.status ?? 'ready'],
};
