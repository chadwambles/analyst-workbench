// The layouts where time runs down. Not to scale, but in order of time.
import { NO_TITLE, inLanes, MARK, put, stack } from './text.js';

export const TOP = 16;
const PAD = { wide: 24, narrow: 12 };
const ERA_STEP = 8; // Between the lines of eras that overlap.
const APART = 16; // Between two events.
const MOST_ROOM = 120; // That time adds between two events on a phone.
export const TODAY = 30; // The room of its line.

export const empty = (width) => ({
  width,
  isDown: true,
  isToScale: false,
  zoom: 0,
  events: [],
  eras: [],
  lanes: [],
  ticks: [],
  lines: [],
  today: null,
  todays: [], // In a swimlane on a phone each lane has one.
  hidden: 0,
});

// How many eras go on at the same time, at most.
const mostEras = (eras) =>
  Math.max(
    0,
    ...eras.map(
      ({ from }) =>
        eras.filter((one) => one.from <= from && one.to >= from).length,
    ),
  );
export const laneName = ({ lanes }, { lane }) =>
  lanes.find(({ id }) => id === lane)?.name ?? '';

export const isTodayIn = ({ events, eras, isToday }, today) => {
  const all = [...events, ...eras];
  return (
    isToday &&
    today >= Math.min(...all.map(({ from }) => from)) &&
    today <= Math.max(...all.map(({ to }) => to))
  );
};

// What comes under each other: { era }, { event } or {} for today. An era comes before
// the first event that can be in it.
export function* inTime(scene, today) {
  const waiting = [...scene.eras];
  let isDue = isTodayIn(scene, today);
  function* before(day) {
    if (isDue && today < day) {
      isDue = false;
      yield {};
    }
  }
  function* erasUpTo(day) {
    while (waiting.length > 0 && waiting[0].from <= day) {
      const era = waiting.shift();
      yield* before(era.from);
      yield { era };
    }
  }
  for (const event of scene.events) {
    yield* erasUpTo(event.isVague ? event.to : event.from);
    yield* before(event.from);
    yield { event };
  }
  yield* erasUpTo(Infinity);
  yield* before(Infinity);
}

// A mark beside its texts. What isn't one day has a bar.
export const markAt = (event, x, y, bottom) => ({
  x,
  y,
  width: MARK,
  height: event.isDay ? MARK : Math.max(24, Math.min(44, bottom - y - 6)),
});
const PRESS = 44;
const isTitle = ({ kind }) => kind === 'title' || kind === 'big';
export function withMark(event, mark, texts) {
  const all = [mark, ...texts];
  const x = Math.min(...all.map((one) => one.x));
  const y = Math.min(...all.map((one) => one.y));
  const bottom = Math.max(...all.map((one) => one.y + one.height));
  return {
    ...event,
    ...mark,
    mark,
    // What can be pressed.
    area: {
      x,
      y,
      width: Math.max(...all.map((one) => one.x + one.width)) - x,
      height: Math.max(PRESS, bottom - y),
    },
    title: texts.find(isTitle),
    texts: texts.filter((text) => !isTitle(text)),
  };
}

// One event under the other. isBrief: on a phone in place of horizontal, where the room
// between two events follows the time between them.
export function vertical(
  scene,
  { width, zoom, today, measure, isNarrow, isBrief },
) {
  const drawing = empty(width);
  const pad = isNarrow ? PAD.narrow : PAD.wide;
  const eraRoom = mostEras(scene.eras) * ERA_STEP;
  const dates = isNarrow ? 0 : 148;
  const line = pad + eraRoom + dates + (isNarrow ? 6 : 16);
  const left = line + 22;
  const room = { width: Math.min(600, width - left - pad), measure, isNarrow };
  let y = TOP;

  const all = [...scene.events, ...scene.eras];
  const from = Math.min(...all.map((one) => one.from));
  const days = Math.max(...all.map((one) => one.to)) - from + 1;
  const least = Math.min(40, 1400 / days);
  const scale = Math.min(40, Math.max(least, zoom ?? 0));
  if (isBrief) Object.assign(drawing, { zoom: scale, least, most: 40 });

  // Eras that go on, with the place of their line.
  const open = [];
  function closeEras(day) {
    for (const one of open.filter(({ era }) => era.to < day)) {
      open.splice(open.indexOf(one), 1);
      one.shape.height = Math.max(
        one.shape.name.height,
        y - APART + 4 - one.shape.y,
      );
    }
  }
  function startEra(era) {
    let place = 0;
    while (open.some((one) => one.place === place)) place += 1;
    const name = put('small', era.name, {
      ...room,
      x: left + 8,
      y: y + 3,
      width: room.width - 16,
    });
    const shape = {
      ...era,
      x: pad + place * ERA_STEP - (isNarrow ? 6 : 0),
      y,
      width: 4,
      height: 0,
      name: { ...name, y: y + 3 },
    };
    drawing.eras.push(shape);
    open.push({ era, place, shape });
    y += name.height + 6 + 12;
  }
  function showToday() {
    drawing.today = { x: left, y: y + 9 };
    drawing.todays = [drawing.today];
    y += TODAY;
  }

  let last = null;
  for (const { era, event } of inTime(scene, today)) {
    if (era) {
      closeEras(era.from);
      startEra(era);
      continue;
    }
    if (!event) {
      showToday();
      continue;
    }
    closeEras(event.from);
    if (isBrief && last !== null) {
      const more = Math.max(0, (event.from - last) * scale - 44);
      if (more > MOST_ROOM) {
        drawing.lines.push({
          x: line,
          y: y - 8,
          height: MOST_ROOM + 8,
          isShort: true,
        });
        drawing.isShort = true;
      }
      y += Math.min(MOST_ROOM, more);
    }
    const lane = laneName(scene, event);
    const { texts, bottom } = stack(
      isNarrow
        ? [
            { kind: 'quiet', isWhen: true, text: event.when },
            { kind: 'title', text: event.name || NO_TITLE },
            { kind: 'quiet', text: isBrief ? '' : lane },
            { kind: 'text', text: isBrief ? '' : event.detail, gap: 4 },
          ]
        : [
            { kind: 'title', text: event.name || NO_TITLE },
            { kind: 'quiet', text: lane },
            { kind: 'text', text: event.detail, gap: 2 },
          ],
      { ...room, x: left, y },
    );
    let end = bottom;
    if (!isNarrow) {
      // Two dates are under each other.
      const beside = stack(
        event.when.split(/(?<= to) /).map((text) => ({
          kind: 'quiet',
          isWhen: true,
          text,
        })),
        { x: pad + eraRoom, y: y + 1, width: 140, measure, isNarrow },
      );
      texts.push(...beside.texts);
      end = Math.max(end, beside.bottom);
    }
    const mark = markAt(event, line - MARK / 2, y + 4, bottom);
    drawing.events.push(withMark(event, mark, texts));
    y = Math.max(end, mark.y + mark.height) + APART;
    last = event.from;
  }
  closeEras(Infinity);
  if (scene.events.length > 0) {
    drawing.lines.unshift({ x: line, y: TOP, height: y - TOP - 12 });
  }
  return { ...drawing, height: y };
}

// A swimlane on a phone: one lane under the other.
export function lanesDown(scene, { width, today, measure, isNarrow }) {
  const drawing = empty(width);
  const pad = PAD.narrow;
  const left = pad + 26;
  const isToday = isTodayIn(scene, today);
  let y = 12;
  // Each lane has its own time, so the eras are above them all.
  for (const era of scene.eras) {
    const { texts, bottom } = stack(
      [
        { kind: 'small', text: era.name },
        { kind: 'quiet', text: era.when, gap: 3 },
      ],
      { x: pad + 8, y: y + 3, width: width - 2 * pad - 8, measure, isNarrow },
    );
    const [name, when] = texts;
    drawing.eras.push({
      ...era,
      x: pad,
      y,
      width: 0,
      height: 0,
      name,
      texts: [when],
    });
    y = bottom + 12;
  }
  drawing.todays = [];
  for (const lane of inLanes(scene)) {
    const top = y;
    const name =
      scene.lanes.length > 0
        ? put('title', lane.name, {
            x: pad,
            y: y + 8,
            width: width - 2 * pad,
            measure,
            isNarrow,
          })
        : null;
    if (name) y = name.y + name.height + 12;
    const first = y;
    let isDue = isToday && lane.events.length > 0;
    const showToday = () => {
      isDue = false;
      drawing.todays.push({ x: left, y: y + 9 });
      y += TODAY;
    };
    for (const event of lane.events) {
      if (isDue && today < event.from) showToday();
      const { texts, bottom } = stack(
        [
          { kind: 'quiet', isWhen: true, text: event.when },
          { kind: 'title', text: event.name || NO_TITLE },
        ],
        { x: left, y, width: width - left - pad, measure, isNarrow },
      );
      const mark = markAt(event, pad, y + 3, bottom);
      drawing.events.push(withMark(event, mark, texts));
      y = Math.max(bottom, mark.y + mark.height) + 12;
    }
    if (isDue) showToday();
    if (lane.events.length > 0) {
      drawing.lines.push({ x: pad + 6, y: first, height: y - first - 12 });
    }
    if (name) {
      drawing.lanes.push({
        id: lane.id,
        color: lane.color,
        x: 0,
        y: top,
        width,
        height: y - top,
        name,
      });
    }
  }
  [drawing.today = null] = drawing.todays;
  drawing.events.sort((a, b) => a.from - b.from);
  return { ...drawing, height: y };
}
