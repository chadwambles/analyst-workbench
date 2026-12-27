// The rules from specs/timeline-builder.md. dates.js reads the dates, findings.js finds
// what may be wrong, and drawing.js says where everything goes. src/lib/sheet/ holds,
// saves, exports and imports.
import { countOf, fromGaps } from '../../lib/sheet/gaps.js';
import { isFilled } from '../../lib/sheet/work.js';
import { inQuotes } from '../../lib/words.js';
import { dateWords, hasYear, readDate, whenWords } from './dates.js';
import {
  badDates,
  datesAt,
  foundAt,
  gapWords,
  inOrder,
  placed,
} from './findings.js';

export const STATUS = {
  none: 'Add an event',
  noName: 'Name every event',
  noPartName: 'Name every lane and era',
  badDate: 'Fix a date',
  noDate: 'Say when',
  end: 'Check an end',
  two: 'Two things at once',
  era: 'Look at the eras',
  twin: 'The same event twice',
  gap: 'Explain the gap',
  ready: 'Ready',
};

export const isKept = ({ why }) => isFilled(why);

const unnamed = (table, one) => ({
  status: STATUS.noPartName,
  table,
  when: ({ name }) => !isFilled(name),
  ask: (row, number) => `${one} ${number} has no name.`,
  part: 'name',
});

// "March 4 or April 3", without the year, which is the same.
const eitherWords = (options) =>
  options.map((date) => dateWords(date).replace(/, \d+$/, '')).join(' or ');

const HOW = 'That can\'t be read. Write it like "March 14, 2027".';

// What to say about a date that can't be used. isEra: an era needs both.
function badDateWords(row, { part, kind }, isEra) {
  const name = inQuotes(row.name);
  const typed = row[part].trim();
  const does = part === 'start' ? 'starts' : 'ends';
  if (kind === 'empty') {
    return `When does ${name} ${part}? An era needs a start and an end.`;
  }
  if (kind === 'order') {
    return `${name} ends ${whenWords(readDate(row.end))}, before it starts ${whenWords(readDate(row.start))}.`;
  }
  if (kind === 'either') {
    return `${name} ${does} on ${typed}. Is that ${eitherWords(readDate(typed).options)}?`;
  }
  if (kind === 'impossible') {
    // "2027-13" and "13/2027" have no day.
    const isMonth = /^(\d{4}-\d{1,2}|\d{1,2}\/\d{4})$/.test(typed);
    return isMonth
      ? `${name} ${does} in ${typed}. That month doesn't exist.`
      : `${name} ${does} on ${typed}. That day doesn't exist.`;
  }
  if (kind === 'early') {
    return `${name} ${does} "${typed}". A timeline here can't go back before the year 1.`;
  }
  return hasYear(typed)
    ? `${name} ${does} "${typed}". ${HOW}`
    : `${name} ${does} "${typed}". ${isEra ? 'An era' : 'A timeline'} needs a year at least.`;
}

const badDateIn = (table) => {
  const at = (index, timeline) =>
    badDates(timeline).find(
      (one) => one.table === table && one.index === index,
    );
  return {
    status: STATUS.badDate,
    table,
    when: (row, index, rows, timeline) => Boolean(at(index, timeline)),
    ask: (row, number, timeline) =>
      badDateWords(row, at(number - 1, timeline), table === 'eras'),
    part: (row, number, timeline) => at(number - 1, timeline).part,
  };
};

// One that a reason closes.
const found = (id, part, ask) => {
  const at = (index, timeline) =>
    foundAt(timeline, index).find((one) => one.id === id);
  return {
    status: STATUS[id],
    table: 'events',
    when: (event, index, events, timeline) =>
      !isKept(event) && Boolean(at(index, timeline)),
    ask: (event, number, timeline) =>
      ask(inQuotes(event.name), at(number - 1, timeline), timeline, number - 1),
    part: (event, number, timeline) => at(number - 1, timeline).part ?? part,
  };
};

// R1 and R3.
const { status, nextStep } = fromGaps(
  [
    {
      status: STATUS.none,
      when: ({ events }) => events.length === 0,
      ask: 'What happened first?',
      action: 'Add an event',
      goTo: 'events',
    },
    {
      status: STATUS.noName,
      table: 'events',
      when: ({ name }) => !isFilled(name),
      ask: (event, number) => `Event ${number} has no title. What happened?`,
      part: 'name',
    },
    unnamed('lanes', 'Lane'),
    unnamed('eras', 'Era'),
    badDateIn('events'),
    badDateIn('eras'),
    found('noDate', 'start', (name, { part }, { events }, index) => {
      const typed = events[index][part].trim();
      return typed === ''
        ? `When was ${name}? Only events with a date are on the timeline.`
        : `${name} ${part === 'start' ? 'starts' : 'ends'} "${typed}". ${hasYear(typed) ? HOW : 'A timeline needs a year at least.'} Or say why it can stay.`;
    }),
    found('end', 'end', (name, one, timeline, index) => {
      const { start, end } = datesAt(timeline, index);
      return `${name} ends ${whenWords(end)}, before it starts ${whenWords(start)}.`;
    }),
    found('two', 'start', (name, { other }, { events, lanes }, index) => {
      const lane = lanes.find(({ id }) => id === events[index].lane);
      return `${inQuotes(events[other].name)} and ${name} are at the same time, and ${inQuotes(lane.name)} does one thing at a time.`;
    }),
    found(
      'era',
      'start',
      (name) => `${name} is not in any of your eras. Is its date right?`,
    ),
    found(
      'twin',
      'name',
      (name, one, timeline, index) =>
        `${name} is there twice, both ${whenWords(datesAt(timeline, index).start)}.`,
    ),
    found(
      'gap',
      'why',
      (name, { from }, timeline, index) =>
        `Nothing happens between ${gapWords(timeline, index, from)}. Is something missing?`,
    ),
  ],
  {
    rowNames: { events: 'event', lanes: 'lane', eras: 'era' },
    ready: STATUS.ready,
  },
);
export { nextStep };

// Whether an event has something open.
const isOpen = (timeline, index) =>
  badDates(timeline).some(
    (one) => one.table === 'events' && one.index === index,
  ) ||
  (!isKept(timeline.events[index]) && foundAt(timeline, index).length > 0);

// The rows with something open, for the sign after their numbers.
export const openRows = (timeline) =>
  [
    ...timeline.events.filter((_, index) => isOpen(timeline, index)),
    ...badDates(timeline)
      .filter(({ table }) => table === 'eras')
      .map(({ index }) => timeline.eras[index]),
  ].map(({ id }) => id);

// Whether the events are in order of time already.
export const isInOrder = (timeline) =>
  inOrder(timeline).events.every((event, at) => event === timeline.events[at]);

// R4.
export function counts(timeline) {
  const { events } = timeline;
  return [
    countOf('events', events.length, 'event'),
    countOf(
      'noDate',
      events.length - placed(timeline).length,
      'without a date',
      'without a date',
    ),
    countOf(
      'open',
      events.filter((_, index) => isOpen(timeline, index)).length,
      'to look at',
      'to look at',
    ),
  ];
}

// R3. The two dates that "3/4/2027" can be, in words, or none.
export const eitherAt = (event, part) =>
  (readDate(event[part]).options ?? []).map(dateWords);

export const COLORS = {
  green: 'Green',
  blue: 'Blue',
  purple: 'Purple',
  red: 'Red',
  orange: 'Orange',
  yellow: 'Yellow',
  brown: 'Brown',
  gray: 'Gray',
};
const start = { name: 'start', limit: 40 };
const end = { name: 'end', limit: 40 };
const color = { name: 'color', choices: COLORS };

export const sheet = {
  key: 'timelines',
  usual: 'events',
  item: 'timeline',
  items: 'timelines',
  untitled: 'Untitled timeline',
  column: 'timeline',
  example: 'Office move',
  fields: {
    layout: {
      name: 'layout',
      start: 'horizontal',
      choices: {
        horizontal: 'Horizontal',
        vertical: 'Vertical',
        swimlane: 'Swimlane',
        zigzag: 'Zigzag',
        storyline: 'Storyline',
        spine: 'Spine',
      },
    },
    theme: {
      name: 'theme',
      start: 'sage',
      choices: {
        sage: 'Sage',
        ocean: 'Ocean',
        plum: 'Plum',
        ember: 'Ember',
        slate: 'Slate',
        night: 'Night',
      },
    },
    today: {
      name: 'show today',
      start: 'yes',
      choices: { yes: 'Yes', no: 'No' },
    },
  },
  tables: {
    events: {
      item: 'event',
      items: 'events',
      limit: 300,
      parts: {
        name: { name: 'event', limit: 120, canStartWithNumber: true },
        start,
        end,
        lane: { name: 'lane', rowOf: 'lanes', isName: true, adds: true },
        detail: { name: 'detail', limit: 1000 },
        color,
        why: { name: 'keep it because', limit: 200 },
      },
    },
    lanes: {
      item: 'lane',
      items: 'lanes',
      limit: 10,
      parts: {
        name: { name: 'lane', column: 'event', limit: 60 },
        one: {
          name: 'one thing at a time',
          start: 'no',
          choices: { no: 'No', yes: 'Yes' },
        },
        color,
      },
    },
    eras: {
      item: 'era',
      items: 'eras',
      limit: 10,
      parts: {
        name: { name: 'era', column: 'event', limit: 60 },
        start,
        end,
        color,
      },
    },
  },
  partsToPaste: (timeline, table) =>
    ({
      events: ['name', 'start', 'end', 'lane', 'detail'],
      lanes: ['name', 'one'],
      eras: ['name', 'start', 'end'],
    })[table],
  ready: STATUS.ready,
  status,
};
