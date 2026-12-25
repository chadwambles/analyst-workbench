import { describe, expect, test } from 'vitest';
import { layOut } from './diagram.js';
import { mapOf, ORDER } from './testMap.js';

const measure = (text) => text.length * 7;
const draw = (statuses, moves) => layOut(mapOf(statuses, moves), measure);
const goes = ({ arrows }) => arrows.map(({ from, to }) => `${from}>${to}`);
const FIVE = [['A', 'start'], ['B'], ['C'], ['D'], ['E', 'end']];

const boxOf = ({ boxes }, id) => boxes.find((box) => box.id === id);
const arrowOf = ({ arrows }, from, to) =>
  arrows.find((arrow) => arrow.from === `s${from}` && arrow.to === `s${to}`);
const across = ({ points }) => points.map(([x]) => x);

const piecesOf = ({ points }) =>
  points.slice(1).map((end, index) => [points[index], end]);

// Whether a line from one point to the other goes through the inside of a box.
function goesThrough([[x1, y1], [x2, y2]], box) {
  const EDGE = 0.01;
  let enter = 0;
  let leave = 1;
  for (const [start, step, low, high] of [
    [x1, x2 - x1, box.x + EDGE, box.x + box.width - EDGE],
    [y1, y2 - y1, box.y + EDGE, box.y + box.height - EDGE],
  ]) {
    if (step === 0) {
      if (start <= low || start >= high) return false;
    } else {
      const times = [(low - start) / step, (high - start) / step];
      enter = Math.max(enter, Math.min(...times));
      leave = Math.min(leave, Math.max(...times));
    }
  }
  return enter < leave;
}

// Whether two lines lie on top of each other for a while. Crossing is fine.
function runTogether([[x1, y1], [x2, y2]], [start, end]) {
  const length = Math.hypot(x2 - x1, y2 - y1);
  if (length === 0) return false;
  const [stepX, stepY] = [(x2 - x1) / length, (y2 - y1) / length];
  const place = ([x, y]) => ({
    along: (x - x1) * stepX + (y - y1) * stepY,
    away: Math.abs((x - x1) * stepY - (y - y1) * stepX),
  });
  const [a, b] = [place(start), place(end)];
  if (a.away >= 1 || b.away >= 1) return false;
  const shared =
    Math.min(length, Math.max(a.along, b.along)) -
    Math.max(0, Math.min(a.along, b.along));
  return shared > 1;
}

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

// Everything that must never happen, in words.
function findFaults({ width, height, boxes, starts, arrows }) {
  const faults = [];
  const isOutside = (x, y) => !(x >= 0 && y >= 0 && x <= width && y <= height);
  boxes.forEach((a, index) => {
    if (isOutside(a.x, a.y) || isOutside(a.x + a.width, a.y + a.height)) {
      faults.push(`${a.id} is outside the diagram`);
    }
    for (const b of boxes.slice(index + 1)) {
      if (
        a.x < b.x + b.width &&
        b.x < a.x + a.width &&
        a.y < b.y + b.height &&
        b.y < a.y + a.height
      ) {
        faults.push(`${a.id} is over ${b.id}`);
      }
    }
  });
  for (const { x, y } of starts) {
    if (isOutside(x, y)) faults.push('a dot is outside the diagram');
    if (
      boxes.some(
        (box) =>
          x > box.x &&
          x < box.x + box.width &&
          y > box.y &&
          y < box.y + box.height,
      )
    ) {
      faults.push('a dot is on a box');
    }
  }
  for (const arrow of arrows) {
    const name = `${arrow.from}>${arrow.to}`;
    if (arrow.points.some(([x, y]) => isOutside(x, y))) {
      faults.push(`${name} is outside the diagram`);
    }
    for (const box of boxes) {
      if (box.id === arrow.from || box.id === arrow.to) continue;
      if (piecesOf(arrow).some((piece) => goesThrough(piece, box))) {
        faults.push(`${name} goes through ${box.id}`);
      }
    }
    if (!isOnEdge(arrow.points[0], boxOf({ boxes }, arrow.from))) {
      faults.push(`${name} does not leave its box`);
    }
    if (!isOnEdge(arrow.points.at(-1), boxOf({ boxes }, arrow.to))) {
      faults.push(`${name} does not get to its box`);
    }
  }
  arrows.forEach((a, index) => {
    for (const b of arrows.slice(index + 1)) {
      if (a.to === b.to) continue;
      const pieces = piecesOf(b);
      if (
        piecesOf(a).some((one) => pieces.some((two) => runTogether(one, two)))
      )
        faults.push(
          `${a.from}>${a.to} and ${b.from}>${b.to} are on top of each other`,
        );
    }
  });
  return faults;
}

test('the faults are found when they are there', () => {
  const box = (id, x, y) => ({ id, x, y, width: 20, height: 10 });
  const all = [box('a', 40, 10), box('b', 40, 40), box('c', 40, 70)];
  const line = (from, to, ...points) => ({ from, to, points });
  const faults = (parts) =>
    findFaults({
      width: 100,
      height: 100,
      boxes: all,
      starts: [],
      arrows: [],
      ...parts,
    });
  const down = line('a', 'b', [50, 20], [50, 40]);
  const beside = line('a', 'c', [60, 15], [80, 15], [80, 75], [60, 75]);
  const back = line('c', 'b', [60, 72], [70, 72], [70, 45], [60, 45]);
  expect(faults({ arrows: [down, beside, back] })).toEqual([]);
  expect(faults({ boxes: [all[0], box('b', 55, 15)] })).toHaveLength(1);
  expect(faults({ boxes: [box('a', 90, 10)] })).toHaveLength(1);
  expect(faults({ starts: [{ x: 50, y: 15 }] })).toHaveLength(1);
  expect(faults({ starts: [{ x: 50, y: -1 }] })).toHaveLength(1);
  expect(faults({ starts: [{ x: 50, y: NaN }] })).toHaveLength(1);
  expect(faults({ arrows: [line('a', 'c', [50, 20], [50, 70])] })).toHaveLength(
    1,
  );
  // Not straight up or down, and still through "b".
  expect(faults({ arrows: [line('a', 'c', [41, 20], [59, 70])] })).toHaveLength(
    1,
  );
  expect(faults({ arrows: [line('a', 'b', [50, 25], [50, 40])] })).toHaveLength(
    1,
  );
  expect(faults({ arrows: [line('a', 'b', [50, 20], [50, 35])] })).toHaveLength(
    1,
  );
  const shared = line('c', 'b', [60, 72], [80, 72], [80, 45], [60, 45]);
  expect(faults({ arrows: [beside, shared] })).toHaveLength(1);
  const outside = line('a', 'c', [60, 15], [101, 15], [101, 75], [60, 75]);
  expect(faults({ arrows: [outside] })).toHaveLength(1);
});

describe('R11: what is drawn', () => {
  test('AC-22: a box for each status, a dot for each start, an arrow for each move', () => {
    const drawing = layOut(ORDER, measure);
    expect(drawing.boxes.map(({ id, kind }) => `${id} ${kind}`)).toEqual([
      's1 start',
      's2 middle',
      's3 end',
      's4 end',
    ]);
    expect(drawing.starts).toHaveLength(1);
    expect(goes(drawing).sort()).toEqual(['s1>s2', 's1>s4', 's2>s3', 's2>s4']);
    expect(findFaults(drawing)).toEqual([]);
  });

  test('the boxes are in one column, in the order of the list', () => {
    const { boxes } = draw([
      ['A long name that takes some room', 'start'],
      ['B'],
      ['Another one', 'end'],
      ['C', 'end'],
    ]);
    expect(boxes.map(({ id }) => id)).toEqual(['s1', 's2', 's3', 's4']);
    boxes.slice(1).forEach((box, index) => {
      const above = boxes[index];
      expect(box.y).toBeGreaterThan(above.y + above.height);
    });
    const left = Math.max(...boxes.map(({ x }) => x));
    const right = Math.min(...boxes.map(({ x, width }) => x + width));
    expect(left).toBeLessThan(right);
  });

  test('a dot is above its own start, and under the box before it', () => {
    const { boxes, starts } = draw([
      ['A', 'start'],
      ['B'],
      ['C', 'start'],
      ['D', 'end'],
    ]);
    expect(starts).toHaveLength(2);
    const [first, second] = [...starts].sort((a, b) => a.y - b.y);
    const [a, b, c] = boxes;
    for (const [dot, box] of [
      [first, a],
      [second, c],
    ]) {
      expect(dot.y).toBeLessThan(box.y);
      expect(dot.x).toBeGreaterThan(box.x);
      expect(dot.x).toBeLessThan(box.x + box.width);
    }
    expect(second.y).toBeGreaterThan(b.y + b.height);
  });

  test('without a start there is no dot', () => {
    expect(draw([['A'], ['B', 'end']]).starts).toEqual([]);
  });

  test('a box has the name in it, and "Status 2" for one without', () => {
    const { boxes } = draw([['Draft', 'start'], ['  '], [''], ['Paid', 'end']]);
    const words = boxes.map(({ lines }) => lines.join(' '));
    // The spec doesn't say if the number is in front of the name.
    expect(words[0]).toMatch(/^(1\. )?Draft$/);
    expect(words[1]).toBe('Status 2');
    expect(words[2]).toBe('Status 3');
    expect(words[3]).toMatch(/^(4\. )?Paid$/);
  });

  test('a long name stays inside its box', () => {
    for (const name of ['x'.repeat(40), 'wide word '.repeat(4).trim()]) {
      const [box] = draw([[name, 'start']]).boxes;
      expect(box.lines.join('').replaceAll(' ', '')).toContain(
        name.replaceAll(' ', ''),
      );
      for (const line of box.lines) {
        expect(measure(line)).toBeLessThanOrEqual(box.width);
      }
    }
  });

  test('AC-23: a move without a "from" or a "to", or to the same status, is not drawn', () => {
    const drawing = draw(FIVE, [
      [1, 2],
      [1, 0],
      [0, 3],
      [0, 0],
      [2, 2],
    ]);
    expect(goes(drawing)).toEqual(['s1>s2']);
    expect(findFaults(drawing)).toEqual([]);
  });

  test('two moves with the same "from" and "to" are one arrow', () => {
    const drawing = draw(FIVE, [
      [1, 2],
      [1, 2, 'Shop owner'],
      [2, 1],
    ]);
    expect(goes(drawing).sort()).toEqual(['s1>s2', 's2>s1']);
  });
});

describe('R11: which way an arrow goes', () => {
  const sides = ({ boxes }) => ({
    left: Math.min(...boxes.map(({ x }) => x)),
    right: Math.max(...boxes.map(({ x, width }) => x + width)),
  });

  test('to the next status it goes straight down', () => {
    const drawing = draw(FIVE, [
      [1, 2],
      [2, 3],
      [3, 1],
      [1, 4],
    ]);
    for (const [from, to] of [
      [1, 2],
      [2, 3],
    ]) {
      const { points } = arrowOf(drawing, from, to);
      expect(new Set(points.map(([x]) => x)).size).toBe(1);
      const [above, below] = drawing.boxes.slice(from - 1, to);
      expect(points[0][1]).toBeCloseTo(above.y + above.height, 0);
      expect(points.at(-1)[1]).toBeCloseTo(below.y, 0);
    }
  });

  test('further down it goes on the right', () => {
    const drawing = draw(FIVE, [
      [1, 3],
      [2, 5],
    ]);
    const { left, right } = sides(drawing);
    for (const arrow of drawing.arrows) {
      expect(Math.max(...across(arrow))).toBeGreaterThan(right);
      expect(Math.min(...across(arrow))).toBeGreaterThanOrEqual(left);
    }
  });

  test('up it goes on the left, also to the one just above', () => {
    const drawing = draw(FIVE, [
      [3, 2],
      [4, 1],
    ]);
    const { left, right } = sides(drawing);
    for (const arrow of drawing.arrows) {
      expect(Math.min(...across(arrow))).toBeLessThan(left);
      expect(Math.max(...across(arrow))).toBeLessThanOrEqual(right);
    }
  });

  test('arrows to the same status share a line, and others have their own', () => {
    const drawing = draw(FIVE, [
      [1, 4],
      [2, 4],
      [1, 5],
      [4, 1],
      [3, 1],
      [4, 2],
    ]);
    const farthest = (from, to) =>
      Math.max(...across(arrowOf(drawing, from, to)));
    const leftmost = (from, to) =>
      Math.min(...across(arrowOf(drawing, from, to)));
    expect(farthest(1, 4)).toBe(farthest(2, 4));
    expect(farthest(1, 5)).not.toBe(farthest(1, 4));
    expect(leftmost(4, 1)).toBe(leftmost(3, 1));
    expect(leftmost(4, 2)).not.toBe(leftmost(4, 1));
    expect(findFaults(drawing)).toEqual([]);
  });
});

// The same maps each time.
function makeRandom(seed) {
  let state = seed;
  return (count) => {
    state = (state * 1103515245 + 12345) % 2147483648;
    return Math.floor((state / 2147483648) * count);
  };
}

describe('nothing is drawn over something else', () => {
  const pairs = (count, isWanted) =>
    Array.from({ length: count * count }, (_, i) => [
      Math.floor(i / count) + 1,
      (i % count) + 1,
    ]).filter(([from, to]) => isWanted(from, to));

  test.each([
    ['one status', [['A', 'start']], []],
    ['every move there is', FIVE, pairs(5, () => true)],
    [
      'every status is a start',
      FIVE.map(([name]) => [name, 'start']),
      pairs(5, (from, to) => from !== to),
    ],
    [
      'one status leads to all others',
      Array.from({ length: 30 }, (_, i) => [`S${i}`]),
      pairs(30, (from) => from === 15),
    ],
    [
      'all lead to one',
      Array.from({ length: 30 }, (_, i) => [`S${i}`]),
      pairs(30, (_, to) => to === 15),
    ],
  ])('%s', (_, statuses, moves) => {
    const drawing = draw(statuses, moves);
    expect(drawing.boxes).toHaveLength(statuses.length);
    expect(findFaults(drawing)).toEqual([]);
  });

  test('AC-27: in 300 maps of up to 30 statuses and 100 moves', () => {
    const random = makeRandom(16);
    const kinds = ['middle', 'middle', 'start', 'end'];
    for (let turn = 0; turn < 300; turn += 1) {
      const count = 1 + (turn % 30);
      const statuses = Array.from({ length: count }, () => [
        random(8)
          ? 'word '.repeat(1 + random(8)).trim()
          : 'x'.repeat(random(41)),
        kinds[random(4)],
      ]);
      // 0 is no status.
      const moves = Array.from({ length: random(101) }, () => [
        random(count + 1),
        random(count + 1),
      ]);
      const drawing = draw(statuses, moves);
      const wanted = moves
        .filter(([from, to]) => from && to && from !== to)
        .map(([from, to]) => `s${from}>s${to}`);
      expect(goes(drawing).sort()).toEqual([...new Set(wanted)].sort());
      expect(findFaults(drawing)).toEqual([]);
    }
  }, 30_000);
});
