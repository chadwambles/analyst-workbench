// What is on the paper, from back to front, as plain boxes: the screen and the downloaded
// web page make them in their own way, with the same styles. A box is
//   { key, look, x, y, width, height, color, kind, lines, stick, kids, event }.
// look and kind are the names of their styles. lines: its text. stick: { left } or
// { top }, how far from the edge it stays in view. event: { id, label }, for one that
// can be pressed. A box without x is the first in the one around it.
import { ticksIn } from './across.js';
import { NO_TITLE, styleOf } from './text.js';

// About as wide as the words of a mark are, with some room.
const widthOf = (words) => Math.max(50, words.length * 7);
const APART = 8; // From "Today".
const ERA_LEFT = 8;

const textBox = (text, more) => ({
  look: 'text',
  key: `${text.kind} ${text.x} ${text.y}`,
  ...text,
  ...more,
});

function eventBox(event, { isNarrow, isGoing }) {
  const { id, name, when, color, mark, title, texts, area, isDay } = event;
  const label = `${name || NO_TITLE}, ${when}${isGoing ? '. Go to its row' : ''}`;
  const inside = title?.isInside;
  const titleBox =
    title &&
    textBox(title, {
      isHidden: true, // The button says it.
      // On its bar the quiet color can't be read well enough.
      isPale: name === '' && !inside,
      ...(inside && {
        stick: { left: event.stick },
        x: undefined,
        y: undefined,
      }),
    });
  return {
    look: 'event',
    key: id,
    color,
    event: { id, label },
    kids: [
      area && { look: 'area', key: 'area', ...area },
      {
        look: isDay ? 'dot' : event.isVague ? 'vague' : 'bar',
        key: 'mark',
        ...mark,
        isMark: true,
        lineHeight: inside ? mark.height : undefined,
        kids: inside ? [titleBox] : undefined,
      },
      titleBox && !inside && titleBox,
      ...texts.map((text) =>
        textBox(text, {
          // The button says both.
          isHidden: text.isWhen === true || text.kind === 'title',
          isPale: name === '' && text.kind === 'title',
        }),
      ),
    ].filter(Boolean),
    isNarrow,
  };
}

function acrossBoxes(drawing, { from, to }) {
  const { width, height, left, axis, eras, lanes, today, middle } = drawing;
  const isIn = (one) => one.x < to && one.x + one.width > from;
  const ticks = drawing.ticks.length
    ? drawing.ticks
    : ticksIn(drawing, Math.max(0, from), Math.min(width, to));
  const line = (key, look, box) => ({ key, look, ...box });
  const hasRoom = ({ x }, words) =>
    x + widthOf(words) < width &&
    !(today && x + widthOf(words) + APART > today.x - 18 && x < today.x + 26);
  // When "Today" is over the one that has the year, the next one gets it.
  let isOwed = false;
  const marked = ticks.flatMap((tick) => {
    const words = isOwed ? tick.long : tick.words;
    if (!hasRoom(tick, words)) {
      isOwed ||= tick.isFirst;
      return [];
    }
    isOwed = false;
    return [{ x: tick.x, words }];
  });
  const top = Math.max(axis, ...eras.map((era) => era.y + era.height + 10));
  return {
    back: [
      ...eras
        .filter(isIn)
        .map(({ id, x, y, width: wide }) =>
          line(`band ${id}`, 'band', { x, y, width: wide, height: height - y }),
        ),
      ...ticks.map(({ x }) =>
        line(`tick ${x}`, 'rule', {
          x,
          y: axis,
          width: 1,
          height: height - axis,
        }),
      ),
      ...eras.map(({ id, x, y, width: wide, height: tall, color, name }) => ({
        ...line(`era ${id}`, 'strip', {
          x,
          y,
          width: wide,
          height: tall,
          color,
        }),
        kids: [
          {
            ...textBox(name),
            x: undefined,
            y: undefined,
            // A name that began before its strip, at the end of the paper.
            shift: Math.min(0, name.x - x - ERA_LEFT),
            stick: { left: left + ERA_LEFT },
          },
        ],
      })),
      ...lanes.map(({ id, y, height: tall }) =>
        line(`under ${id}`, 'rule', {
          x: 0,
          y: y + tall - 1,
          width,
          height: 1,
        }),
      ),
      middle !== undefined &&
        line('middle', 'line', { x: 0, y: middle - 1, width, height: 2 }),
      today &&
        line('today', 'today', {
          x: today.x - 1,
          y: top,
          width: 2,
          height: height - top,
        }),
      ...drawing.events
        .filter(({ stem }) => stem)
        .map(({ id, stem }) =>
          line(`stem ${id}`, 'stem', { ...stem, x: stem.x + 0.5, width: 1 }),
        ),
    ],
    front: [
      left > 0 && {
        key: 'lanes',
        look: 'lanes',
        x: 0,
        width: left,
        height,
        kids: [
          {
            key: 'corner',
            look: 'cover',
            x: 0,
            y: 0,
            width: left,
            height: lanes[0].y,
          },
          ...lanes.map(({ id, y, height: tall, name }) => ({
            key: id || 'none',
            look: 'lane',
            x: 0,
            y,
            width: left,
            height: tall,
            kids: [
              {
                ...textBox(name),
                x: undefined,
                y: undefined,
                stick: { top: axis + 12 },
              },
            ],
          })),
        ],
      },
      {
        key: 'axis',
        look: 'axis',
        x: 0,
        width,
        height: axis,
        kids: [
          ...marked.map(({ x, words }) => ({
            ...textBox({ kind: 'quiet', x: x + 5, y: 5, lines: [words] }),
            key: `${x}`,
          })),
          today && {
            ...textBox({ kind: 'now', x: today.x, y: 4, lines: ['Today'] }),
            key: 'today',
          },
        ].filter(Boolean),
      },
      // Over the axis, where the names of the lanes are.
      left > 0 && {
        key: 'corner',
        look: 'corner',
        x: 0,
        width: left,
        height: axis,
      },
    ],
  };
}

function downBoxes({ width, lines, lanes, eras, todays, rules = [] }) {
  return {
    back: [
      ...lines.map(({ x, y, height, isShort }) => ({
        key: `line ${x} ${y}`,
        look: isShort ? 'dashed' : 'rule',
        x: x - 1,
        y,
        width: 2,
        height,
      })),
      ...rules.map((rule) => ({
        key: `rule ${rule.y}`,
        look: 'rule',
        ...rule,
      })),
      ...lanes.flatMap(({ id, y, name }, index) => [
        index > 0 && {
          key: `above ${id}`,
          look: 'rule',
          x: 0,
          y,
          width,
          height: 1,
        },
        { ...textBox(name), key: `lane ${id}` },
      ]),
      ...eras.flatMap(({ id, key = id, isPlain, ...era }) => {
        const { x, y, width: wide, height, color, name, texts } = era;
        return [
          height > 0 && {
            key: `edge ${key}`,
            look: 'edge',
            x,
            y,
            width: Math.min(2, wide),
            height,
            color,
          },
          name &&
            !isPlain && {
              key: `strip ${key}`,
              look: 'strip',
              x: name.x - 8,
              y: name.y - 3,
              width: name.width + 16,
              height: name.height + 6,
              color,
            },
          name && { ...textBox(name), key: `name ${key}` },
          ...(texts ?? []).map((text, index) => ({
            ...textBox(text),
            key: `text ${key} ${index}`,
          })),
        ];
      }),
      ...todays.flatMap(({ x, y }) => [
        {
          key: `today ${y}`,
          look: 'today',
          x,
          y,
          width: width - x - 12,
          height: 2,
        },
        {
          ...textBox({ kind: 'now', x, y: y - 9, lines: ['Today'] }),
          key: `word ${y}`,
          look: 'word',
        },
      ]),
    ],
    front: [],
  };
}

// view: { from, to }, the part of the paper that is in view, with room to scroll.
// alwaysId: an event that is there also when it is out of view. isGoing: a press goes to
// the row of the event.
export function boxesOf(drawing, { view, alwaysId, isNarrow, isGoing }) {
  const { from = 0, to = drawing.width } = view ?? {};
  const isIn = ({ id, x, width, stem, title }) =>
    id === alwaysId ||
    [{ x, width }, stem, title].some(
      (one) => one && one.x < to && one.x + one.width > from,
    );
  const { back, front } = drawing.isDown
    ? downBoxes(drawing)
    : acrossBoxes(drawing, { from, to });
  const stick = (drawing.left ?? 0) + 8;
  return [
    ...back,
    ...drawing.events
      .filter((event) => drawing.isDown || isIn(event))
      .map((event) => eventBox({ ...event, stick }, { isNarrow, isGoing })),
    ...front,
  ].filter(Boolean);
}

export const lineHeight = (kind, isNarrow) =>
  kind === 'now' ? 20 : styleOf(kind, isNarrow).line;
