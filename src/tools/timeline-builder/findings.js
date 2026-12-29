// R9 in specs/timeline-builder.md: what may be wrong with a timeline. When only the
// month or the year of a date is known, only what holds for every day of it is found.
import { isFilled, plain } from '../../lib/sheet/work.js';
import { inQuotes } from '../../lib/words.js';
import {
  dateWords,
  firstDay,
  isDay,
  lastDay,
  readDate,
  whenWords,
} from './dates.js';

const isOk = ({ status }) => status === 'ok';
const isBefore = (end, start) => lastDay(end) < firstDay(start);

// The dates of a row: { start, end }, as they were read.
const datesOf = ({ start, end }) => ({
  start: readDate(start),
  end: readDate(end),
});

const FIX = ['impossible', 'either', 'early'];

// What is worked out about a timeline. It never changes by itself, so this is done
// once for each.
const known = new WeakMap();
function factsOf(timeline) {
  if (!known.has(timeline)) known.set(timeline, workOut(timeline));
  return known.get(timeline);
}

function workOut({ events, lanes, eras }) {
  const dates = events.map(datesOf);
  const placed = events
    .flatMap((event, index) => {
      const { start, end } = dates[index];
      if (!isOk(start)) return [];
      const isEnd = isOk(end) && !isBefore(end, start);
      return [
        {
          index,
          event,
          start,
          end: isEnd ? end : null,
          // It ends some time, but nobody can tell when.
          ...(!isOk(end) && end.status !== 'empty' && { isOpen: true }),
        },
      ];
    })
    // Sorting keeps those with the same first day in the order of the table.
    .sort((a, b) => firstDay(a.start) - firstDay(b.start));
  const badDates = [
    ...events.flatMap((event, index) =>
      ['start', 'end']
        .filter((part) => FIX.includes(dates[index][part].status))
        .map((part) => ({
          table: 'events',
          index,
          part,
          kind: dates[index][part].status,
        })),
    ),
    ...eras.flatMap((era, index) => {
      const own = datesOf(era);
      const bad = ['start', 'end'].filter((part) => !isOk(own[part]));
      if (bad.length === 0 && isBefore(own.end, own.start)) {
        return [{ table: 'eras', index, part: 'end', kind: 'order' }];
      }
      return bad.map((part) => ({
        table: 'eras',
        index,
        part,
        kind: own[part].status,
      }));
    }),
  ];
  // What is found with other events, by the event it is found at.
  const two = twoAtOnce(placed, lanes);
  const twins = twinsOf(events, dates);
  const gap = longGap(placed);
  const inEras = badDates.some(({ table }) => table === 'eras')
    ? null
    : eras.map((era) => {
        const { start, end } = datesOf(era);
        return { first: firstDay(start), last: lastDay(end) };
      });
  const outside = new Set(
    inEras?.length > 0
      ? placed
          .filter(
            ({ start, end, isOpen }) =>
              !isOpen &&
              !inEras.some(
                ({ first, last }) =>
                  firstDay(start) <= last && lastDay(end ?? start) >= first,
              ),
          )
          .map(({ index }) => index)
      : [],
  );
  const findings = events.map((event, index) => {
    const { start, end } = dates[index];
    const isOut = ['empty', 'unknown'].includes(start.status);
    return [
      isOut && { id: 'noDate', part: 'start' },
      !isOut && end.status === 'unknown' && { id: 'noDate', part: 'end' },
      isOk(start) && isOk(end) && isBefore(end, start) && { id: 'end' },
      two.has(index) && { id: 'two', other: two.get(index) },
      outside.has(index) && { id: 'era' },
      twins.has(index) && { id: 'twin', other: twins.get(index) },
      gap?.index === index && { id: 'gap', from: gap.from },
    ].filter(Boolean);
  });
  return { dates, placed, badDates, findings };
}

// The last day it can start, and the first it can end.
const lastStart = ({ start }) => lastDay(start);
const firstEnd = ({ start, end }) =>
  end ? Math.max(firstDay(end), firstDay(start)) : firstDay(start);
const isOneDay = ({ start, end }) =>
  isDay(start) && (!end || (isDay(end) && firstDay(end) === firstDay(start)));

// Whether they share a day, whichever days they are. The last day of one can be the
// first of the other, unless both take only that day.
const isAtOnce = (a, b) =>
  isOneDay(a) && isOneDay(b)
    ? firstDay(a.start) === firstDay(b.start)
    : lastStart(a) < firstEnd(b) && lastStart(b) < firstEnd(a);

// The later one of two at once in a lane for one thing at a time, and the other.
function twoAtOnce(placed, lanes) {
  const found = new Map();
  for (const lane of lanes.filter(({ one }) => one === 'yes')) {
    const own = placed.filter(({ event }) => event.lane === lane.id);
    own.forEach((one, place) => {
      const other = own.slice(0, place).find((early) => isAtOnce(early, one));
      if (other) found.set(one.index, other.index);
    });
  }
  return found;
}

function twinsOf(events, dates) {
  const found = new Map();
  const seen = new Map();
  events.forEach(({ name }, index) => {
    const { start } = dates[index];
    if (!isFilled(name) || !isOk(start)) return;
    const words = `${start.year}-${start.month}-${start.day} ${plain(name)}`;
    if (seen.has(words)) found.set(index, seen.get(words));
    else seen.set(words, index);
  });
  return found;
}

const MOST_LIKELY = 3; // How many times as long as the next one is much longer.
const WEEK = 7;

// The one gap that is much longer than the others: the event after it, and the one
// from which nothing goes on.
function longGap(placed) {
  const gaps = [];
  let latest = null; // Of the events so far, the last day something can go on.
  let earliest = null; // And the last day that something is certain to.
  let from = null;
  for (const one of placed) {
    if (latest !== null) {
      gaps.push({
        index: one.index,
        from,
        shortest: firstDay(one.start) - latest - 1,
        longest: lastDay(one.start) - earliest - 1,
      });
    }
    const last = one.isOpen ? Infinity : lastDay(one.end ?? one.start);
    if (latest === null || last > latest) {
      latest = last;
      from = one.index;
    }
    earliest = Math.max(earliest ?? 0, firstEnd(one));
  }
  if (gaps.filter(({ shortest }) => shortest > 0).length < 4) return null;
  const most = gaps.reduce((a, b) => (b.shortest > a.shortest ? b : a));
  const next = Math.max(
    ...gaps.filter((gap) => gap !== most).map(({ longest }) => longest),
  );
  return most.shortest >= WEEK && most.shortest >= MOST_LIKELY * next
    ? most
    : null;
}

export const datesAt = (timeline, index) => factsOf(timeline).dates[index];
export const placed = (timeline) => factsOf(timeline).placed;
export const badDates = (timeline) => factsOf(timeline).badDates;

// What is found at an event, also when a reason closes it: [{ id }], with part, other
// or from.
export const foundAt = (timeline, index) => factsOf(timeline).findings[index];

// By date. Those without one come last, in the order they had.
export function inOrder(timeline) {
  const dated = placed(timeline).map(({ event }) => event);
  const isDated = new Set(dated);
  return {
    ...timeline,
    events: [...dated, ...timeline.events.filter((one) => !isDated.has(one))],
  };
}

// The two dates that nothing happens between, in words.
export function gapWords(timeline, index, from) {
  const last = placed(timeline).find((one) => one.index === from);
  const { start } = datesAt(timeline, index);
  return `${dateWords(last.end ?? last.start)} and ${dateWords(start)}`;
}

const LINES = {
  noDate: (timeline, index, { part }) => {
    const typed = timeline.events[index][part].trim();
    return typed === '' ? 'No date.' : `${inQuotes(typed)} isn't a date.`;
  },
  end: (timeline, index) => {
    const { start, end } = datesAt(timeline, index);
    return `It ends ${whenWords(end)}, before it starts ${whenWords(start)}.`;
  },
  two: ({ events }, index, { other }) =>
    `At the same time as ${inQuotes(events[other].name)}.`,
  era: () => 'Not in any era.',
  twin: (timeline, index, { other }) => `The same as event ${other + 1}.`,
  gap: (timeline, index, { from }) =>
    `Nothing happens between ${gapWords(timeline, index, from)}.`,
};
export const findingsAt = (timeline, index) =>
  foundAt(timeline, index).map((one) => ({
    id: one.id,
    line: LINES[one.id](timeline, index, one),
  }));
