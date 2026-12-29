// Zigzag, storyline and spine: time runs down, in order but not to scale.
import {
  empty,
  inTime,
  isTodayIn,
  laneName,
  markAt,
  TODAY,
  TOP,
  vertical,
  withMark,
} from './down.js';
import { MARK, NO_TITLE, put, stack } from './text.js';

const SIDE = 24; // From the edge of the paper.
const titleOf = ({ name }) => name || NO_TITLE;
// "March 14, 2027 · IT"
const whenAndLane = (scene, event) =>
  [event.when, laneName(scene, event)].filter(Boolean).join(' · ');

function todayAt(drawing, x, y) {
  drawing.today = { x, y: y + 9 };
  drawing.todays = [drawing.today];
  return y + TODAY;
}
// The name of an era on its color, where it starts.
function eraAt(drawing, era, name) {
  const y = name.y - 3;
  drawing.eras.push({ ...era, x: name.x - 8, y, width: 0, height: 0, name });
  return name.y + name.height + 3 + 12;
}

// Left and right of the line in turns.
export function zigzag(scene, options) {
  const { width, today, measure, isNarrow } = options;
  if (isNarrow) return vertical(scene, options);
  const APART = 24; // Between the line and the words.
  const DASH = 12;
  const drawing = { ...empty(width), rules: [] };
  const line = Math.round(width / 2);
  const most = Math.min(340, line - APART - SIDE);
  // How far down the words go on the left and on the right.
  const ends = [TOP, TOP];
  let mark = TOP - 40;
  let side = 0;
  const below = () => Math.max(...ends, mark + 40);
  for (const { era, event } of inTime(scene, today)) {
    if (era) {
      const name = put('small', era.name, {
        x: 0,
        y: below() + 3,
        width: 2 * most,
        measure,
        isNarrow,
      });
      name.x = line - Math.round(name.width / 2);
      ends.fill(eraAt(drawing, era, name));
    } else if (!event) ends.fill(todayAt(drawing, SIDE, below()));
    else {
      const y = Math.max(ends[side], mark + 40);
      const { texts, bottom } = stack(
        [
          { kind: 'quiet', text: event.when },
          { kind: 'title', text: titleOf(event) },
          { kind: 'quiet', text: laneName(scene, event) },
          { kind: 'text', text: event.detail, gap: 2 },
        ],
        { x: 0, y, width: most, measure, isNarrow },
      );
      const own = Math.max(...texts.map((text) => text.width));
      const x = side === 0 ? line - APART - own : line + APART;
      for (const text of texts) text.x = x;
      const spot = markAt(event, line - MARK / 2, y + 3, bottom);
      spot.height = Math.min(32, spot.height); // The next mark can be 40px on.
      drawing.events.push(withMark(event, spot, texts));
      drawing.rules.push({
        x: side === 0 ? line - MARK / 2 - DASH : line + MARK / 2,
        y: y + 3 + MARK / 2,
        width: DASH,
        height: 1,
      });
      mark = y;
      ends[side] = Math.max(bottom, spot.y + spot.height) + 16;
      side = 1 - side;
    }
  }
  const height = below();
  drawing.lines.push({ x: line, y: TOP, height: height - TOP - 12 });
  return { ...drawing, height };
}

// The eras with the events that are told in each, in order of time. Where the longer of
// two goes on after the other, it has a chapter again. era is null outside every era.
function chaptersOf({ events, eras }) {
  const chapters = [];
  const waiting = eras.filter(
    ({ id }) => !events.some((event) => event.era === id),
  );
  const addEmpty = (day) => {
    while (waiting.length > 0 && waiting[0].from <= day) {
      chapters.push({ era: waiting.shift(), events: [] });
    }
  };
  for (const event of events) {
    addEmpty(event.from);
    const last = chapters.at(-1);
    if (last?.events.length > 0 && last.events[0].era === event.era) {
      last.events.push(event);
    } else {
      const era = eras.find(({ id }) => id === event.era) ?? null;
      chapters.push({ era, events: [event] });
    }
  }
  addEmpty(Infinity);
  return chapters;
}

// A chapter for each era, with its events told one after the other.
export function storyline(scene, { width, today, measure, isNarrow }) {
  const drawing = { ...empty(width), rules: [] };
  const pad = isNarrow ? 12 : SIDE;
  const column = isNarrow ? width - 2 * pad : 224;
  const x = isNarrow ? pad : pad + column + SIDE;
  const left = x + MARK + 10;
  const room = {
    x: left,
    width: Math.min(620, width - left - pad),
    measure,
    isNarrow,
  };
  let isDue = isTodayIn(scene, today);
  let y = TOP;
  const chapters = chaptersOf(scene);
  chapters.forEach(({ era, events }, index) => {
    if (index > 0) {
      drawing.rules.push({ x: pad, y, width: width - 2 * pad, height: 1 });
      y += 20;
    }
    if (isDue && events.length === 0 && today < era.from) {
      isDue = false;
      y = todayAt(drawing, x, y);
    }
    const top = y;
    let end = y;
    if (era) {
      const { texts, bottom } = stack(
        [
          { kind: 'heading', text: era.name },
          { kind: 'quiet', text: era.when },
        ],
        { x: pad + 14, y, width: column - 14, measure, isNarrow },
      );
      const [name, ...others] = texts;
      drawing.eras.push({
        ...era,
        key: `${era.id} ${index}`,
        isPlain: true,
        x: pad,
        y: top,
        width: 2,
        height: bottom - top,
        name,
        texts: others,
      });
      end = bottom;
      if (isNarrow) y = bottom + 16;
    }
    for (const event of events) {
      if (isDue && today < event.from) {
        isDue = false;
        y = todayAt(drawing, x, y);
      }
      const about = whenAndLane(scene, event);
      const words = [
        { kind: 'title', text: titleOf(event) },
        { kind: 'quiet', text: about },
        { kind: 'text', text: event.detail, gap: 2 },
      ];
      const { texts, bottom } = stack(
        isNarrow ? [words[1], words[0], words[2]] : words,
        { ...room, y },
      );
      const mark = markAt(event, x, y + 4, bottom);
      drawing.events.push(withMark(event, mark, texts));
      y = Math.max(bottom, mark.y + mark.height) + 20;
    }
    // The line in the color of the era is as long as its chapter.
    if (era && !isNarrow && events.length > 0) {
      end = Math.max(end, y - 20);
      drawing.eras.at(-1).height = end - top;
    }
    y = Math.max(y, end + 20);
  });
  if (isDue) y = todayAt(drawing, x, y);
  return { ...drawing, height: y };
}

// One column to read from top to bottom, like a page in a book.
export function spine(scene, { width, today, measure, isNarrow }) {
  const drawing = empty(width);
  const column = Math.min(560, width - 2 * (isNarrow ? 12 : SIDE));
  const x = Math.round((width - column) / 2);
  const room = { x, width: column, measure, isNarrow };
  let y = TOP;
  for (const { era, event } of inTime(scene, today)) {
    if (era) {
      const name = put('small', era.name, {
        ...room,
        x: x + 8,
        y: y + 3,
        width: column - 16,
      });
      y = eraAt(drawing, era, name);
    } else if (!event) y = todayAt(drawing, x, y);
    else {
      const date = stack([{ kind: 'quiet', text: whenAndLane(scene, event) }], {
        ...room,
        x: x + MARK + 10,
        y,
        width: column - MARK - 10,
      });
      const { texts, bottom } = stack(
        [
          { kind: 'big', text: titleOf(event), gap: 4 },
          { kind: 'page', text: event.detail, gap: 4 },
        ],
        { ...room, y: date.bottom },
      );
      const mark = { x, y: y + 3, width: MARK, height: MARK };
      drawing.events.push(withMark(event, mark, [...date.texts, ...texts]));
      y = bottom + 40;
    }
  }
  return { ...drawing, height: y };
}
