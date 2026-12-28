// The layouts where time runs from left to right, to scale: horizontal and swimlane.
import { marksOf, zoomRange } from './axis.js';
import { inLanes, isOver, MARK, NO_TITLE, put } from './text.js';

const SIDE = 24; // Left and right of the first and last day.
const AXIS = 28;
const STRIP = 22; // Of an era.
const STRIP_STEP = 26;
const LINE = 20; // Of a title.
const LANE_NAME = 144;
const BAR = 28; // Of a swimlane.
const ROW_GAP = 4;
const LANE_PAD = 8;
const LEAST_LANE = 44;
const EDGE = 4;
// The widths that a long title is wrapped at.
const WIDTHS = [120, 176, 232, 296];

// What both have: the scale, the eras and today. x gives the place of a day.
function base(
  { events, eras, isToday },
  { width, zoom, today, measure },
  left,
) {
  const all = [...events, ...eras];
  const from = Math.min(...all.map((one) => one.from));
  const to = Math.max(...all.map((one) => one.to));
  const days = to - from + 1;
  const room = width - left - 2 * SIDE;
  const { least, most } = zoomRange(days, room);
  const own = Math.min(most, Math.max(least, zoom ?? 0));
  // A few days are in the middle.
  const side = Math.max(SIDE, (width - left - days * own) / 2);
  const whole = Math.max(width, left + 2 * side + days * own);
  const x = (day) => left + side + (day - from) * own;
  const spanOf = (one) => ({
    x: x(one.from),
    width: (one.to - one.from + 1) * own,
  });

  // Those that overlap are under each other, and one that follows another isn't. A long name goes on past its strip.
  const ends = [];
  const strips = eras.map((era) => {
    const span = spanOf(era);
    const name = put('small', era.name, {
      width: Infinity,
      measure,
      x: 0,
      y: 0,
    });
    const wide = name.width + 16;
    const at = Math.min(span.x, whole - wide);
    const end = Math.max(span.x + span.width, at + wide);
    let row = ends.findIndex((one) => one <= at + 0.5);
    if (row === -1) row = ends.push(0) - 1;
    ends[row] = end;
    const y = AXIS + row * STRIP_STEP;
    return {
      ...era,
      ...span,
      y,
      height: STRIP,
      name: { ...name, x: at + 8, y: y + 2 },
    };
  });
  const isShown = isToday && today >= from && today <= to;
  return {
    drawing: {
      width: whole,
      isDown: false,
      isToScale: true,
      zoom: own,
      least,
      most,
      from,
      to,
      left,
      axis: AXIS,
      eras: strips,
      start: x(from),
      ticks: [],
      lines: [],
      today: isShown ? { x: x(today) + own / 2, y: 0 } : null,
      hidden: 0,
    },
    top: AXIS + ends.length * STRIP_STEP + (ends.length > 0 ? 6 : 0),
    spanOf,
  };
}

// What is drawn for an event: a dot in the middle of its day, or a bar that is never
// too short to see.
const markOf = (event, span) =>
  event.isDay
    ? { x: span.x + span.width / 2 - MARK / 2, width: MARK }
    : { x: span.x, width: Math.max(MARK, span.width) };

// The marks on the line between two places on the paper.
export const ticksIn = (drawing, left = 0, right = drawing.width) =>
  marksOf(
    drawing,
    Math.floor(drawing.from + (left - drawing.start) / drawing.zoom),
    Math.min(
      drawing.to,
      Math.ceil(drawing.from + (right - drawing.start) / drawing.zoom),
    ),
  ).map(({ day, ...words }) => ({
    x: drawing.start + (day - drawing.from) * drawing.zoom,
    y: 0,
    ...words,
  }));

export function swimlane(scene, options) {
  const { measure } = options;
  const left = scene.lanes.length > 0 ? LANE_NAME : 0;
  const { drawing, top, spanOf } = base(scene, options, left);
  const { width, today } = drawing;
  const crossesToday = (x, wide) =>
    today && today.x > x - 3 && today.x < x + wide + 3;
  const at = { x: 0, y: 0, measure };

  // In its bar, or on a side of it where there is room.
  function titleOf(event, mark) {
    const words = event.name || NO_TITLE;
    const whole = put('title', words, { ...at, width: Infinity });
    if (whole.width + 16 <= mark.width && !event.isDay) {
      return { ...whole, x: mark.x + 8, isInside: true };
    }
    const right = mark.x + mark.width + 8;
    const wraps = WIDTHS.map((wide) =>
      put('title', words, { ...at, width: wide }),
    ).filter(
      ({ lines }, index) => index === WIDTHS.length - 1 || lines.length < 3,
    );
    const tries = whole.width <= 200 ? [whole, ...wraps] : wraps;
    const fits = (x, wide) =>
      x >= left + EDGE && x + wide <= width - EDGE && !crossesToday(x, wide);
    for (const title of tries) {
      if (fits(right, title.width)) return { ...title, x: right };
      const before = mark.x - 8 - title.width;
      if (fits(before, title.width)) return { ...title, x: before };
    }
    // Over the line of today, then.
    const [narrow] = wraps;
    const before = mark.x - 8 - narrow.width;
    if (right + narrow.width <= width - EDGE) return { ...narrow, x: right };
    if (before >= left + EDGE) return { ...narrow, x: before };
    // A bar that takes all the room has its title under it.
    const under = put('title', words, {
      ...at,
      width: Math.min(WIDTHS.at(-1), width - left - 2 * EDGE),
    });
    const x = Math.min(mark.x, width - EDGE - under.width);
    return { ...under, x: Math.max(left + EDGE, x), isUnder: true };
  }

  let y = top;
  const events = [];
  const lanes = inLanes(scene).map((lane) => {
    const name = put('title', lane.name, {
      x: 12,
      y: y + 12,
      width: LANE_NAME - 24,
      measure,
    });
    const rows = [];
    for (const event of lane.events) {
      const span = spanOf(event);
      const mark = markOf(event, span);
      const title = titleOf(event, mark);
      const start = Math.min(mark.x, title.x);
      const end = Math.max(
        mark.x + mark.width,
        title.x + title.width,
        span.x + span.width,
      );
      const isFree = ({ taken }) =>
        taken.every((one) => end + 12 <= one.start || one.end + 12 <= start);
      let row = rows.find(isFree);
      if (!row) {
        row = { taken: [], height: BAR, all: [] };
        rows.push(row);
      }
      row.taken.push({ start, end });
      row.height = Math.max(
        row.height,
        title.height + (title.isUnder ? BAR : 0),
      );
      row.all.push({ event, span, mark, title });
    }
    const laneTop = y;
    y += LANE_PAD;
    for (const { all, height } of rows) {
      for (const { event, span, mark, title } of all) {
        const tall = event.isDay ? MARK : BAR;
        const middle = y + (BAR - tall) / 2;
        events.push({
          ...event,
          ...span,
          y: middle,
          height: tall,
          mark: { ...mark, y: middle, height: tall },
          title: { ...title, y: y + (title.isUnder ? BAR : (BAR - LINE) / 2) },
          texts: [],
        });
      }
      // The first line is in the middle of its bar, so one with more goes on under it.
      y +=
        Math.max(height, height > BAR ? height + (BAR - LINE) / 2 : 0) +
        ROW_GAP;
    }
    y = Math.max(
      y - ROW_GAP + LANE_PAD,
      laneTop + LEAST_LANE,
      name.y + name.height + 12,
    );
    return {
      id: lane.id,
      color: lane.color,
      x: 0,
      y: laneTop,
      width,
      height: y - laneTop,
      name,
    };
  });
  return {
    ...drawing,
    height: y,
    events: events.sort((a, b) => a.from - b.from),
    lanes: scene.lanes.length > 0 ? lanes : [],
  };
}

const ROWS_APART = 16; // The rows of marks on, above and under the line.
const TITLE_ROW = 24;
const OTHER_SIDE = 20; // Only when there is no room on its own side.

// The first of three rows where a mark is free. Ones over a whole month or year go
// last, because they are long and say little about when.
function inRows(marks) {
  const rows = [[], [], []];
  const order = [
    ...marks.filter(({ event }) => !event.isVague),
    ...marks.filter(({ event }) => event.isVague),
  ];
  for (const one of order) {
    const { x, width } = one.mark;
    const isFree = (row) =>
      row.every((other) => x >= other.x + other.width || x + width <= other.x);
    const free = rows.findIndex(isFree);
    one.row = free === -1 ? 2 : free;
    rows[one.row].push(one.mark);
  }
  return rows[1].length + rows[2].length > 0;
}

export function horizontal(scene, options) {
  const { measure, height } = options;
  const { drawing, top, spanOf } = base(scene, options, 0);
  const { width, today } = drawing;
  const marks = scene.events.map((event) => {
    const span = spanOf(event);
    return { event, span, mark: markOf(event, span) };
  });
  const isSplit = inRows(marks);
  const half = isSplit ? 24 : 8;
  // A title beside its own bar, and not beside the bar of another: up and down.
  const isOverAt = (row, from) =>
    marks.some(
      ({ row: own, mark }) =>
        own === row && mark.x < from + 1 && mark.x + mark.width > from - 1,
    );
  const sidesOf = ({ row, mark }) => {
    if (row > 0) return { isUp: row === 1, isUnder: row === 2 };
    const from = mark.x + MARK / 2;
    return { isUp: !isOverAt(1, from), isUnder: !isOverAt(2, from) };
  };
  const fits = Math.floor((height - top - 2 * half - 20) / TITLE_ROW);
  const rows = Math.max(6, Math.min(16, fits));
  const above = Math.ceil(rows / 2);
  const middle = top + 6 + above * TITLE_ROW + half;
  const tall = Math.max(height, middle + half + (rows - above) * TITLE_ROW + 8);

  const items = marks.map((one) => {
    const tries = WIDTHS.map((wide) =>
      put('title', one.event.name || NO_TITLE, {
        x: 0,
        y: 0,
        width: wide,
        measure,
      }),
    ).filter(({ lines }, index) => lines.length <= (index === 3 ? 3 : 2));
    const from = one.mark.x + MARK / 2;
    const isLeft = tries.length > 0 && from + 8 + tries[0].width > width - EDGE;
    return { ...one, tries, from, isLeft, sides: sidesOf(one) };
  });
  const isShort = ({ tries: [first] }) =>
    first ? first.width * first.lines.length : Infinity;
  const orders = [
    [
      ...items.filter(({ isLeft }) => isLeft),
      ...items.filter(({ isLeft }) => !isLeft).reverse(),
    ],
    items,
    items.toSorted((a, b) => isShort(a) - isShort(b)),
  ];
  const line = today && { x: today.x - 1, y: top, width: 2, height: tall };

  // The cheapest place for one title that crosses nothing. The nearer to the line, the
  // cheaper.
  function placeFor({ from, tries, isLeft, sides }, boxes, stems, isBoth) {
    let best = null;
    for (const toLeft of isBoth ? [false, true] : [isLeft]) {
      for (const title of tries) {
        const x = toLeft ? from - 8 - title.width : from + 8;
        if (x < EDGE || x + title.width > width - EDGE) continue;
        const many = title.lines.length;
        for (let row = 0; row < 8; row += 1) {
          const near = row + many + title.width / 1000 + (toLeft ? 1.5 : 0);
          if (best && near >= best.cost) break;
          for (const isUp of [true, false]) {
            const isOwn = isUp ? sides.isUp : sides.isUnder;
            const cost = near + (isOwn ? 0 : OTHER_SIDE);
            if (row + many > (isUp ? above : rows - above)) continue;
            if (best && cost >= best.cost) continue;
            const deep = many * LINE + 4;
            const y = isUp
              ? middle - half - 4 - row * TITLE_ROW - deep
              : middle + half + 4 + row * TITLE_ROW;
            const box = { x: x - 8, y, width: title.width + 16, height: deep };
            const inside = { ...box, x: x - 3, width: title.width + 6 };
            const stem = isUp
              ? { x: from - 1, y: y + 4, width: 2, height: middle - y - 4 }
              : { x: from - 1, y: middle, width: 2, height: y + LINE - middle };
            if (
              // Titles of the same day share a stem, like flags on a pole.
              boxes.some(
                (other) =>
                  isOver(other, box) ||
                  (other.from !== from && isOver(other, stem)),
              ) ||
              stems.some(
                (other) => other.from !== from && isOver(other, inside),
              )
            ) {
              continue;
            }
            best = { cost, box, stem, title: { ...title, x, y: y + 2 } };
          }
        }
      }
    }
    return best;
  }

  // Which one goes first makes a difference, so a few ways are tried.
  let shown = null;
  for (const order of orders) {
    for (const isBoth of [false, true]) {
      const boxes = [];
      const stems = line ? [line] : [];
      const found = new Map();
      for (const item of order) {
        const place = placeFor(item, boxes, stems, isBoth);
        if (!place) continue;
        boxes.push({ ...place.box, from: item.from });
        stems.push({ ...place.stem, from: item.from });
        found.set(item.event, place);
      }
      if (!shown || found.size > shown.size) shown = found;
    }
  }
  const offset = [0, -ROWS_APART, ROWS_APART];
  const events = marks.map(({ event, span, mark, row }) => {
    const y = middle + offset[row] - MARK / 2;
    const place = shown.get(event);
    return {
      ...event,
      ...span,
      y,
      height: MARK,
      mark: { ...mark, y, height: MARK },
      stem: place?.stem ?? null,
      title: place?.title ?? null,
      texts: [],
    };
  });
  return {
    ...drawing,
    height: tall,
    middle,
    events,
    lanes: [],
    hidden: events.length - shown.size,
  };
}
