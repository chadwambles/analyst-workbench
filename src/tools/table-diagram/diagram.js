// Where every box, line and word of the diagram goes. Rule R9 in
// specs/table-diagram.md. The screen and the picture both draw what this returns.
import { layBoxes } from '../../lib/boxDrawing.js';
import { cutText } from '../../lib/cutText.js';
import { arrowShapes } from '../../lib/drawing.js';
import { isFilled } from '../../lib/sheet/work.js';
import { linksOf, missingOf, plain, tablesOf } from './tables.js';

export const MOST_BOXES = 30;
const MOST_LINES = 12;
const MOST_LETTERS = 30;
const LINE_HEIGHT = 22;
const HEAD_HEIGHT = 30;
const PAD = 12;
const CORNER = 8; // Rounder than --radius-item, as the boxes are large.
const KEY = 'key';
const APART = 10; // Between two links that leave from "and 8 more".

const short = (name) => {
  const text = name.trim();
  return text.length > MOST_LETTERS
    ? `${cutText(text, MOST_LETTERS)}...`
    : text;
};
const isKey = ({ key }) => key === 'key';

export const boxCount = (diagram) =>
  tablesOf(diagram).length + missingOf(diagram).length;

// The columns that a box shows. When there are too many, keys and links go first.
function shownOf(columns) {
  if (columns.length <= MOST_LINES) return columns;
  const counts = (row) => isKey(row) || isFilled(row.to);
  return [
    ...columns.filter(counts),
    ...columns.filter((row) => !counts(row)),
  ].slice(0, MOST_LINES);
}

function boxFor({ name, columns }, isThere, measure) {
  const shown = shownOf(columns);
  const lines = shown.map((row) => ({
    text: short(row.name),
    isKey: isKey(row),
  }));
  const more = columns.length - shown.length;
  const hidden = columns.filter(
    (row) => isFilled(row.to) && !shown.includes(row),
  );
  const under = isThere ? more > 0 && `and ${more} more` : 'not in the list';
  const wide = [
    measure(short(name), true),
    ...lines.map(
      (line) => measure(line.text) + (line.isKey ? PAD + measure(KEY) : 0),
    ),
    under ? measure(under) : 0,
  ];
  return {
    name,
    isThere,
    title: short(name),
    lines,
    more,
    under,
    shown,
    hidden,
    width: Math.ceil(Math.max(...wide)) + 2 * PAD,
    height:
      HEAD_HEIGHT +
      LINE_HEIGHT * (lines.length + (under ? 1 : 0)) +
      APART * hidden.length +
      PAD / 2,
  };
}

const middleOf = (line) => HEAD_HEIGHT + LINE_HEIGHT * (line + 0.5);

// measure(text, isBold) gives the width of a text. Returns { width, height, boxes,
// lines }, or null when there are too many boxes to read.
export function layOut(diagram, measure) {
  if (boxCount(diagram) > MOST_BOXES) return null;
  const boxes = [
    ...tablesOf(diagram).map((table) => boxFor(table, true, measure)),
    ...missingOf(diagram).map((name) =>
      boxFor({ name, columns: [] }, false, measure),
    ),
  ];
  const numbers = new Map(boxes.map(({ name }, index) => [plain(name), index]));
  const links = linksOf(diagram).map(({ column, from, to, kind }) => {
    const start = numbers.get(plain(from));
    const { shown, hidden } = boxes[start];
    const line = shown.indexOf(column);
    return {
      from: start,
      to: numbers.get(plain(to)),
      // A link that isn't shown leaves from "and 8 more".
      out:
        line === -1
          ? middleOf(MOST_LINES) + APART * hidden.indexOf(column)
          : middleOf(line),
      into: HEAD_HEIGHT / 2,
      names: { from, to, isBoth: kind === 'both' },
    };
  });
  const { width, height, boxes: placed, lines } = layBoxes(boxes, links);
  return {
    width,
    height,
    boxes: boxes.map((box, index) => ({ ...box, ...placed[index] })),
    lines: links.map(({ names }, index) => ({
      ...names,
      points: lines[index],
    })),
  };
}

function boxShapes({
  name,
  title,
  isThere,
  x,
  y,
  width,
  height,
  lines,
  under,
}) {
  const text = (words, place, more) => ({
    type: 'text',
    text: words,
    x: x + PAD,
    y: y + HEAD_HEIGHT + LINE_HEIGHT * place + 16,
    isBold: false,
    align: 'start',
    ...more,
  });
  return {
    type: 'group',
    data: { table: name },
    shapes: [
      {
        type: 'box',
        x,
        y,
        width,
        height,
        radius: CORNER,
        fill: isThere ? 'panel' : 'ground',
        line: 'ink',
      },
      text(title, 0, { y: y + 20, isBold: true }),
      ...lines.flatMap((line, place) => [
        text(line.text, place),
        ...(line.isKey
          ? [text(KEY, place, { x: x + width - PAD, align: 'end' })]
          : []),
      ]),
      ...(under ? [text(under, lines.length)] : []),
    ],
  };
}

function lineShapes({ from, to, isBoth, points }) {
  const data = { from, to };
  const [line, head] = arrowShapes(points, data);
  if (!isBoth) return [line, head];
  return [...arrowShapes([...line.points].reverse(), data), head];
}

// The diagram as shapes for a screen or a picture. See lib/drawing.js.
export const toShapes = ({ boxes, lines }) => [
  ...lines.flatMap(lineShapes),
  ...boxes.map(boxShapes),
];
