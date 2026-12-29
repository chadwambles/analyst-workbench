import { describe, expect, test } from 'vitest';
import {
  centerOf,
  dayAt,
  firstInView,
  isInView,
  placeOf,
  scrollFor,
} from './draw/view.js';

const markAt = (id, x, y = 100, width = 12) => ({
  id,
  from: x / 10,
  x,
  y,
  mark: { x, y, width, height: 12 },
});
// 10 pixels for a day, and the first day is 100. The names of the lanes take 144
// pixels on the left, and the axis 28 at the top.
const ACROSS = {
  isDown: false,
  from: 100,
  start: 168,
  zoom: 10,
  left: 144,
  axis: 28,
  events: [markAt('a', 200), markAt('b', 700), markAt('c', 1500, 600)],
};
const DOWN = {
  isDown: true,
  events: [
    { ...markAt('a', 20, 50), from: 1 },
    { ...markAt('b', 20, 400), from: 2 },
    { ...markAt('c', 20, 900), from: 3 },
  ],
  todays: [],
};
// Clear of the names and the axis: 800 by 400.
const boxAt = (scrollLeft, scrollTop = 0) => ({
  scrollLeft,
  scrollTop,
  clientWidth: 944,
  clientHeight: 428,
});

test('the day at a place', () => {
  expect(dayAt(ACROSS, 168)).toBe(100);
  expect(dayAt(ACROSS, 218)).toBe(105);
});

describe('AC-26: the event in the middle of the view', () => {
  test.each([
    // The middle is 144 + 400 = 544 from the left. a is at 206, b at 706 and c at 1506.
    [0, 'b', 137.6],
    // At 1106, as far from b as from c.
    [561, 'b', 193.7],
    [563, 'c', 193.9],
  ])('scrolled %i pixels to the right it is %s', (left, id, day) => {
    const center = centerOf(ACROSS, boxAt(left));
    expect(center.id).toBe(id);
    expect(center.day).toBeCloseTo(day, 5);
  });

  test.each([
    // The middle is 214 from the top. a is at 56, b at 406 and c at 906.
    [0, 'a', 1],
    [30, 'b', 2],
    [500, 'c', 3],
  ])('where time runs down, scrolled %i pixels it is %s', (top, id, day) => {
    expect(centerOf(DOWN, boxAt(0, top))).toEqual({ id, day });
  });

  test('without events there is none', () => {
    expect(centerOf({ ...DOWN, events: [] }, boxAt(0)).id).toBeUndefined();
  });
});

describe('bringing an event in view', () => {
  const [, b, c] = ACROSS.events;
  const wide = markAt('d', 1000, 100, 900);

  test('one in view stays where it is', () => {
    expect(scrollFor(ACROSS, b, boxAt(0))).toBeNull();
    expect(scrollFor(ACROSS, null, boxAt(0))).toBeNull();
  });

  test.each([
    // With 24 pixels to spare. To the right: 700 + 12 + 24 - 944.
    [
      'b, a little too far to the right',
      b,
      boxAt(-209),
      { left: -208, top: 0 },
    ],
    // To the left: 700 - 144 - 24 = 532, so it is not under the names.
    ['b, under the names of the lanes', b, boxAt(533), { left: 532, top: 0 }],
    // 1500 + 12 + 24 - 944 = 592, and 600 + 12 + 24 - 428 = 208.
    ['c, also down', c, boxAt(0), { left: 592, top: 208 }],
    // 600 - 28 - 24 = 548, so it is not under the axis.
    ['c, also up', c, boxAt(600, 580), { left: 600, top: 548 }],
    // 1000 - 144 - 24
    [
      'one that is longer than the box, at its start',
      wide,
      boxAt(0),
      { left: 832, top: 0 },
    ],
    [
      'the first, not further than the start',
      markAt('e', 150),
      boxAt(90),
      { left: 0, top: 0 },
    ],
  ])('%s', (_, event, box, place) => {
    expect(scrollFor(ACROSS, event, box)).toEqual(place);
  });

  test('where time runs down it only goes up and down', () => {
    // 900 + 12 + 24 - 428
    expect(scrollFor(DOWN, DOWN.events[2], boxAt(0))).toEqual({
      left: 0,
      top: 508,
    });
  });

  test('or in the middle of what is clear', () => {
    // 1506 - 144 - 400, and 606 - 28 - 200. Today has no height.
    expect(scrollFor(ACROSS, c, boxAt(0), true)).toEqual({
      left: 962,
      top: 378,
    });
    expect(scrollFor(ACROSS, { x: 1500, y: 0 }, boxAt(0), true)).toEqual({
      left: 956,
      top: 0,
    });
    // 906 - 214
    expect(scrollFor(DOWN, DOWN.events[2], boxAt(0), true)).toEqual({
      left: 0,
      top: 692,
    });
  });
});

test('Tab goes to the first event of which something is in view', () => {
  // a ends at 212, and the names of the lanes at 144.
  expect(firstInView(ACROSS, boxAt(67))).toBe('a');
  expect(firstInView(ACROSS, boxAt(68))).toBe('b');
  expect(firstInView(ACROSS, boxAt(2000))).toBeUndefined();
  expect(firstInView(DOWN, boxAt(0, 61))).toBe('a');
  expect(firstInView(DOWN, boxAt(0, 62))).toBe('b');
});

describe('AC-32: whether today is in view', () => {
  test.each([
    [0, true],
    // Between the names at 144 and the end at 944.
    [456, true],
    [457, false],
  ])('at 600, scrolled %i pixels: %s', (left, expected) => {
    expect(isInView(ACROSS, { x: 600, y: 0 }, boxAt(left))).toBe(expected);
  });

  test('not when it is still to the right', () => {
    expect(isInView(ACROSS, { x: 944, y: 0 }, boxAt(0))).toBe(true);
    expect(isInView(ACROSS, { x: 945, y: 0 }, boxAt(0))).toBe(false);
  });

  test('without today there is nothing to go to', () => {
    expect(isInView(ACROSS, null, boxAt(0))).toBe(true);
  });

  test('in a swimlane on a phone, the one of any lane will do', () => {
    const drawing = { ...DOWN, todays: [{ y: 100 }, { y: 1000 }] };
    const [today] = drawing.todays;
    const isIn = (top) => isInView(drawing, today, boxAt(0, top));
    expect([0, 100, 101, 571, 572, 1000, 1001].map(isIn)).toEqual([
      true,
      true,
      false,
      false,
      true,
      true,
      false,
    ]);
  });
});

describe('AC-26, AC-29: where a new drawing goes', () => {
  const middle = { id: 'c', day: 200 };

  test('zooming keeps the day under the pointer', () => {
    // Day 150 is at 168 + 500 = 668.
    expect(
      placeOf(ACROSS, boxAt(0, 40), { held: { day: 150, at: 300 }, middle }),
    ).toEqual({ left: 368, top: 40 });
  });

  test('zooming on a phone keeps the event in the middle', () => {
    // b is at 406, and half of 428 is 214.
    expect(placeOf(DOWN, boxAt(0), { held: { id: 'b' }, middle })).toEqual({
      left: 0,
      top: 192,
    });
  });

  test('another size keeps the day in the middle', () => {
    // Day 200 is at 1168, less 144 and 400.
    expect(placeOf(ACROSS, boxAt(0, 40), { middle })).toEqual({
      left: 624,
      top: 40,
    });
  });

  test('another layout has the event in the middle', () => {
    expect(placeOf(ACROSS, boxAt(0), { middle, isOther: true }).left).toBe(962);
    expect(placeOf(DOWN, boxAt(0), { middle, isOther: true })).toEqual({
      left: 0,
      top: 692,
    });
  });

  test('typing leaves one that runs down where it is', () => {
    expect(placeOf(DOWN, boxAt(0), { middle })).toBeNull();
    // Without anything in the middle yet there is nothing to keep.
    expect(placeOf(ACROSS, boxAt(0), {})).toBeNull();
  });
});
