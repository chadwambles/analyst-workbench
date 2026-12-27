// Where every box, line and word of the diagram goes. Rule R12 in
// specs/metric-tree.md. The screen and the picture both draw what this returns.
//
// The top is at the left, and each level is a column to the right of the one
// before. A number stands in the middle of the parts under it.
import { wrap } from '../../lib/drawing.js';
import { isFilled } from '../../lib/sheet/work.js';
import { openParts } from './logic.js';
import { treeOf } from './tree.js';

const LINE_HEIGHT = 19;
const BOX_WIDTH = 164;
const PAD = 10;
const CORNER = 8; // Rounder than --radius-item, as the boxes are large.
const GAP = 12; // Between two boxes above each other.
const BESIDE = 60; // Between two columns.
const SIGN_AT = 16; // From a box to the middle of its sign.
const BEND_AT = 38; // From a box to where its lines run up and down.
const BETWEEN_TREES = 36;
const EDGE = 16;
const SIGNS = { add: '+', multiply: '\u00d7' };

// measure(text, isBold) gives the width of a text. Returns { width, height, boxes,
// lines, signs }.
// boxes: [{ id, isOpen, x, y, width, height, names, values }], both in lines
// lines: [{ from, to, points }], where from and to are ids
// signs: [{ x, y, text }], the middle of each
export function layOut(tree, measure) {
  const { tops, partsOf, levels } = treeOf(tree);
  const open = openParts(tree);
  const boxes = [];
  const lines = [];
  const signs = [];
  const bold = (text) => measure(text, true);
  const middleOf = ({ y, height }) => y + height / 2;

  function boxFor({ id, name, value }, level) {
    const own = isFilled(name)
      ? name.trim()
      : `Part ${tree.parts.findIndex((part) => part.id === id) + 1}`;
    const isOpen = open.has(id);
    const names = wrap(isOpen ? `! ${own}` : own, BOX_WIDTH - 2 * PAD, bold);
    const values = wrap(
      isFilled(value) ? value : '?',
      BOX_WIDTH - 2 * PAD,
      measure,
    );
    return {
      id,
      isOpen,
      x: EDGE + (level - 1) * (BOX_WIDTH + BESIDE),
      y: 0,
      width: BOX_WIDTH,
      height: 2 * PAD + LINE_HEIGHT * (names.length + values.length),
      names,
      values,
    };
  }

  // Puts a part and everything under it from this height on. Returns its box and
  // where the next one can start.
  function place(part, level, from) {
    const start = [boxes.length, lines.length, signs.length];
    const box = boxFor(part, level);
    boxes.push(box);
    const under = [];
    let next = from;
    for (const one of partsOf(part.id)) {
      const placed = place(one, level + 1, next);
      under.push(placed.box);
      next = placed.next + GAP;
    }
    if (under.length === 0) {
      box.y = from;
      return { box, next: from + box.height };
    }
    const middle = (middleOf(under[0]) + middleOf(under.at(-1))) / 2;
    box.y = middle - box.height / 2;
    const right = box.x + box.width;
    // With one part, there is nothing to add up or multiply.
    if (under.length > 1) {
      signs.push({
        x: right + SIGN_AT,
        y: middle,
        text: SIGNS[part.how] ?? '?',
      });
    }
    for (const one of under) {
      lines.push({
        from: part.id,
        to: one.id,
        points: [
          [right, middle],
          [right + BEND_AT, middle],
          [right + BEND_AT, middleOf(one)],
          [one.x, middleOf(one)],
        ],
      });
    }
    // A tall box can stick out above the parts under it. Then all of it moves down.
    const down = Math.max(from - box.y, 0);
    moveDown(start, down);
    return { box, next: Math.max(next - GAP + down, box.y + box.height) };
  }

  // Everything that was added since there were this many of each.
  function moveDown([box, line, sign], down) {
    for (const one of boxes.slice(box)) one.y += down;
    for (const one of signs.slice(sign)) one.y += down;
    for (const one of lines.slice(line))
      one.points = one.points.map(([x, y]) => [x, y + down]);
  }

  let y = EDGE;
  for (const top of tops) y = place(top, 1, y).next + BETWEEN_TREES;
  return {
    width: 2 * EDGE + levels * BOX_WIDTH + Math.max(levels - 1, 0) * BESIDE,
    height: y - BETWEEN_TREES + EDGE,
    boxes,
    lines,
    signs,
  };
}

function boxShapes({ id, isOpen, x, y, width, height, names, values }) {
  const text = (words, place, isBold) => ({
    type: 'text',
    text: words,
    x: x + PAD,
    y: y + PAD + 14 + LINE_HEIGHT * place,
    isBold,
    align: 'start',
  });
  return {
    type: 'group',
    data: { part: id },
    shapes: [
      {
        type: 'box',
        x,
        y,
        width,
        height,
        radius: CORNER,
        fill: isOpen ? 'ground' : 'panel',
        line: 'ink',
      },
      ...names.map((name, place) => text(name, place, true)),
      ...values.map((value, place) => text(value, names.length + place, false)),
    ],
  };
}

const SIGN_SIZE = 10; // From its middle to its edge.

// The diagram as shapes for a screen or a picture. See lib/drawing.js.
export const toShapes = ({ boxes, lines, signs }) => [
  ...lines.map(({ from, to, points }) => ({
    type: 'line',
    points,
    data: { under: `${from} ${to}` },
  })),
  ...boxes.map(boxShapes),
  ...signs.flatMap(({ x, y, text }) => [
    { type: 'dot', x, y, radius: SIGN_SIZE, fill: 'panel', line: 'ink' },
    { type: 'text', text, x, y: y + 5, isBold: true, align: 'middle' },
  ]),
];
