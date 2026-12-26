import { beforeEach, describe, expect, test } from 'vitest';
import { arrowShapes } from '../../lib/drawing.js';
import { layOut, toShapes } from './diagram.js';
import { diagramOf, KEY, SHOP } from './testDiagram.js';

const measure = (text, isBold) => text.length * (isBold ? 8 : 7);
const draw = (columns) => layOut(diagramOf(columns), measure);
const same = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();
const boxOf = ({ boxes }, name) => boxes.find((box) => same(box.name, name));
const textsOf = ({ lines }) => lines.map(({ text }) => text);
const piecesOf = ({ points }) =>
  points.slice(1).map((end, index) => [points[index], end]);

const isStraight = ([[x1, y1], [x2, y2]]) =>
  Math.abs(x1 - x2) < 0.01 || Math.abs(y1 - y2) < 0.01;

// Whether a straight line goes through the inside of a box.
const goesThrough = ([[x1, y1], [x2, y2]], { x, y, width, height }) =>
  Math.max(x1, x2) > x + 0.5 &&
  Math.min(x1, x2) < x + width - 0.5 &&
  Math.max(y1, y2) > y + 0.5 &&
  Math.min(y1, y2) < y + height - 0.5;

const isOnEdge = ([x, y], box) => {
  const [left, top] = [x - box.x, y - box.y];
  const isInside =
    left >= -1 && left <= box.width + 1 && top >= -1 && top <= box.height + 1;
  const toEdge = Math.min(
    Math.abs(left),
    Math.abs(box.width - left),
    Math.abs(top),
    Math.abs(box.height - top),
  );
  return isInside && toEdge <= 1;
};

// Whether two straight lines lie on top of each other for more than 4 pixels.
// Crossing is fine.
const runTogether = (a, b) =>
  [
    [0, 1],
    [1, 0],
  ].some(([along, across]) => {
    const places = [...a, ...b].map((point) => point[across]);
    if (Math.max(...places) - Math.min(...places) >= 1) return false;
    const [one, two] = [a, b].map((piece) =>
      piece.map((point) => point[along]),
    );
    const shared =
      Math.min(Math.max(...one), Math.max(...two)) -
      Math.max(Math.min(...one), Math.min(...two));
    return shared > 4;
  });

// Everything that must never happen, in words.
function findFaults({ width, height, boxes, lines }) {
  const faults = [];
  const isOutside = (x, y) => !(x >= 0 && y >= 0 && x <= width && y <= height);
  boxes.forEach((a, index) => {
    if (isOutside(a.x, a.y) || isOutside(a.x + a.width, a.y + a.height)) {
      faults.push(`${a.name} is outside the diagram`);
    }
    for (const b of boxes.slice(index + 1)) {
      if (
        a.x <= b.x + b.width &&
        b.x <= a.x + a.width &&
        a.y <= b.y + b.height &&
        b.y <= a.y + a.height
      ) {
        faults.push(`${a.name} touches ${b.name}`);
      }
    }
  });
  lines.forEach((line, index) => {
    const name = `${line.from}>${line.to}`;
    const pieces = piecesOf(line);
    if (line.points.some(([x, y]) => isOutside(x, y))) {
      faults.push(`${name} is outside the diagram`);
    }
    if (!pieces.every(isStraight)) faults.push(`${name} is not straight`);
    for (const box of boxes) {
      if (pieces.some((piece) => goesThrough(piece, box))) {
        faults.push(`${name} goes through ${box.name}`);
      }
    }
    if (!isOnEdge(line.points[0], boxOf({ boxes }, line.from))) {
      faults.push(`${name} does not leave its box`);
    }
    if (!isOnEdge(line.points.at(-1), boxOf({ boxes }, line.to))) {
      faults.push(`${name} does not get to its box`);
    }
    for (const other of lines.slice(index + 1)) {
      // Near the table that both go to, they may come together.
      if (same(line.to, other.to)) continue;
      const others = piecesOf(other);
      if (pieces.some((one) => others.some((two) => runTogether(one, two)))) {
        faults.push(`${name} lies on ${other.from}>${other.to}`);
      }
    }
  });
  return faults;
}

describe('the faults are found when they are there', () => {
  const box = (name, x, y) => ({ name, x, y, width: 20, height: 10 });
  const line = (from, to, ...points) => ({ from, to, points });
  const all = [box('a', 40, 10), box('b', 40, 40), box('c', 40, 70)];
  const down = line('a', 'b', [50, 20], [50, 40]);
  const beside = line('a', 'c', [60, 15], [80, 15], [80, 75], [60, 75]);

  test.each([
    ['nothing wrong', all, [down, beside], 0],
    ['boxes that touch', [all[0], box('b', 60, 15)], [], 1],
    ['a box outside', [box('a', 90, 10)], [], 1],
    ['through a box', all, [line('a', 'c', [50, 20], [50, 70])], 1],
    ['not to its box', all, [line('a', 'b', [50, 20], [50, 35])], 1],
    ['not from its box', all, [line('a', 'b', [50, 25], [50, 40])], 1],
    ['aslant', all, [line('a', 'b', [45, 20], [55, 40])], 1],
    [
      'a line outside',
      all,
      [line('a', 'c', [60, 15], [101, 15], [101, 75], [60, 75])],
      1,
    ],
    [
      'on top of each other',
      all,
      [beside, line('c', 'b', [60, 72], [80, 72], [80, 45], [60, 45])],
      1,
    ],
  ])('%s', (_, boxes, lines, number) => {
    expect(findFaults({ width: 100, height: 100, boxes, lines })).toHaveLength(
      number,
    );
  });
});

describe('R9: what is drawn', () => {
  test('AC-19: a box for each table with its columns, and a line for each link', () => {
    const drawing = layOut(SHOP, measure);
    expect(
      drawing.boxes.map(({ name, isThere, lines, more }) => ({
        name,
        isThere,
        more,
        lines: lines.map(({ text, isKey }) => [text, isKey]),
      })),
    ).toEqual([
      {
        name: 'customers',
        isThere: true,
        more: 0,
        lines: [
          ['customer_id', true],
          ['email', false],
        ],
      },
      {
        name: 'orders',
        isThere: true,
        more: 0,
        lines: [
          ['order_id', true],
          ['customer_id', false],
        ],
      },
      {
        name: 'order_lines',
        isThere: true,
        more: 0,
        lines: [
          ['order_id', true],
          ['line', true],
          ['product_id', false],
        ],
      },
      {
        name: 'products',
        isThere: true,
        more: 0,
        lines: [['product_id', true]],
      },
    ]);
    expect(
      drawing.lines.map(({ from, to, isBoth }) => [from, to, isBoth]).sort(),
    ).toEqual([
      ['order_lines', 'orders', false],
      ['order_lines', 'products', false],
      ['orders', 'customers', false],
    ]);
    expect(findFaults(drawing)).toEqual([]);
  });

  test('only "Many to many" has a head at both ends', () => {
    const { lines } = draw([
      ['a', 'x', { to: 'b', link: 'both' }],
      ['b', 'y', { to: 'c', link: 'one' }],
      ['c', 'z', { to: 'a', link: 'many' }],
    ]);
    expect(lines.map(({ from, isBoth }) => [from, isBoth]).sort()).toEqual([
      ['a', true],
      ['b', false],
      ['c', false],
    ]);
  });

  test('a table that is not in the list has one box, for all its links', () => {
    const drawing = draw([
      ['orders', 'a', { to: 'customers' }],
      ['orders', 'b', { to: 'Customers.id' }],
    ]);
    expect(drawing.boxes).toHaveLength(2);
    expect(boxOf(drawing, 'orders').isThere).toBe(true);
    expect(boxOf(drawing, 'customers').isThere).toBe(false);
    expect(drawing.lines).toHaveLength(2);
    expect(findFaults(drawing)).toEqual([]);
  });

  test('a column or a link without a name is not drawn', () => {
    const drawing = draw([
      ['orders', 'a', { to: '  ' }],
      ['orders', '  ', { to: 'orders' }],
      ['', 'b', { to: 'orders' }],
    ]);
    expect(drawing.boxes).toHaveLength(1);
    expect(textsOf(drawing.boxes[0])).toEqual(['a']);
    expect(drawing.lines).toEqual([]);
  });

  test('a name longer than 30 characters is cut, and fits its box', () => {
    const [box] = draw([
      ['t'.repeat(31), 'x'.repeat(30), KEY],
      ['t'.repeat(31), 'y'.repeat(31)],
      // The emoji is the 30th and the 31st place.
      ['t'.repeat(31), `${'z'.repeat(29)}\u{1F680}`],
    ]).boxes;
    const texts = textsOf(box);
    expect(texts[0]).toBe('x'.repeat(30));
    expect(texts[1]).toBe(`${'y'.repeat(30)}...`);
    expect(texts[2].isWellFormed()).toBe(true);
    for (const text of texts) {
      expect(measure(text)).toBeLessThanOrEqual(box.width);
    }
  });
});

describe('AC-22: a box shows up to 12 columns', () => {
  const names = (from, to) =>
    Array.from({ length: to - from + 1 }, (_, index) => `c${from + index}`);
  // The columns c1, c2 of one table. special: { [name]: parts }.
  const boxWith = (number, special = {}) =>
    boxOf(
      draw(names(1, number).map((name) => ['big', name, special[name]])),
      'big',
    );

  test('12 are all there, in their own order', () => {
    const box = boxWith(12, { c12: KEY });
    expect(textsOf(box)).toEqual(names(1, 12));
    expect(box.more).toBe(0);
  });

  test('of 13, one is left out', () => {
    const box = boxWith(13);
    expect(textsOf(box)).toEqual(names(1, 12));
    expect(box.more).toBe(1);
  });

  test('of 20, the keys and the links come first', () => {
    const box = boxWith(20, { c15: KEY, c18: { to: 'big' }, c20: KEY });
    const texts = textsOf(box);
    // The spec doesn't say if a key comes before a link.
    expect(texts.slice(0, 3).sort()).toEqual(['c15', 'c18', 'c20']);
    expect(texts.slice(3)).toEqual(names(1, 9));
    expect(box.more).toBe(8);
  });

  test('with 14 links, 12 are shown and every one has its line', () => {
    const drawing = draw(
      names(1, 14).map((name) => ['big', name, { to: 'other' }]),
    );
    expect(boxOf(drawing, 'big').lines).toHaveLength(12);
    expect(boxOf(drawing, 'big').more).toBe(2);
    expect(drawing.lines).toHaveLength(14);
    expect(findFaults(drawing)).toEqual([]);
  });
});

describe('AC-21: more than 30 boxes', () => {
  const tables = (number, parts) =>
    Array.from({ length: number }, (_, index) => [`t${index}`, 'id', parts]);

  test('30 are drawn, and 31 are not', () => {
    expect(draw(tables(30)).boxes).toHaveLength(30);
    expect(draw(tables(31))).toBeNull();
  });

  test('a table that is not in the list counts too', () => {
    expect(draw(tables(29, { to: 'gone' })).boxes).toHaveLength(30);
    expect(draw(tables(30, { to: 'gone' }))).toBeNull();
  });
});

describe('AC-20: no line runs over a box, and no two boxes touch', () => {
  const link = (from, to, name = 'id') => [from, name, { to }];
  const NAMES = Array.from({ length: 30 }, (_, index) => `t${index}`);

  test.each([
    ['one table', [['a', 'id']]],
    ['one table that links to itself', [link('a', 'a')]],
    ['two that link to each other', [link('a', 'b'), link('b', 'a')]],
    ['30 without a link', NAMES.map((name) => [name, 'id'])],
    ['30 to one', NAMES.map((name) => link(name, 't0'))],
    ['one to 29', NAMES.slice(1).map((name) => link('t0', name, `to_${name}`))],
    ['30 in a ring', NAMES.map((name, i) => link(name, NAMES[(i + 1) % 30]))],
    ['30 that each link to themselves', NAMES.map((name) => link(name, name))],
  ])('%s', (_, columns) => {
    expect(findFaults(draw(columns))).toEqual([]);
  });

  // The same numbers from 0 to 1 for the same seed.
  const randomFrom = (seed) => {
    let last = seed;
    return () => {
      last = (last * 48271) % 2147483647;
      return last / 2147483647;
    };
  };

  // columns: how many each table has at most, or in full. Links can go to any table,
  // their own too, and some to one of two that are not in the list.
  function makeColumns(seed, { tables, columns, links, isFull }) {
    const random = randomFrom(seed);
    const upTo = (number) => Math.floor(random() * number);
    const names = NAMES.slice(0, tables).map(
      (name) => `${name}_${'x'.repeat(upTo(32))}`,
    );
    const targets = tables <= 28 ? [...names, 'gone_1', 'gone_2'] : names;
    const rows = names.flatMap((table) =>
      Array.from({ length: isFull ? columns : 1 + upTo(columns) }, (_, at) => [
        table,
        `c${at}_${'y'.repeat(upTo(32))}`,
        random() < 0.2 ? { ...KEY } : {},
      ]),
    );
    const free = rows.map((_, index) => index);
    for (let left = links; left > 0 && free.length > 0; left -= 1) {
      const [index] = free.splice(upTo(free.length), 1);
      Object.assign(rows[index][2], {
        to: targets[upTo(targets.length)],
        link: random() < 0.2 ? 'both' : 'many',
      });
    }
    return rows;
  }

  test.each([
    { tables: 1, columns: 10, links: 4 },
    { tables: 2, columns: 10, links: 8 },
    { tables: 3, columns: 5, links: 6 },
    { tables: 5, columns: 10, links: 12 },
    { tables: 8, columns: 20, links: 20 },
    { tables: 13, columns: 6, links: 25 },
    { tables: 20, columns: 10, links: 40 },
    { tables: 28, columns: 4, links: 40 },
    { tables: 30, columns: 1, links: 30 },
    { tables: 30, columns: 10, links: 60, isFull: true },
  ])(
    '$tables tables of up to $columns columns, with $links links',
    (size) => {
      for (let seed = 1; seed <= 25; seed += 1) {
        const columns = makeColumns(seed, size);
        const linked = columns.filter(([, , { to }]) => to);
        const gone = linked.filter(([, , { to }]) => to.startsWith('gone'));
        const drawing = draw(columns);
        expect(drawing.boxes, `seed ${seed}`).toHaveLength(
          size.tables + new Set(gone.map(([, , { to }]) => to)).size,
        );
        expect(drawing.lines, `seed ${seed}`).toHaveLength(linked.length);
        expect(findFaults(drawing), `seed ${seed}`).toEqual([]);
      }
    },
    60_000,
  );
});

test('every color in the drawing is one of the tokens', async () => {
  const { readFile } = await import('node:fs/promises');
  const { toShapes } = await import('./diagram.js');
  const tokens = await readFile('src/styles/tokens.css', 'utf8');
  const shapes = toShapes(
    draw([['a', 'id', { key: 'key', to: 'zed' }]]),
  ).flatMap((shape) => shape.shapes ?? [shape]);
  const colors = shapes
    .flatMap(({ fill, line }) => [fill, line])
    .filter(Boolean);
  expect(colors.length).toBeGreaterThan(3);
  for (const color of colors) expect(tokens).toContain(`--${color}:`);
});

describe('R9: the shapes for the screen and the picture', () => {
  // Drawn inside each test, or the mutation tests can't tell which test it is for.
  let drawing;
  let shapes;
  beforeEach(() => {
    drawing = draw([
      [' orders ', ' order_id ', KEY],
      ['orders', 'customer_id', { to: 'customers', link: 'both' }],
      ['orders', 'note'],
      ['customers', 'customer_id', { ...KEY, to: 'countries' }],
    ]);
    shapes = toShapes(drawing);
  });

  test('a box has its name on top, each column under it and "key" at the end', () => {
    const { x, y, width, height, name } = drawing.boxes[0];
    expect(width).toBe(7 * ('order_id'.length + 'key'.length) + 12 + 24);
    expect(height).toBe(30 + 3 * 22 + 6);
    const text = (words, more) => ({
      type: 'text',
      text: words,
      x: x + 12,
      isBold: false,
      align: 'start',
      ...more,
    });
    const boxes = shapes.filter(({ type }) => type === 'group');
    expect(boxes[0]).toEqual({
      type: 'group',
      data: { table: name },
      shapes: [
        {
          type: 'box',
          x,
          y,
          width,
          height,
          radius: 8,
          fill: 'panel',
          line: 'ink',
        },
        text('orders', { y: y + 20, isBold: true }),
        text('order_id', { y: y + 46 }),
        text('key', { x: x + width - 12, y: y + 46, align: 'end' }),
        text('customer_id', { y: y + 68 }),
        text('note', { y: y + 90 }),
      ],
    });
  });

  test('a table that is not in the list says so, in another fill', () => {
    const missing = drawing.boxes.at(-1);
    const { shapes: inside } = shapes.at(-1);
    expect(missing.height).toBe(30 + 22 + 6);
    // Those above each other are as wide as the widest.
    expect(missing.width).toBe(drawing.boxes[1].width);
    expect(draw([['a', 'b', { to: 'gone' }]]).boxes[1].width).toBe(
      7 * 'not in the list'.length + 24,
    );
    expect(inside[0]).toMatchObject({ fill: 'ground', line: 'ink' });
    expect(inside.map(({ text }) => text).filter(Boolean)).toEqual([
      'countries',
      'not in the list',
    ]);
    expect(inside.at(-1)).toMatchObject({
      x: missing.x + 12,
      y: missing.y + 46,
    });
  });

  test('a link has one head, and a link both ways has one at each end', () => {
    const lines = shapes.filter(({ type }) => type !== 'group');
    const [both, one] = drawing.lines;
    const [to, from] = [
      arrowShapes(both.points, {}),
      arrowShapes([...both.points].reverse(), {}),
    ];
    const plainOf = (list) => list.map((shape) => ({ ...shape, data: null }));
    const bare = plainOf(lines);
    expect(lines).toHaveLength(5);
    expect(bare[1]).toEqual(plainOf(from)[1]);
    expect(bare[2]).toEqual(plainOf(to)[1]);
    expect(bare.slice(3)).toEqual(plainOf(arrowShapes(one.points, {})));
    // The line stops where the head at each end begins.
    expect(bare[0].points.at(-1)).toEqual(plainOf(from)[0].points.at(-1));
    expect(bare[0].points[0]).toEqual(plainOf(to)[0].points.at(-1));
    expect(lines[0].data).toMatchObject({ from: both.from, to: both.to });
  });
});
