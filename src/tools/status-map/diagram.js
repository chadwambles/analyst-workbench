// Where every box, arrow and word of the diagram goes. Rule R11 in
// specs/status-map.md. The screen and the picture both draw what this returns.
//
// The boxes are in one column. An arrow to the next box goes straight down. Others
// leave a box at its side, run up or down beside the boxes, and come back in: on
// the right when they go down the list, and on the left when they go up. Each
// leaves at a height of its own, and those to the same status share a line.
import { arrowShapes, numberTracks, wrap } from '../../lib/drawing.js';
import { isFilled } from '../../lib/sheet/work.js';
import { isEnd, isStart, pairsOf } from './moves.js';

const LINE_HEIGHT = 19;
const BOX_WIDTH = 192;
const PAD = 12;
const CORNER = 8; // Rounder than --radius-item, as the boxes are large.
const TRACK = 12; // Between two lines that run side by side.
const BESIDE = 24; // From a box to the first line beside it, for the arrow's head.
const GAP = 36; // Between two boxes.
const EDGE = 16;
const DOT = 5;
const DOT_ABOVE = 26; // From a box to the dot of a start.
const DOT_FROM_LEFT = 28; // Beside the arrow from the box above, which is centered.

// map: with at least one status. measure(text, isBold) gives the width of a text.
// Returns { width, height, boxes, starts, arrows }.
// boxes: [{ id, kind, x, y, width, height, lines }]
// starts: [{ x, y, points }], the middle of a dot and its arrow
// arrows: [{ from, to, points }], where from and to are ids
export function layOut(map, measure) {
  const { statuses } = map;
  const placeOf = new Map(statuses.map(({ id }, index) => [id, index]));
  const moves = pairsOf(map).map(({ from, to }) => {
    const [start, goal] = [placeOf.get(from), placeOf.get(to)];
    const side = goal > start ? 'right' : 'left';
    return { from, to, start, goal, side, isNext: goal === start + 1 };
  });
  const around = moves.filter(({ isNext }) => !isNext);

  // The heights at a side of a box where a line leaves or comes in, from the top.
  // A line never crosses another one that leaves the same box at that side.
  const portsOf = (index, side) => {
    const out = around
      .filter((one) => one.side === side && one.start === index)
      .sort((a, b) => b.goal - a.goal);
    const comesIn = around.some(
      (one) => one.side === side && one.goal === index,
    );
    if (!comesIn) return out;
    return side === 'right' ? ['in', ...out] : [...out, 'in'];
  };

  let y = EDGE;
  const boxes = statuses.map((status, index) => {
    if (index > 0) y += GAP;
    else if (isStart(status)) y += DOT_ABOVE;
    const text = isFilled(status.name)
      ? status.name.trim()
      : `Status ${index + 1}`;
    const lines = wrap(text, BOX_WIDTH - 2 * PAD, measure);
    const ports = {
      left: portsOf(index, 'left'),
      right: portsOf(index, 'right'),
    };
    const most = Math.max(ports.left.length, ports.right.length);
    const height = Math.max(
      2 * PAD + LINE_HEIGHT * lines.length,
      TRACK * (most + 1),
    );
    const box = { id: status.id, kind: status.kind, y, height, lines, ports };
    y += height;
    return box;
  });
  const height = y + EDGE;
  const portAt = (index, side, one) => {
    const { y: top, height: tall, ports } = boxes[index];
    const list = ports[side];
    return top + (tall * (list.indexOf(one) + 1)) / (list.length + 1);
  };

  // One line beside the boxes for each status that arrows at that side go to.
  const lines = { left: new Map(), right: new Map() };
  for (const move of around) {
    const { side, start, goal } = move;
    const heights = [portAt(start, side, move), portAt(goal, side, 'in')];
    const line = lines[side].get(goal) ?? { top: Infinity, bottom: 0 };
    line.top = Math.min(line.top, ...heights);
    line.bottom = Math.max(line.bottom, ...heights);
    lines[side].set(goal, line);
  }
  const roomFor = (side) => {
    const tracks = numberTracks([...lines[side].values()]);
    return tracks === 0 ? EDGE : BESIDE + TRACK * (tracks - 1) + EDGE;
  };
  const left = roomFor('left');
  const right = left + BOX_WIDTH;
  const width = right + roomFor('right');
  const center = left + BOX_WIDTH / 2;

  const arrows = moves.map((move) => {
    const { from, to, start, goal, side, isNext } = move;
    if (isNext) {
      const top = boxes[start].y + boxes[start].height;
      return {
        from,
        to,
        points: [
          [center, top],
          [center, boxes[goal].y],
        ],
      };
    }
    const beside = BESIDE + TRACK * lines[side].get(goal).track;
    const edge = side === 'right' ? right : left;
    const x = side === 'right' ? right + beside : left - beside;
    const [leaves, enters] = [
      portAt(start, side, move),
      portAt(goal, side, 'in'),
    ];
    return {
      from,
      to,
      points: [
        [edge, leaves],
        [x, leaves],
        [x, enters],
        [edge, enters],
      ],
    };
  });

  const starts = statuses.flatMap((status, index) => {
    if (!isStart(status)) return [];
    const x = left + DOT_FROM_LEFT;
    const top = boxes[index].y - DOT_ABOVE + DOT;
    return [
      {
        x,
        y: top,
        points: [
          [x, top],
          [x, boxes[index].y],
        ],
      },
    ];
  });

  return {
    width,
    height,
    boxes: boxes.map(({ id, kind, y: top, height: tall, lines: words }) => ({
      id,
      kind,
      x: left,
      y: top,
      width: BOX_WIDTH,
      height: tall,
      lines: words,
    })),
    starts,
    arrows,
  };
}

function boxShapes({ id, kind, x, y, width, height, lines }) {
  const frame = (inset) => ({
    type: 'box',
    x: x + inset,
    y: y + inset,
    width: width - 2 * inset,
    height: height - 2 * inset,
    radius: CORNER - inset,
    fill: 'panel',
    line: 'ink',
  });
  const top = y + (height - LINE_HEIGHT * lines.length) / 2 + 14;
  return {
    type: 'group',
    data: { status: id },
    shapes: [
      frame(0),
      ...(isEnd({ kind }) ? [frame(3)] : []),
      ...lines.map((text, place) => ({
        type: 'text',
        text,
        x: x + width / 2,
        y: top + LINE_HEIGHT * place,
        isBold: false,
        align: 'middle',
      })),
    ],
  };
}

// The diagram as shapes for a screen or a picture. See lib/drawing.js.
export const toShapes = ({ boxes, starts, arrows }) => [
  ...starts.flatMap(({ x, y, points }) => [
    ...arrowShapes(points),
    { type: 'dot', x, y, radius: DOT, fill: 'ink', data: { start: '' } },
  ]),
  ...arrows.flatMap(({ from, to, points }) =>
    arrowShapes(points, { move: `${from} ${to}` }),
  ),
  ...boxes.map(boxShapes),
];
