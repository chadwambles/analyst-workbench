// Where every box, arrow and word of the diagram goes. Rule R5 in
// specs/process-map.md. The screen and the picture both draw what this returns.
//
// Each step has a row of its own, so the space between two rows never has a box
// in it. Neither has the space between two lanes. Arrows only run there:
//
//   out of the bottom of a box, or for "No" out of its side
//   sideways, right under the box it leaves
//   up or down between two lanes
//   sideways, right above the box it goes to, and into its top
//
// A line belongs to the place it goes to, so two arrows share one only when they
// go to the same place.

import { wrap } from '../../lib/drawing.js';
import { isFilled, isQuestion, listArrows, listLanes } from './flow.js';

const LINE_HEIGHT = 19;
const BOX_WIDTH = 192;
const PAD = 12;
const POINT = 16; // How far the ends of a question stick out.
const PILL_WIDTH = 72;
const PILL_HEIGHT = 30;
const CORNER = 8; // As --radius-chip.
const LABEL_ROOM = 34; // Beside a box, for "No".
const TRACK = 12; // Between two lines that run side by side.
const UNDER_BOX = 24; // From a box to the first line under it, for "Yes".
const ABOVE_BOX = 20; // From the last line to the box, for the arrow's head.
const EDGE = 16;
export const HEAD = 7;

// Gives each line that runs up or down a number, so that two that are side by
// side never have the same one. lines: [{ top, bottom }].
function numberTracks(lines) {
  const taken = [];
  const byLength = [...lines].sort(
    (a, b) => a.bottom - a.top - (b.bottom - b.top),
  );
  for (const line of byLength) {
    const isFree = (track) =>
      track.every(({ top, bottom }) => line.top > bottom || line.bottom < top);
    let number = taken.findIndex(isFree);
    if (number === -1) number = taken.push([]) - 1;
    taken[number].push(line);
    line.track = number;
  }
  return taken.length;
}

// steps: the list of a map, with at least one step. measure(text, isBold) gives
// the width of a text.
// Returns { width, height, lanes, boxes, arrows }.
// lanes: [{ x, width, lines, isNobody }], from the top to the bottom.
// boxes: [{ kind, step, x, y, width, height, lines }]. kind: start, step, question
// or end. step: its index.
// arrows: [{ from, to, answer, points, label }]. points: [[x, y]]. from is -1 for
// the start, and to is the number of steps for the end.
export function layOut(steps, measure) {
  const { lanes, laneOf, hasNobody } = listLanes(steps);
  const count = steps.length;
  const arrows = listArrows(steps);
  const ends = arrows.filter(({ to }) => to === count);
  const endLane = ends.length > 0 ? laneOf[ends.at(-1).from] : null;
  const laneAt = (place) => (place === count ? endLane : laneOf[place]);

  // The rows, from the top. A gap has the lines above the box with its number.
  const laneLines = lanes.map((name) =>
    wrap(name, BOX_WIDTH, (text) => measure(text, true)),
  );
  const laneHead =
    2 * PAD + LINE_HEIGHT * Math.max(...laneLines.map(({ length }) => length));
  // Whether an arrow leaves the bottom of a box and does not go straight on.
  const turns = arrows.filter(
    ({ from, to, answer }) => answer !== 'No' && to !== from + 1,
  );
  const boxes = [];
  const outLines = []; // By the box they leave.
  const inLines = []; // By the box they go to.
  let y = laneHead;
  boxes.push({
    kind: 'start',
    lines: ['Start'],
    lane: laneOf[0],
    y,
    height: PILL_HEIGHT,
  });
  y += PILL_HEIGHT;
  for (let place = 0; place <= count; place += 1) {
    if (place === count && endLane === null) break;
    let line = y + UNDER_BOX;
    if (turns.some(({ from }) => from === place - 1)) {
      outLines[place - 1] = line;
      line += TRACK;
    }
    inLines[place] = line;
    y = line + ABOVE_BOX;
    if (place === count) {
      boxes.push({
        kind: 'end',
        lines: ['End'],
        lane: endLane,
        y,
        height: PILL_HEIGHT,
      });
      y += PILL_HEIGHT;
      break;
    }
    const step = steps[place];
    const asks = isQuestion(step);
    const text = isFilled(step.name)
      ? `${place + 1}. ${step.name}`
      : `Step ${place + 1}`;
    const room = BOX_WIDTH - 2 * PAD - (asks ? 2 * POINT : 0);
    const lines = wrap(text, room, measure);
    const height = 2 * PAD + LINE_HEIGHT * lines.length;
    boxes.push({
      kind: asks ? 'question' : 'step',
      step: place,
      lines,
      lane: laneOf[place],
      y,
      height,
    });
    y += height;
  }
  // The last step may leave from its bottom to somewhere above.
  if (endLane === null && turns.some(({ from }) => from === count - 1)) {
    outLines[count - 1] = y + UNDER_BOX;
    y += UNDER_BOX;
  }
  const height = y + EDGE;
  const boxOf = (place) =>
    boxes.find(({ kind, step }) =>
      place === count ? kind === 'end' : step === place,
    );
  const middleOf = ({ y: top, height: tall }) => top + tall / 2;

  // The lines between lanes: one for each place that arrows go to. The space
  // left of a lane has its number, and the last one is right of the last lane.
  const spaces = Array.from({ length: lanes.length + 1 }, () => []);
  const routes = arrows.map((arrow) => {
    const { from, to, answer } = arrow;
    const isStraight = answer !== 'No' && to === from + 1;
    if (isStraight) return { arrow };
    const lane = laneOf[from];
    const goal = laneAt(to);
    const isRight = goal === lane ? to > from : goal > lane;
    const space = lane + (isRight ? 1 : 0);
    const start = answer === 'No' ? middleOf(boxOf(from)) : outLines[from];
    let line = spaces[space].find((one) => one.to === to);
    if (!line) {
      line = { to, top: inLines[to], bottom: inLines[to] };
      spaces[space].push(line);
    }
    line.top = Math.min(line.top, start);
    line.bottom = Math.max(line.bottom, start);
    return { arrow, isRight, start, space, line };
  });

  // Across the page: each space is as wide as its lines need.
  const sizes = spaces.map((lines) => {
    const tracks = numberTracks(lines);
    return 2 * LABEL_ROOM + TRACK * Math.max(0, tracks - 1);
  });
  let x = 0;
  const spaceStarts = [];
  const boxStarts = [];
  sizes.forEach((size, index) => {
    spaceStarts.push(x);
    x += size;
    if (index < lanes.length) {
      boxStarts.push(x);
      x += BOX_WIDTH;
    }
  });
  const width = x;
  // Two lanes meet halfway the space between them.
  const borders = sizes.map((size, index) => {
    if (index === 0) return 0;
    if (index === lanes.length) return width;
    return spaceStarts[index] + size / 2;
  });
  const centerOf = (lane) => boxStarts[lane] + BOX_WIDTH / 2;
  for (const box of boxes) {
    const isPill = box.kind === 'start' || box.kind === 'end';
    box.width = isPill ? PILL_WIDTH : BOX_WIDTH;
    box.x = centerOf(box.lane) - box.width / 2;
  }

  const start = boxes[0];
  const drawn = [
    {
      from: -1,
      to: 0,
      answer: '',
      points: [
        [centerOf(start.lane), start.y + start.height],
        [centerOf(start.lane), boxOf(0).y],
      ],
    },
    ...routes.map(({ arrow, isRight, start: from, space, line }) => {
      const box = boxOf(arrow.from);
      const goal = boxOf(arrow.to);
      const goalX = centerOf(goal.lane);
      const enter = [
        [goalX, inLines[arrow.to]],
        [goalX, goal.y],
      ];
      const center = centerOf(box.lane);
      const bottom = box.y + box.height;
      const yes = arrow.answer && {
        text: arrow.answer,
        x: center + 6,
        y: bottom + 16,
        align: 'start',
      };
      if (!line) {
        const points = [
          [center, bottom],
          [center, inLines[arrow.to]],
          ...enter,
        ];
        return { ...arrow, label: yes, points };
      }
      // The first line of a space is the one next to the box it is beside.
      const isLeftEdge = space === 0;
      const offset = LABEL_ROOM + TRACK * line.track;
      const trackX = isLeftEdge
        ? sizes[0] - offset
        : spaceStarts[space] + offset;
      const turn = [[trackX, from], [trackX, inLines[arrow.to]], ...enter];
      if (arrow.answer === 'No') {
        const side = isRight ? box.x + box.width : box.x;
        return {
          ...arrow,
          label: {
            text: 'No',
            x: side + (isRight ? 6 : -6),
            y: from - 6,
            align: isRight ? 'start' : 'end',
          },
          points: [[side, from], ...turn],
        };
      }
      return {
        ...arrow,
        label: yes,
        points: [[center, bottom], [center, from], ...turn],
      };
    }),
  ];

  return {
    width,
    height,
    lanes: laneLines.map((lines, index) => ({
      x: borders[index],
      width: borders[index + 1] - borders[index],
      center: centerOf(index),
      lines,
      isNobody: hasNobody && index === lanes.length - 1,
    })),
    boxes,
    arrows: drawn,
  };
}

// The diagram as shapes for a screen or a picture. See lib/drawing.js.
export function toShapes({ height, lanes, boxes, arrows }) {
  const shapes = lanes.flatMap(({ x, width, center, lines }, index) => [
    {
      type: 'box',
      x,
      y: 0,
      width,
      height,
      radius: 0,
      fill: index % 2 ? 'panel-quiet' : 'ground',
    },
    ...lines.map((text, place) => ({
      type: 'text',
      text,
      x: center,
      y: PAD + 14 + LINE_HEIGHT * place,
      isBold: true,
      align: 'middle',
    })),
  ]);
  for (const { points } of arrows) {
    const [x, y] = points.at(-1);
    shapes.push(
      { type: 'line', points: [...points.slice(0, -1), [x, y - HEAD]] },
      {
        type: 'shape',
        points: [
          [x, y],
          [x - HEAD * 0.7, y - HEAD * 1.3],
          [x + HEAD * 0.7, y - HEAD * 1.3],
        ],
        fill: 'ink',
      },
    );
  }
  for (const { kind, x, y, width, height: tall, lines } of boxes) {
    const isPill = kind === 'start' || kind === 'end';
    if (kind === 'question') {
      shapes.push({
        type: 'shape',
        points: [
          [x, y + tall / 2],
          [x + POINT, y],
          [x + width - POINT, y],
          [x + width, y + tall / 2],
          [x + width - POINT, y + tall],
          [x + POINT, y + tall],
        ],
        fill: 'panel',
        line: 'line',
      });
    } else {
      shapes.push({
        type: 'box',
        x,
        y,
        width,
        height: tall,
        radius: isPill ? tall / 2 : CORNER,
        fill: 'panel',
        line: 'line',
      });
    }
    const top = y + (tall - LINE_HEIGHT * lines.length) / 2 + 14;
    lines.forEach((text, place) =>
      shapes.push({
        type: 'text',
        text,
        x: x + width / 2,
        y: top + LINE_HEIGHT * place,
        isBold: isPill,
        align: 'middle',
      }),
    );
  }
  for (const { label } of arrows) {
    if (label) shapes.push({ type: 'text', isBold: true, ...label });
  }
  return shapes;
}
