// Boxes in a grid, with arrows that run only through the space between them. For a
// drawing with more than one column, such as the table diagram.
//
// The space between two columns, or two rows, is a lane. Each arrow has a track of its
// own in a lane, so no two lie on top of each other. The places are worked out twice:
// first roughly, to see which arrows are side by side, and then with the real widths.
import { numberTracks } from './drawing.js';

const TRACK = 10; // Between two arrows side by side.
const BESIDE = 20; // Between a box and the first arrow along it. A head fits in it.
const BETWEEN = 44; // Between two boxes at least.
const EDGE = 12;
const ROUGH = 100; // How wide a lane is the first time.

const sum = (list) => list.reduce((total, one) => total + one, 0);
const mostOf = (list) => list.reduce((most, one) => Math.max(most, one), 0);

// Puts boxes that are linked close to each other. links: [{ from, to }], the numbers of
// two boxes. Returns [{ column, row }], one for each box.
export function placeBoxes(count, links) {
  const wide = Math.ceil(Math.sqrt(count));
  const high = Math.ceil(count / wide) || 0;
  const next = Array.from({ length: count }, () => []);
  for (const { from, to } of links) {
    if (from === to) continue;
    next[from].push(to);
    next[to].push(from);
  }
  const free = [];
  for (let row = 0; row < high; row += 1) {
    for (let column = 0; column < wide; column += 1) free.push({ column, row });
  }
  const middle = { column: (wide - 1) / 2, row: (high - 1) / 2 };
  const far = (a, b) => Math.abs(a.column - b.column) + Math.abs(a.row - b.row);
  const places = [];
  const left = new Set(next.keys());
  const linked = (box) => next[box].filter((one) => places[one]);

  while (left.size > 0) {
    // The one with the most links to what is there already, then with the most links.
    let box = -1;
    for (const one of left) {
      const more =
        box === -1 ||
        linked(one).length - linked(box).length ||
        next[one].length - next[box].length;
      if (more === true || more > 0) box = one;
    }
    const others = linked(box);
    const cost = (cell) => {
      if (others.length > 0)
        return sum(others.map((o) => far(places[o], cell)));
      return next[box].length > 0 ? far(middle, cell) : 0;
    };
    let best = 0;
    free.forEach((cell, index) => {
      if (cost(cell) < cost(free[best])) best = index;
    });
    [places[box]] = free.splice(best, 1);
    left.delete(box);
  }
  return places;
}

// The first place of each column, row and lane, one after the other.
function startsOf(sizes, lanes) {
  const starts = [];
  let at = 0;
  lanes.forEach((lane, index) => {
    starts.push(at + lane);
    at += lane + (sizes[index] ?? 0);
  });
  return { starts, end: at };
}

// Which way an arrow goes: out of a side of its box, along a lane beside it, if needed
// through a lane between two rows, and into a side of the other box.
function wayOf({ from, to, out, into }, places, tops) {
  const [a, b] = [places[from], places[to]];
  const [start, end] = [tops[a.row] + out, tops[b.row] + into];
  let best = null;
  const take = (way) => {
    if (!best || way.cost < best.cost) best = way;
  };
  for (const first of [a.column + 1, a.column]) {
    for (const last of [b.column + 1, b.column]) {
      if (first === last) {
        take({ first, last, start, end, cost: Math.abs(start - end) });
        continue;
      }
      for (const lane of [a.row, a.row + 1]) {
        const across = tops[lane] - ROUGH / 2;
        const cost =
          Math.abs(start - across) +
          Math.abs(across - end) +
          (Math.abs(first - last) + 1) * ROUGH;
        take({ first, last, start, end, lane, across, cost });
      }
    }
  }
  return best;
}

// boxes: [{ width, height }]. links: [{ from, to, out, into }], the numbers of two
// boxes, and how far from the top of its box an arrow leaves and comes in. (These are
// at least 10 apart, or the same, or two arrows can touch.) places: where each box
// goes, see placeBoxes, for a drawing with an order of its own. Returns
// { width, height, boxes: [{ x, y, width }], lines: [[x, y], ...] for each link }.
export function layBoxes(
  boxes,
  links,
  places = placeBoxes(boxes.length, links),
) {
  const columns = mostOf(places.map(({ column }) => column + 1));
  const rows = mostOf(places.map(({ row }) => row + 1));
  const sizeOf = (count, part, size) =>
    Array.from({ length: count }, (_, number) =>
      mostOf(
        boxes
          .filter((_box, i) => places[i][part] === number)
          .map((box) => box[size]),
      ),
    );
  const widths = sizeOf(columns, 'column', 'width');
  const heights = sizeOf(rows, 'row', 'height');

  // Roughly.
  const rough = startsOf(heights, Array(rows + 1).fill(ROUGH)).starts;
  const ways = links.map((link) => wayOf(link, places, rough));
  const upright = Array.from({ length: columns + 1 }, () => []);
  const level = Array.from({ length: rows + 1 }, () => []);
  const part = (a, b) => ({ top: Math.min(a, b), bottom: Math.max(a, b) });
  for (const way of ways) {
    const { first, last, start, end, lane, across } = way;
    if (lane === undefined) {
      way.one = part(start, end);
      upright[first].push(way.one);
      continue;
    }
    way.one = part(start, across);
    way.across = part(first, last);
    way.other = part(across, end);
    upright[first].push(way.one);
    level[lane].push(way.across);
    upright[last].push(way.other);
  }

  // For real.
  const laneSize = (lane, index, lanes) => {
    const tracks = numberTracks(lane);
    const isOutside = index === 0 || index === lanes.length - 1;
    if (tracks === 0) return isOutside ? EDGE : BETWEEN;
    return Math.max(2 * BESIDE + TRACK * (tracks - 1), isOutside ? 0 : BETWEEN);
  };
  const across = startsOf(widths, upright.map(laneSize));
  const down = startsOf(heights, level.map(laneSize));
  const laneStart = (starts, sizes, index) =>
    (index === 0 ? 0 : starts[index - 1] + sizes[index - 1]) + BESIDE;
  const xOf = (lane, { track }) =>
    laneStart(across.starts, widths, lane) + TRACK * track;
  const yOf = (lane, { track }) =>
    laneStart(down.starts, heights, lane) + TRACK * track;

  const placed = boxes.map((box, index) => ({
    x: across.starts[places[index].column],
    y: down.starts[places[index].row],
    width: widths[places[index].column],
  }));
  const lines = links.map(({ from, to, out, into }, index) => {
    const { first, last, lane, one, across: level_, other } = ways[index];
    const sideOf = (box, beside) =>
      placed[box].x + (beside === places[box].column ? 0 : placed[box].width);
    // Arrows on the two sides of a lane never run at the same height.
    const nudge = (box, beside) => (beside === places[box].column ? -4 : 4);
    const start = placed[from].y + out + nudge(from, first);
    const end = placed[to].y + into + nudge(to, last);
    const x = xOf(first, one);
    const points = [
      [sideOf(from, first), start],
      [x, start],
    ];
    if (lane !== undefined) {
      const y = yOf(lane, level_);
      points.push([x, y], [xOf(last, other), y]);
    }
    points.push(
      [lane === undefined ? x : xOf(last, other), end],
      [sideOf(to, last), end],
    );
    return points;
  });
  return { width: across.end, height: down.end, boxes: placed, lines };
}
