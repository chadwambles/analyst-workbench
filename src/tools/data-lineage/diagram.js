// R11 in specs/data-lineage.md: where every box, arrow and word of the diagram goes.
// The screen and the picture both draw what this returns.
import { layBoxes } from '../../lib/boxDrawing.js';
import { cutText } from '../../lib/cutText.js';
import { arrowShapes } from '../../lib/drawing.js';
import { isFilled, plain } from '../../lib/sheet/work.js';
import { flowOf, hasOwner, isReport } from './flow.js';

export const MOST_BOXES = 30;
const MOST_LETTERS = 30;
const LINE_HEIGHT = 22;
const HEAD_HEIGHT = 30;
const PAD = 12;
const CORNER = 8; // Rounder than --radius-item, as the boxes are large.
// How far from the top of a box its arrows are, and those that go back in a loop.
const AT = HEAD_HEIGHT / 2;
const BACK_AT = AT + 11;

const short = (words) => {
  const text = words.trim();
  return text.length > MOST_LETTERS
    ? `${cutText(text, MOST_LETTERS)}...`
    : text;
};

// All boxes, and the arrows between them: { boxes: [{ name, lines, look }], links }.
function boxesOf(map) {
  const { links, missing, unknown } = flowOf(map);
  const boxes = [];
  const places = new Map(); // The box of each step.
  map.steps.forEach((step, index) => {
    if (!isFilled(step.name)) return;
    places.set(index, boxes.length);
    boxes.push({
      name: step.name,
      look: isReport(step) ? 'report' : 'step',
      lines: [
        ...(hasOwner(step) ? [short(step.who)] : []),
        ...(step.way === 'hand' ? ['by hand'] : []),
      ],
    });
  });
  const all = links
    .filter(({ from, to }) => places.has(from) && places.has(to))
    .map(({ from, to }) => ({ from: places.get(from), to: places.get(to) }));
  const names = new Map();
  for (const { step, name } of missing.filter((one) => places.has(one.step))) {
    if (!names.has(plain(name))) {
      names.set(plain(name), boxes.length);
      boxes.push({ name, look: 'lost', lines: ['not in the table'] });
    }
    all.push({ from: names.get(plain(name)), to: places.get(step) });
  }
  // Two sources nobody knows may well be two different ones.
  for (const step of unknown.filter((one) => places.has(one))) {
    all.push({ from: boxes.length, to: places.get(step) });
    boxes.push({ name: '?', look: 'lost', lines: ['nobody knows'] });
  }
  return { boxes, links: all };
}
export const boxCount = (map) => boxesOf(map).boxes.length;

// The column of each box: one to the right of the last thing it gets its numbers from.
// Of a loop that nothing else has to come before, the first box in the table goes first.
function columnsOf(count, links) {
  const columns = Array(count);
  const left = new Set(columns.keys());
  const before = (box) =>
    links.filter(({ from, to }) => to === box && from !== box);
  // All that still has to come before it, itself too when it is in a loop.
  const allBefore = (box) => {
    const all = new Set();
    const look = (one) => {
      for (const { from } of before(one)) {
        if (!left.has(from) || all.has(from)) continue;
        all.add(from);
        look(from);
      }
    };
    look(box);
    return all;
  };
  const isFirstLoop = (box) =>
    [...allBefore(box)].every((one) => allBefore(one).has(box));
  while (left.size > 0) {
    const isNext = (box) => before(box).every(({ from }) => !left.has(from));
    const box = [...left].find(isNext) ?? [...left].find(isFirstLoop);
    const others = before(box)
      .filter(({ from }) => !left.has(from))
      .map(({ from }) => columns[from] + 1);
    columns[box] = Math.max(0, ...others);
    left.delete(box);
  }
  return columns;
}

// The place of each box. In a column, each is near what it gets its numbers from.
function placesOf(count, links) {
  const columns = columnsOf(count, links);
  const inColumn = [];
  columns.forEach((column, box) => (inColumn[column] ??= []).push(box));
  const high = Math.max(...inColumn.map((all) => all.length));
  const places = Array(count);
  inColumn.forEach((all, column) => {
    const middleOf = (box) => {
      const rows = links
        .filter(({ from, to }) => to === box && columns[from] < column)
        .map(({ from }) => places[from].row);
      return rows.length > 0
        ? rows.reduce((total, row) => total + row, 0) / rows.length
        : high / 2;
    };
    const first = Math.floor((high - all.length) / 2);
    const middles = new Map(all.map((box) => [box, middleOf(box)]));
    all
      .sort((a, b) => middles.get(a) - middles.get(b) || a - b)
      .forEach((box, index) => (places[box] = { column, row: first + index }));
  });
  return places;
}

// measure(text, isBold) gives the width of a text. Returns { width, height, boxes,
// lines }, or null when there is nothing to draw, or too much to read.
export function layOut(map, measure) {
  const { boxes, links } = boxesOf(map);
  if (boxes.length === 0 || boxes.length > MOST_BOXES) return null;
  const sized = boxes.map((box) => ({
    ...box,
    title: short(box.name),
    width:
      2 * PAD +
      Math.ceil(
        Math.max(
          measure(short(box.name), true),
          ...box.lines.map((line) => measure(line)),
        ),
      ),
    height: HEAD_HEIGHT + LINE_HEIGHT * box.lines.length + PAD / 2,
  }));
  const places = placesOf(boxes.length, links);
  const isBack = ({ from, to }) => places[from].column >= places[to].column;
  const { width, height, ...placed } = layBoxes(
    sized,
    links.map(({ from, to }) => ({
      from,
      to,
      out: isBack({ from, to }) && from !== to ? BACK_AT : AT,
      into: isBack({ from, to }) ? BACK_AT : AT,
    })),
    places,
  );
  return {
    width,
    height,
    boxes: sized.map((box, index) => ({ ...box, ...placed.boxes[index] })),
    lines: links.map(({ from, to }, index) => ({
      from: boxes[from].name,
      to: boxes[to].name,
      points: placed.lines[index],
    })),
  };
}

const FILL = { report: 'pick', step: 'panel', lost: 'ground' };

function boxShapes({ name, title, look, lines, x, y, width, height }) {
  const text = (words, down, isBold) => ({
    type: 'text',
    text: words,
    x: x + PAD,
    y: y + down,
    isBold,
    align: 'start',
  });
  return {
    type: 'group',
    data: { step: name },
    shapes: [
      {
        type: 'box',
        x,
        y,
        width,
        height,
        radius: CORNER,
        fill: FILL[look],
        line: 'ink',
      },
      text(title, 20, true),
      ...lines.map((line, index) =>
        text(line, HEAD_HEIGHT + LINE_HEIGHT * index + 16, false),
      ),
    ],
  };
}

// The diagram as shapes for a screen or a picture. See lib/drawing.js.
export const toShapes = ({ boxes, lines }) => [
  ...lines.flatMap(({ from, to, points }) => arrowShapes(points, { from, to })),
  ...boxes.map(boxShapes),
];
