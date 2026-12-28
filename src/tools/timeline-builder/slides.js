// R17 in specs/timeline-builder.md: a cover and a picture for each event.
import { fileName } from '../../lib/picture.js';
import { colorsOf, penFor } from './draw/paint.js';
import { MARK, NO_TITLE, signsOf, wrapped } from './draw/text.js';

export const SLIDE = { width: 1080, height: 1350 };
const SIDE = 96;
const WIDTH = SLIDE.width - 2 * SIDE;
const HEIGHT = SLIDE.height - 2 * SIDE;
const LEAST = 28;
const LARGE_MARK = 28;
const GAP = 24;
const FOOT_GAP = 40;
const MEASURED = 14;

const lineOf = (size) => Math.round(size * 1.3);

// Lines of a text at a size: { lines, size, line, height, isBold }.
function block(text, size, { measure, isBold = false }) {
  const widthOf = (words) => (measure(words, isBold) * size) / MEASURED;
  const lines = text ? wrapped(text, WIDTH, widthOf) : [];
  const line = lineOf(size);
  return { lines, size, line, height: lines.length * line, isBold };
}

// Makes parts smaller, the first in the list first, until they fit. sizes: { [name]:
// [largest, smallest] }. Returns the blocks, or null.
function fitted(texts, sizes, order, room, measure) {
  const now = Object.fromEntries(
    Object.entries(sizes).map(([name, [size]]) => [name, size]),
  );
  const make = (name) =>
    block(texts[name], now[name], { measure, isBold: name === 'title' });
  const blocks = Object.fromEntries(
    Object.keys(texts).map((name) => [name, make(name)]),
  );
  for (const name of [null, ...order]) {
    const least = name ? sizes[name][1] : 0;
    for (;;) {
      if (room(blocks) <= HEIGHT) return blocks;
      if (!name || now[name] <= least || !texts[name]) break;
      now[name] = Math.max(least, now[name] - 2);
      blocks[name] = make(name);
    }
  }
  return null;
}

const slug = (title) =>
  fileName(title, '', 'png')
    .slice(0, -4)
    .normalize('NFC')
    .toLowerCase()
    .split(/[^\p{L}\p{M}\p{N}]+/u)
    .filter(Boolean)
    .join('-');
// As few letters as a name needs, and never half of one.
const short = (words) => signsOf(words).slice(0, 40).join('').replace(/-$/, '');

// The slide of an event: { name, title, parts }, or one with isTooLong. hasDetail:
// whether its detail is on it.
function eventSlide(event, scene, hasDetail, measure) {
  const lane = scene.lanes.find(({ id }) => id === event.lane)?.name ?? '';
  const texts = {
    when: event.when,
    title: event.name || NO_TITLE,
    detail: hasDetail ? event.detail : '',
    lane,
  };
  const room = ({ when, title, detail, lane: foot }) =>
    LARGE_MARK +
    GAP +
    when.height +
    GAP / 2 +
    title.height +
    (detail.height && GAP + detail.height) +
    (foot.height && FOOT_GAP + foot.height);
  const sizes = {
    when: [36, LEAST],
    title: [72, 40],
    detail: [40, LEAST],
    lane: [32, LEAST],
  };
  const order = ['detail', 'title', 'when', 'lane'];
  return fitted(texts, sizes, order, room, measure);
}

// All slides in order, the cover first: [{ id, file, title, blocks }]. blocks is null for
// one that doesn't fit. without: the ids of events whose detail is left off.
// numberOf(id): the number of an event without a title, as its row has it.
export function slidesOf(
  scene,
  { measure, without = new Set(), numberOf = () => '' },
) {
  const { events } = scene;
  const digits = Math.max(2, String(events.length + 1).length);
  const numbered = (index, name) =>
    `${String(index + 1).padStart(digits, '0')}-${name || 'event'}.png`;
  const first = events[0]?.from;
  const last = Math.max(...events.map(({ to }) => to));
  const ends = events.find(({ to }) => to === last);
  const cover = {
    title: scene.title,
    when: spanOf(events[0], ends, first === last),
    count: `${events.length} ${events.length === 1 ? 'event' : 'events'}`,
  };
  const blocks = fitted(
    cover,
    { title: [96, 56], when: [36, LEAST], count: [36, LEAST] },
    ['title', 'when', 'count'],
    ({ title, when, count }) =>
      LARGE_MARK + GAP + title.height + GAP + when.height + count.height,
    measure,
  );
  return [
    { id: null, file: numbered(0, 'cover'), title: scene.title, blocks },
    ...events.map((event, index) => ({
      id: event.id,
      file: numbered(index + 1, short(slug(event.name))),
      title: event.name || `Event ${numberOf(event.id)}`.trim(),
      hasDetail: event.detail !== '' && !without.has(event.id),
      event,
      blocks: eventSlide(event, scene, !without.has(event.id), measure),
    })),
  ];
}

// "March 14, 2027 to 2030", from the words of the first and the last date.
function spanOf(first, last, isOne) {
  const words = ({ when }) => when.replace(/^(Some time in|All of) /, '');
  const start = words(first).split(/ to /)[0];
  const end = words(last).split(/ to /).at(-1);
  return isOne || start === end ? start : `${start} to ${end}`;
}

export function drawSlide(canvas, { event, blocks }, { theme, token, fontOf }) {
  [canvas.width, canvas.height] = [SLIDE.width, SLIDE.height];
  const context = canvas.getContext('2d');
  const colors = colorsOf(theme, token);
  const pen = penFor(context, { colors, fontOf });
  pen.fill(colors.paper, 0, 0, SLIDE.width, SLIDE.height);
  const write = (one, y, color) =>
    pen.write(one.lines, SIDE, y, { ...one, color });
  const { title, when, detail, lane, count } = blocks;
  let y = SIDE;
  // The same mark as on the timeline, larger.
  const scale = LARGE_MARK / MARK;
  const isDot = !event || event.isDay;
  context.lineWidth = (isDot ? 2.5 : 1.5) * scale;
  context.fillStyle = event?.isVague
    ? colors.paper
    : colors.fill(event?.color ?? '');
  context.strokeStyle = colors.edge(event?.color ?? '');
  if (event?.isVague) context.setLineDash([10, 7]);
  const inset = context.lineWidth / 2;
  const [wide, tall] = [isDot ? LARGE_MARK : 72, LARGE_MARK];
  context.beginPath();
  context.roundRect(
    ...[SIDE + inset, y + inset, wide - 2 * inset, tall - 2 * inset],
    isDot ? tall / 2 : 8,
  );
  context.fill();
  context.stroke();
  context.setLineDash([]);
  y += LARGE_MARK + GAP;
  if (!event) {
    write(title, y, colors.text);
    y += title.height + GAP;
    write(when, y, colors.quiet);
    write(count, y + when.height, colors.quiet);
    return;
  }
  write(when, y, colors.quiet);
  y += when.height + GAP / 2;
  write(title, y, event.name ? colors.text : colors.quiet);
  y += title.height + GAP;
  write(detail, y, colors.text);
  write(lane, SLIDE.height - SIDE - lane.height, colors.quiet);
}
