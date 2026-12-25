// The rules from specs/story-splitter.md. slices.js has the ones about slices.
// src/lib/sheet/ holds, saves, exports and imports the stories.
import { isFilled, isSameText } from '../../lib/sheet/work.js';
import { asStory, isOnlyLayer, isStory, WAYS, waysOf } from './slices.js';

export const STATUS = {
  unfinished: 'Finish the story',
  none: 'Add a slice',
  noText: 'Name every slice',
  twice: 'Say it once',
  layer: 'Cut it another way',
  noGain: 'Say what each one gives',
  noWay: 'Say how you cut it',
  onlyOne: 'Cut it again',
  ready: 'Ready',
};

const FIELDS = {
  who: 'Who is this story for?',
  what: 'What do they want to do?',
  why: 'Why do they want it? A slice can only be judged by that.',
};

const addSlice = (message) => ({
  message,
  action: 'Add a slice',
  goTo: { add: 'slices', parts: {} },
});

// What to look for in the slices, in the order of R1. find gets the slice, its
// index and all slices.
const CHECKS = [
  {
    status: STATUS.noText,
    find: ({ text }) => !isFilled(text),
    part: 'text',
    ask: (number) =>
      `Slice ${number} has no text. What can somebody do with it?`,
  },
  {
    status: STATUS.twice,
    find: ({ text }, index, slices) => firstSame(slices, text) < index,
    part: 'text',
    ask: (number, { text }, slices) =>
      `Slices ${firstSame(slices, text) + 1} and ${number} are the same. What is the difference?`,
  },
  {
    status: STATUS.layer,
    find: isOnlyLayer,
    part: 'text',
    ask: (number, { text }) =>
      `Slice ${number}, "${text.trim()}", is a layer. Nobody can do anything with it yet. What could somebody do first?`,
  },
  {
    status: STATUS.noGain,
    find: ({ gives }) => !isFilled(gives),
    part: 'gives',
    ask: (number) =>
      `What does somebody get from slice ${number}, when it is the only one that is there?`,
  },
  {
    status: STATUS.noWay,
    find: ({ by }) => by === '',
    part: 'by',
    ask: (number) =>
      `How did you cut slice ${number}: by path, rule, data, role or step?`,
  },
];

function firstSame(slices, text) {
  return slices.findIndex((slice) => isSameText(slice.text, text));
}

function firstGap(story) {
  const field = Object.keys(FIELDS).find((part) => !isFilled(story[part]));
  if (field) {
    return {
      status: STATUS.unfinished,
      message: FIELDS[field],
      action: `Go to ${field}`,
      goTo: { part: field },
    };
  }
  const { slices } = story;
  if (slices.length === 0) {
    return {
      status: STATUS.none,
      ...addSlice('What is the smallest part that already helps somebody?'),
    };
  }
  for (const { status, find, part, ask } of CHECKS) {
    const index = slices.findIndex(find);
    if (index !== -1) {
      return {
        status,
        message: ask(index + 1, slices[index], slices),
        action: `Go to slice ${index + 1}`,
        goTo: { row: slices[index].id, part },
      };
    }
  }
  return slices.length === 1
    ? {
        status: STATUS.onlyOne,
        ...addSlice(
          'One slice is not a split. What did you leave out of it? That is the next one.',
        ),
      }
    : null;
}

// R1.
export const storyStatus = (story) => firstGap(story)?.status ?? STATUS.ready;

// R3. What to do next: { message, action, goTo }, or null when it is Ready.
export function nextStep(story) {
  const gap = firstGap(story);
  if (!gap) return null;
  const { message, action, goTo } = gap;
  return { message, action, goTo };
}

// R4.
export function counts(story) {
  const { slices } = story;
  const open = slices.filter(({ gives }) => !isFilled(gives)).length;
  return [
    {
      id: 'slices',
      count: slices.length,
      words: slices.length === 1 ? 'slice' : 'slices',
    },
    {
      id: 'ways',
      count: waysOf(story).filter(({ numbers }) => numbers.length > 0).length,
      words: `of ${WAYS.length} ways`,
    },
    {
      id: 'open',
      count: open,
      words: open === 1 ? 'gives nothing yet' : 'give nothing yet',
    },
  ];
}

export const sheet = {
  key: 'stories',
  item: 'story',
  items: 'stories',
  untitled: 'Untitled story',
  column: 'title',
  example: 'Order online',
  fields: {
    who: { name: 'who', limit: 80 },
    what: { name: 'what', limit: 200 },
    why: { name: 'why', limit: 200 },
  },
  tables: {
    slices: {
      item: 'slice',
      items: 'slices',
      limit: 30,
      parts: {
        text: { name: 'slice', limit: 200 },
        by: {
          name: 'cut by',
          choices: Object.fromEntries(WAYS.map(({ id, name }) => [id, name])),
        },
        gives: { name: 'what it gives', limit: 200 },
        who: { name: 'for', limit: 80 },
        keep: { name: 'why it can stay', limit: 240, isNew: true },
      },
    },
  },
  ready: STATUS.ready,
  status: storyStatus,
  worked: {
    rows: {
      slices: {
        'as a story': (story, slice) =>
          isStory(slice) ? asStory(story, slice) : '',
      },
    },
  },
};
