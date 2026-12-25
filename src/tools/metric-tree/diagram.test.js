import { expect, test } from 'vitest';
import { layOut, toShapes } from './diagram.js';
import { deep, ORDERS, SALES, tree } from './testTree.js';

// Each letter is as wide as this, bold or not.
const measure = (text) => text.length * 8;
const lay = (rows, changes) => layOut(tree(rows, changes), measure);
const numbersIn = ({ boxes }) => boxes.map(({ id }) => Number(id.slice(1)));
const middle = ({ y, height }) => y + height / 2;
const long = 'word '.repeat(16).trim();

test('R12: every part has a box, further to the right for each level', () => {
  const drawing = lay(ORDERS);
  expect(numbersIn(drawing).sort()).toEqual([1, 2, 3, 4, 5]);
  const x = (id) => drawing.boxes.find((box) => box.id === id).x;
  expect(x('p2')).toBeGreaterThan(x('p1'));
  expect(x('p3')).toBe(x('p2'));
  expect(x('p4')).toBeGreaterThan(x('p2'));
});

test.each([
  ['the tree in the spec', ORDERS, {}],
  ['six levels', deep(6), {}],
  ['two at the top', SALES, { 3: { parent: 0 } }],
  // The box is much taller than the parts under it.
  ['a long name at the top', SALES.slice(0, 2), { 1: { name: long } }],
  [
    'long names beside each other',
    [...ORDERS, { name: 'One', parent: 3 }],
    { 2: { name: long }, 3: { name: long } },
  ],
])(
  '%s: no two boxes overlap, and all fit in the drawing',
  (_, rows, changes) => {
    const { boxes, width, height } = lay(rows, changes);
    for (const [index, a] of boxes.entries()) {
      expect(a.x).toBeGreaterThanOrEqual(0);
      expect(a.y).toBeGreaterThanOrEqual(0);
      expect(a.x + a.width).toBeLessThanOrEqual(width);
      expect(a.y + a.height).toBeLessThanOrEqual(height);
      for (const b of boxes.slice(index + 1)) {
        const isApart =
          a.x !== b.x || a.y + a.height <= b.y || b.y + b.height <= a.y;
        expect(isApart, `${a.id} and ${b.id}`).toBe(true);
      }
    }
  },
);

test('a line goes from the side of a number to the side of each part', () => {
  const { boxes, lines } = lay(ORDERS);
  const boxOf = (id) => boxes.find((box) => box.id === id);
  expect(lines.map(({ from, to }) => `${from} ${to}`).sort()).toEqual([
    'p1 p2',
    'p1 p3',
    'p2 p4',
    'p2 p5',
  ]);
  for (const { from, to, points } of lines) {
    const [start, end] = [boxOf(from), boxOf(to)];
    expect(points[0]).toEqual([start.x + start.width, middle(start)]);
    expect(points.at(-1)).toEqual([end.x, middle(end)]);
  }
});

test('the sign is after "Its parts", and "?" when nothing is chosen', () => {
  const signs = (how) =>
    lay(SALES, { 1: { how } }).signs.map(({ text }) => text);
  expect(signs('add')).toEqual(['+']);
  expect(signs('multiply')).toEqual(['\u00d7']);
  expect(signs('')).toEqual(['?']);
});

test('what is open has another color, and "!" in front of its name', () => {
  const boxesOf = (changes) =>
    toShapes(lay(SALES, changes))
      .filter(({ type }) => type === 'group')
      .map(({ data, shapes }) => [
        data.part,
        shapes[0].fill,
        shapes[1].text,
        shapes.at(-1).text,
      ])
      .sort();
  expect(boxesOf({ 1: { name: '' }, 2: { value: ' ' } })).toEqual([
    ['p1', 'refuse-bg', '! Part 1', '1,000'],
    ['p2', 'refuse-bg', '! Visits', '?'],
    ['p3', 'panel', 'Calls', '600'],
  ]);
});

test('a long value stays inside its box', () => {
  const { boxes } = lay(SALES, { 2: { value: 'W'.repeat(20) } });
  const { values } = boxes.find(({ id }) => id === 'p2');
  expect(values.join('')).toBe('W'.repeat(20));
  for (const { names, values: all, width } of boxes)
    for (const words of [...names, ...all])
      expect(measure(words)).toBeLessThan(width);
});

test('without a top there is nothing to draw', () => {
  expect(lay(SALES.slice(1, 2), { 1: { parent: 1 } }).boxes).toEqual([]);
});

// Two whole drawings, down to the pixel. They were looked at on the screen first.
// When the look changes on purpose, look again before saving a new copy.
test.each([
  ['the tree in the spec', ORDERS, {}],
  [
    'long names, and a part without one',
    [...ORDERS, { name: ' ', parent: 3 }],
    { 2: { name: ` ${long} ` }, 3: { how: '' }, 4: { value: '' } },
  ],
  ['two trees', SALES, { 3: { parent: 0 } }],
])('the drawing of %s has not changed', (_, rows, changes) => {
  const { width, height, ...rest } = lay(rows, changes);
  expect({ width, height, shapes: toShapes(rest) }).toMatchSnapshot();
});
