import * as fc from 'fast-check';
import { beforeEach, describe, expect, test } from 'vitest';
import { boxesOf } from './draw/paper.js';
import { draw, hiddenWords } from './drawing.js';

const STORIES = ['zigzag', 'storyline', 'spine'];
const LAYOUTS = ['horizontal', 'vertical', 'swimlane', ...STORIES];
const TO_SCALE = ['horizontal', 'swimlane'];
const WIDE = 1280;
const NARROW = 340;
const TODAY = 740054; // March 14, 2027

const measure = (text, isBold) => text.length * (isBold ? 8 : 7);
const drawn = (timeline, layout, parts = {}) =>
  draw(timeline, {
    layout,
    width: WIDE,
    zoom: null,
    today: TODAY,
    measure,
    ...parts,
  });

// Ids are e1, l1 and r1, and so on. The lane of an event is such an id.
const timelineOf = (events, { lanes = [], eras = [], today = 'yes' } = {}) => ({
  id: 'a',
  title: 'Office move',
  layout: 'horizontal',
  theme: 'sage',
  today,
  events: events.map((one, index) => ({
    id: `e${index + 1}`,
    name: `Event ${index + 1}`,
    start: '',
    end: '',
    lane: '',
    detail: '',
    color: '',
    why: '',
    ...one,
  })),
  lanes: lanes.map((name, index) => ({
    id: `l${index + 1}`,
    name,
    one: 'no',
    color: '',
  })),
  eras: eras.map(([name, start, end], index) => ({
    id: `r${index + 1}`,
    name,
    start,
    end,
    color: '',
  })),
  updatedAt: '',
});
const starts = (...dates) => timelineOf(dates.map((start) => ({ start })));
const idsOf = ({ events }) => events.map(({ id }) => id);
const eventOf = ({ events }, id) => events.find((one) => one.id === id);
const titlesOf = ({ events }) =>
  events.map(({ title }) => title).filter(Boolean);
const letters = (lines) => lines.join('').replace(/\s/g, '');

const NEAR = 0.01; // Less than anyone can see.
const isOver = (a, b) =>
  a.x + NEAR < b.x + b.width &&
  b.x + NEAR < a.x + a.width &&
  a.y + NEAR < b.y + b.height &&
  b.y + NEAR < a.y + a.height;
const isInside = (one, box) =>
  one.x >= box.x - NEAR &&
  one.y >= box.y - NEAR &&
  one.x + one.width <= box.x + box.width + NEAR &&
  one.y + one.height <= box.y + box.height + NEAR;

function overlaps(boxes) {
  const sorted = boxes.toSorted((a, b) => a.x - b.x);
  const found = [];
  sorted.forEach((a, index) => {
    for (let at = index + 1; at < sorted.length; at += 1) {
      if (sorted[at].x >= a.x + a.width) break;
      if (isOver(a, sorted[at])) found.push([a, sorted[at]]);
    }
  });
  return found;
}

// Everything that must never be so, in words. Fine is an empty list.
function faultsOf(drawing, width) {
  const { events, eras, lanes, ticks, today, hidden } = drawing;
  const faults = [];
  const whole = { x: 0, y: 0, width: drawing.width, height: drawing.height };
  const named = [...eras, ...lanes];
  const points = [...ticks, ...(today ? [today] : [])].map(({ x, y }) => ({
    x,
    y,
    width: 0,
    height: 0,
  }));
  const shapes = [
    ...events,
    ...titlesOf(drawing),
    ...named,
    ...named.map(({ name }) => name),
    ...points,
  ];
  if (!shapes.every((one) => isInside(one, whole))) {
    faults.push('something is outside the drawing');
  }
  if (overlaps(titlesOf(drawing)).length > 0) faults.push('titles overlap');
  if (hidden !== events.filter(({ title }) => title === null).length) {
    faults.push('hidden is not the number of titles without room');
  }
  if (drawing.isDown && drawing.width > width + NEAR) {
    faults.push('the page would scroll sideways');
  }
  if (
    titlesOf(drawing).some((title) =>
      title.lines.some((line) => measure(line, false) > title.width + NEAR),
    )
  ) {
    faults.push('a title is wider than its place');
  }
  return faults;
}

const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];
// A random date in words, with the first day it can be.
const dates = fc
  .record({
    year: fc.integer({ min: 2020, max: 2034 }),
    month: fc.integer({ min: 0, max: 11 }),
    day: fc.integer({ min: 1, max: 28 }),
    exact: fc.constantFrom('day', 'day', 'day', 'month', 'year'),
  })
  .map(({ year, month, day, exact }) => ({
    text: {
      day: `${MONTHS[month]} ${day}, ${year}`,
      month: `${MONTHS[month]} ${year}`,
      year: `${year}`,
    }[exact],
    first: Date.UTC(
      year,
      exact === 'year' ? 0 : month,
      exact === 'day' ? day : 1,
    ),
  }));
const names = fc.oneof(
  { weight: 5, arbitrary: fc.string({ minLength: 1, maxLength: 30 }) },
  { weight: 1, arbitrary: fc.constant('x'.repeat(120)) },
  { weight: 1, arbitrary: fc.constant('Move it now '.repeat(10).trim()) },
);
const randomTimeline = fc
  .record({
    events: fc.array(
      fc.record({
        name: names,
        date: fc.option(dates, { freq: 8 }),
        end: fc.option(dates),
        lane: fc.constantFrom('', 'l1', 'l2', 'l3'),
      }),
      { minLength: 1, maxLength: 40 },
    ),
    eras: fc.array(fc.tuple(dates, dates), { maxLength: 4 }),
  })
  .map(({ events, eras }) => ({
    firsts: Object.fromEntries(
      events.map(({ date }, index) => [`e${index + 1}`, date?.first]),
    ),
    timeline: timelineOf(
      events.map(({ name, date, end, lane }) => ({
        name,
        lane,
        start: date?.text ?? 'soon',
        // Also ends before the start.
        end: end?.text ?? '',
      })),
      {
        lanes: ['Office', 'IT', 'x'.repeat(60)],
        eras: eras.map((pair, index) => {
          const [a, b] = pair.toSorted((one, two) => one.first - two.first);
          return [`Era ${index}`, a.text, b.text];
        }),
      },
    ),
  }));
const boxes = fc.record({
  width: fc.constantFrom(300, NARROW, 699, 700, 900, WIDE),
  zoom: fc.constantFrom(null, 1, 8, 40),
});

describe('any timeline', () => {
  test.each(LAYOUTS)(
    'AC-21, AC-24, AC-31: %s has every event with a date once, in order, and nothing overlaps or falls outside',
    (layout) => {
      fc.assert(
        fc.property(
          randomTimeline,
          boxes,
          ({ timeline, firsts }, { width, zoom }) => {
            const drawing = drawn(timeline, layout, { width, zoom });
            expect(faultsOf(drawing, width)).toEqual([]);
            const ids = idsOf(drawing);
            expect(ids.toSorted()).toEqual(
              Object.keys(firsts)
                .filter((id) => firsts[id] !== undefined)
                .toSorted(),
            );
            const times = ids.map((id) => firsts[id]);
            expect(times).toEqual(times.toSorted((a, b) => a - b));
            expect(drawing.isDown).toBe(
              !TO_SCALE.includes(layout) || width < 700,
            );
          },
        ),
        { numRuns: 60 },
      );
    },
  );

  test.each(TO_SCALE)('AC-22: %s is to scale from 700px', (layout) => {
    fc.assert(
      fc.property(
        randomTimeline,
        fc.constantFrom(null, 1, 8, 40),
        ({ timeline, firsts }, zoom) => {
          const drawing = drawn(timeline, layout, { zoom });
          expect(drawing.isToScale).toBe(true);
          const [first] = drawing.events;
          for (const one of drawing.events) {
            const days = (firsts[one.id] - firsts[first.id]) / 86_400_000;
            const off = one.x - first.x - days * drawing.zoom;
            // Half a pixel, for a drawing on whole pixels.
            expect(Math.abs(off)).toBeLessThanOrEqual(0.5);
          }
        },
      ),
      { numRuns: 60 },
    );
  });
});

test.each(LAYOUTS)('%s does not go by the layout of the timeline', (layout) => {
  const timeline = starts('March 2027', 'May 2027');
  expect(drawn({ ...timeline, layout: 'vertical' }, layout)).toEqual(
    drawn({ ...timeline, layout: 'swimlane' }, layout),
  );
});

describe('AC-22: twice the time is twice the distance', () => {
  // 10 and then 20 days later.
  const timeline = starts('March 1, 2027', 'March 11, 2027', 'March 31, 2027');

  test.each(TO_SCALE)('in %s', (layout) => {
    const [a, b, c] = drawn(timeline, layout).events;
    expect(b.x - a.x).toBeGreaterThan(0);
    expect((c.x - b.x) / (b.x - a.x)).toBeCloseTo(2, 1);
  });

  test.each(TO_SCALE)('a bar in %s is as long as its days', (layout) => {
    const drawing = drawn(
      timelineOf([
        // 31 + 30 = 61 days, and 31 + 30 + 31 + 30 = 122 days.
        { start: 'March 1, 2027', end: 'April 30, 2027' },
        { start: 'May 1, 2027', end: 'August 30, 2027' },
      ]),
      layout,
    );
    const [a, b] = drawing.events;
    expect(Math.abs(a.width - 61 * drawing.zoom)).toBeLessThanOrEqual(0.5);
    expect(Math.abs(b.width - 122 * drawing.zoom)).toBeLessThanOrEqual(0.5);
  });

  test('vertical is in order of time, and not to scale', () => {
    const drawing = drawn(timeline, 'vertical');
    expect(drawing).toMatchObject({ isDown: true, isToScale: false });
    const [a, b, c] = titlesOf(drawing);
    expect(b.y).toBeGreaterThanOrEqual(a.y + a.height);
    expect(c.y).toBeGreaterThanOrEqual(b.y + b.height);
  });
});

describe('AC-23: under 700px', () => {
  const LONG = 'x'.repeat(120);
  const timeline = timelineOf(
    [
      { name: 'Sign the lease', start: 'March 14, 2027', lane: 'l1' },
      { name: LONG, start: 'April 2027', end: 'August 2027', lane: 'l2' },
      { name: 'Move the servers over a weekend', start: '2027', lane: 'l1' },
      { name: 'Open the doors', start: 'September 1, 2027' },
    ],
    { lanes: ['Office', 'IT'] },
  );

  test.each(LAYOUTS)('time runs down in %s from 699px', (layout) => {
    expect(drawn(timeline, layout, { width: 699 }).isDown).toBe(true);
    expect(drawn(timeline, layout, { width: 700 }).isDown).toBe(
      !TO_SCALE.includes(layout),
    );
  });

  test.each(LAYOUTS)('every title is whole in %s', (layout) => {
    const drawing = drawn(timeline, layout, { width: NARROW });
    expect(faultsOf(drawing, NARROW)).toEqual([]);
    for (const { id, name } of timeline.events) {
      const { title } = eventOf(drawing, id);
      expect(letters(title.lines)).toBe(letters([name]));
    }
  });

  test('horizontal is one column, and more time is never less distance', () => {
    // 5 days, then 200 days.
    const { events } = drawn(
      starts('March 1, 2027', 'March 6, 2027', 'September 22, 2027'),
      'horizontal',
      { width: NARROW },
    );
    const [a, b, c] = events;
    expect(b.y).toBeGreaterThan(a.y);
    expect(c.y - b.y).toBeGreaterThanOrEqual(b.y - a.y);
  });

  test('swimlane has one lane under the other, in order of time in each', () => {
    const drawing = drawn(timeline, 'swimlane', { width: NARROW });
    const lanes = drawing.lanes.toSorted((a, b) => a.y - b.y);
    expect(lanes).toHaveLength(3);
    lanes.slice(1).forEach((lane, index) => {
      const above = lanes[index];
      expect(lane.y).toBeGreaterThanOrEqual(above.y + above.height - NEAR);
    });
    // The year 2027 starts before March 14.
    expect(eventOf(drawing, 'e3').y).toBeLessThan(eventOf(drawing, 'e1').y);
  });
});

describe('R8, R10: lanes', () => {
  const events = [
    { start: 'March 1, 2027', lane: 'l2' },
    { start: 'March 3, 2027', lane: 'l1' },
    { start: 'March 5, 2027', lane: 'l2' },
  ];

  test.each([WIDE, NARROW])('each event is in its lane, at %ipx', (width) => {
    const drawing = drawn(
      timelineOf([...events, { start: 'March 7, 2027' }], {
        lanes: ['Office', 'IT'],
      }),
      'swimlane',
      { width },
    );
    const laneOf = (id) => drawing.lanes.find((lane) => lane.id === id);
    expect(drawing.lanes.map(({ id }) => id).toSorted()).toEqual([
      '',
      'l1',
      'l2',
    ]);
    expect(laneOf('l1').y).toBeLessThan(laneOf('l2').y);
    expect(overlaps(drawing.lanes)).toEqual([]);
    for (const [id, lane] of [
      ['e1', 'l2'],
      ['e2', 'l1'],
      ['e3', 'l2'],
      ['e4', ''],
    ]) {
      const { y, height, title } = eventOf(drawing, id);
      const { y: top, height: tall } = laneOf(lane);
      for (const one of [{ y, height }, title]) {
        expect(one.y).toBeGreaterThanOrEqual(top - NEAR);
        expect(one.y + one.height).toBeLessThanOrEqual(top + tall + NEAR);
      }
    }
    expect(letters(laneOf('l1').name.lines)).toBe('Office');
    expect(letters(laneOf('').name.lines)).toBe('Nolane');
  });

  test('"No lane" only shows when there is an event without one', () => {
    const { lanes } = drawn(
      timelineOf(events, { lanes: ['Office', 'IT'] }),
      'swimlane',
    );
    expect(lanes.map(({ id }) => id)).toEqual(['l1', 'l2']);
  });

  test.each(['horizontal', 'vertical'])('%s has no lanes', (layout) => {
    expect(
      drawn(timelineOf(events, { lanes: ['Office', 'IT'] }), layout).lanes,
    ).toEqual([]);
  });
});

describe('AC-25: titles without room', () => {
  test('300 events on one day all have a mark, and a line can say how many titles do not fit', () => {
    const drawing = drawn(
      timelineOf(
        Array.from({ length: 300 }, () => ({ start: 'March 14, 2027' })),
      ),
      'horizontal',
    );
    expect(drawing.events).toHaveLength(300);
    expect(faultsOf(drawing, WIDE)).toEqual([]);
    expect(drawing.hidden).toBeGreaterThan(0);
  });

  test('with room for all, none is hidden', () => {
    const drawing = drawn(
      starts('March 1, 2027', 'June 1, 2027', 'September 1, 2027'),
      'horizontal',
    );
    expect(drawing.hidden).toBe(0);
  });

  test('titles are above and below the line', () => {
    // Twelve days next to each other in a year, so one side is not enough.
    const days = Array.from({ length: 12 }, (_, index) => ({
      name: 'Twelve words',
      start: `June ${index + 1}, 2027`,
    }));
    const { events } = drawn(
      timelineOf([
        { start: 'January 1, 2027' },
        ...days,
        { start: 'December 31, 2027' },
      ]),
      'horizontal',
    );
    const shown = events.filter(({ title }) => title);
    expect(
      shown.some(({ y, title }) => title.y + title.height <= y + NEAR),
    ).toBe(true);
    expect(
      shown.some(({ y, height, title }) => title.y >= y + height - NEAR),
    ).toBe(true);
  });

  test.each(['vertical', 'swimlane'])('%s never leaves one out', (layout) => {
    const day = { start: 'March 14, 2027' };
    const drawing = drawn(timelineOf(Array(40).fill(day)), layout);
    expect(drawing.hidden).toBe(0);
    expect(titlesOf(drawing)).toHaveLength(40);
    expect(faultsOf(drawing, WIDE)).toEqual([]);
  });

  test('the line has the words of R10', () => {
    expect(hiddenWords(12)).toBe(
      "12 titles don't fit. Zoom in, or use Vertical.",
    );
    expect(hiddenWords(12, false)).toBe("12 titles don't fit. Use Vertical.");
    expect(hiddenWords(1)).toBe(
      "1 title doesn't fit. Zoom in, or use Vertical.",
    );
  });
});

describe('AC-28: only a year or a month', () => {
  test.each(TO_SCALE)('is drawn over that whole time in %s', (layout) => {
    const drawing = drawn(
      timelineOf([
        { start: '2027' },
        { start: 'January 1, 2027' },
        { start: 'March 2027' },
        { start: 'March 1, 2027', end: 'March 31, 2027' },
        { start: 'April 2027', end: 'May 2027' },
      ]),
      layout,
    );
    const at = (id) => eventOf(drawing, id);
    expect(drawing.events.map(({ id, isVague }) => [id, isVague])).toEqual([
      ['e1', true],
      ['e2', false],
      ['e3', true],
      ['e4', false],
      ['e5', false],
    ]);
    expect(at('e1').x).toBeCloseTo(at('e2').x, 1);
    expect(Math.abs(at('e1').width - 365 * drawing.zoom)).toBeLessThan(0.5);
    expect(at('e3').x).toBeCloseTo(at('e4').x, 1);
    expect(at('e3').width).toBeCloseTo(at('e4').width, 1);
  });

  test.each(LAYOUTS)('%s knows it also at 340px', (layout) => {
    const { events } = drawn(starts('2027', 'March 14, 2027'), layout, {
      width: NARROW,
    });
    expect(events.map(({ isVague }) => isVague)).toEqual([true, false]);
  });
});

test.each(TO_SCALE)(
  'R9: an end before its start is not drawn in %s',
  (layout) => {
    const { events } = drawn(
      timelineOf([
        { start: 'March 1, 2027' },
        { start: 'June 1, 2027', end: 'January 1, 2027' },
        { start: 'December 1, 2027' },
      ]),
      layout,
    );
    expect(events[1].width).toBeCloseTo(events[0].width, 1);
  },
);

describe('AC-31: eras', () => {
  const timeline = timelineOf(
    [
      { start: 'January 1, 2027' },
      { start: 'March 1, 2027', end: 'July 31, 2027' },
      { start: 'December 31, 2027' },
    ],
    {
      eras: [
        ['Getting ready', 'March 2027', 'July 2027'],
        ['The move', 'June 2027', 'September 2027'],
      ],
    },
  );

  test.each(TO_SCALE)('are at their place in time in %s', (layout) => {
    const drawing = drawn(timeline, layout);
    const [era, other] = drawing.eras;
    const event = eventOf(drawing, 'e2');
    expect(era.x).toBeCloseTo(event.x, 1);
    expect(era.width).toBeCloseTo(event.width, 1);
    // From March 1 to June 1 are 31 + 30 + 31 = 92 days.
    expect(Math.abs(other.x - era.x - 92 * drawing.zoom)).toBeLessThan(0.5);
  });

  test.each(
    LAYOUTS.flatMap((layout) => [
      [layout, WIDE],
      [layout, NARROW],
    ]),
  )('that overlap both have their name in %s at %ipx', (layout, width) => {
    const { eras } = drawn(timeline, layout, { width });
    expect(eras.map(({ id }) => id)).toEqual(['r1', 'r2']);
    expect(eras.map(({ name }) => letters(name.lines))).toEqual([
      'Gettingready',
      'Themove',
    ]);
    expect(overlaps(eras.map(({ name }) => name))).toEqual([]);
  });
});

describe('AC-29, R11: zoom', () => {
  const YEAR = starts('January 1, 2027', 'December 31, 2027');

  test.each(TO_SCALE)('without one, all of %s is in view', (layout) => {
    const drawing = drawn(YEAR, layout);
    expect(drawing.width).toBeLessThanOrEqual(WIDE);
    // Not a small drawing in a corner either.
    const [a, b] = drawing.events;
    expect(b.x - a.x).toBeGreaterThan(WIDE / 2);
  });

  test.each(TO_SCALE)('one day is as wide as asked in %s', (layout) => {
    const { events, zoom } = drawn(YEAR, layout, { zoom: 10 });
    expect(zoom).toBe(10);
    // From January 1 to December 31 are 364 days.
    expect(Math.abs(events[1].x - events[0].x - 3640)).toBeLessThan(0.5);
  });

  test.each(TO_SCALE)(
    'in %s a day is never wider than 40 pixels, and all of it is never less than in view',
    (layout) => {
      expect(drawn(YEAR, layout, { zoom: 40 }).zoom).toBe(40);
      expect(drawn(YEAR, layout, { zoom: 400 }).zoom).toBe(40);
      expect(drawn(YEAR, layout, { zoom: 0.001 }).zoom).toBeCloseTo(
        drawn(YEAR, layout).zoom,
        5,
      );
    },
  );

  test.each(TO_SCALE)(
    'in %s ten thousand years stay as wide as a browser can scroll',
    (layout) => {
      const drawing = drawn(starts('1', '9999'), layout, { zoom: 40 });
      expect(drawing.zoom).toBeLessThan(40);
      // Firefox stops first, at almost 17.9 million pixels.
      expect(drawing.width).toBeLessThan(17_900_000);
    },
  );
});

describe('R11: the marks on the line', () => {
  const YEAR = ['January 1, 2027', 'December 31, 2027'];

  test.each([
    ['ten days', ['March 1, 2027', 'March 10, 2027'], null],
    ['a year', YEAR, null],
    ['a year', YEAR, 40],
    ['ten years', ['2020', '2029'], null],
    ['two centuries', ['1801', '2000'], null],
    ['two thousand years', ['1', '2000'], null],
    ['all years', ['1', '9999'], null],
  ])('of %s have room for their words: %#', (_, dates, zoom) => {
    for (const layout of TO_SCALE) {
      const { ticks } = drawn(starts(...dates), layout, { zoom });
      expect(ticks.length).toBeGreaterThan(1);
      ticks.slice(1).forEach(({ x, words }, index) => {
        const before = ticks[index];
        const [a, b] = [before.words, words].map((one) => measure(one, false));
        // Whether the words start at the mark or are in the middle of it.
        expect(x - before.x).toBeGreaterThanOrEqual(Math.min(a, (a + b) / 2));
        expect(words).toMatch(/\S/);
      });
    }
  });

  test('have the year once at the start, and at each January', () => {
    const wordsIn = (...dates) =>
      drawn(starts(...dates), 'horizontal').ticks.map(({ words }) => words);
    expect(wordsIn('January 20, 2027', 'October 1, 2027').slice(0, 3)).toEqual([
      'Feb 2027',
      'Mar',
      'Apr',
    ]);
    const long = wordsIn('October 5, 2026', 'December 1, 2028');
    expect(long.filter((words) => /\d/.test(words))).toEqual([
      'Jan 2027',
      'Jan 2028',
    ]);
  });

  test.each(TO_SCALE)('are closer in time when %s is zoomed in', (layout) => {
    const daysBetween = (zoom) => {
      const drawing = drawn(starts(...YEAR), layout, { zoom });
      const [, a, b] = drawing.ticks;
      return (b.x - a.x) / drawing.zoom;
    };
    expect(daysBetween(40)).toBeLessThan(daysBetween(null));
  });
});

describe('R10: the title of an event', () => {
  test('is under a bar that leaves no room for it', () => {
    const drawing = drawn(
      timelineOf([
        { start: 'January 1, 2027' },
        {
          name: 'A long title that goes on '.repeat(6).trim(),
          start: 'January 20, 2027',
          end: 'December 10, 2027',
        },
        { start: 'December 31, 2027' },
      ]),
      'swimlane',
      { width: 900 },
    );
    const { mark, title } = eventOf(drawing, 'e2');
    expect(title.y).toBeGreaterThanOrEqual(mark.y + mark.height - NEAR);
    expect(title.x).toBeGreaterThanOrEqual(mark.x - NEAR);
    expect(drawing.height).toBeGreaterThanOrEqual(title.y + title.height);
  });

  test.each(LAYOUTS)('without one says so in %s', (layout) => {
    const drawing = drawn(timelineOf([{ name: '', start: '2027' }]), layout);
    const [{ title, texts }] = drawing.events;
    const lines = [title, ...texts].filter(Boolean).flatMap((one) => one.lines);
    expect(lines).toContain('No title');
  });
});

describe('AC-32: today', () => {
  const YEAR = ['January 1, 2027', 'December 31, 2027'];

  test.each(TO_SCALE)('is at its place in time in %s', (layout) => {
    const drawing = drawn(starts(...YEAR), layout, { zoom: 10 });
    // March 14 is 31 + 28 + 13 = 72 days after January 1. It is on that day.
    const from = drawing.today.x - drawing.events[0].x;
    expect(from).toBeGreaterThanOrEqual(720 - 0.5);
    expect(from).toBeLessThanOrEqual(730 + 0.5);
  });

  test.each(LAYOUTS)('shows in %s when it is on the timeline', (layout) => {
    for (const width of [WIDE, NARROW]) {
      expect(drawn(starts(...YEAR), layout, { width }).today).not.toBeNull();
    }
  });

  test.each([
    ['before the first date', 739000],
    ['after the last date', 741000],
  ])('does not show %s', (_, today) => {
    for (const layout of LAYOUTS) {
      expect(drawn(starts(...YEAR), layout, { today }).today).toBeNull();
    }
  });

  test('does not show when "Show today" is off', () => {
    const timeline = { ...starts(...YEAR), today: 'no' };
    for (const layout of LAYOUTS) {
      expect(drawn(timeline, layout).today).toBeNull();
    }
  });
});

describe('AC-33: the smallest timelines', () => {
  const DAY = 'March 14, 2027';
  test.each([
    ['one event', starts(DAY), 1],
    ['all events on one day', starts(DAY, DAY, DAY), 3],
    ['the first day there is', starts('January 1, 0001'), 1],
    ['the last day there is', starts('December 31, 9999'), 1],
  ])('%s still draws, and fits', (_, timeline, number) => {
    for (const layout of LAYOUTS) {
      for (const width of [WIDE, NARROW]) {
        const drawing = drawn(timeline, layout, { width });
        expect(drawing.events).toHaveLength(number);
        expect(faultsOf(drawing, width)).toEqual([]);
        expect(drawing.width).toBeLessThanOrEqual(width);
        expect(drawing.height).toBeGreaterThan(0);
        expect(Number.isFinite(drawing.zoom)).toBe(true);
      }
    }
  });

  test('no events, or none with a date, give no marks', () => {
    for (const layout of LAYOUTS) {
      expect(drawn(timelineOf([]), layout).events).toEqual([]);
      expect(drawn(starts('soon', ''), layout).events).toEqual([]);
    }
  });
});

describe('AC-24: 300 events in 10 lanes', () => {
  const full = timelineOf(
    Array.from({ length: 300 }, (_, index) => ({
      name: `Event ${index + 1} ${'with a longer title '.repeat(index % 5)}`,
      start: `${MONTHS[(index * 7) % 12]} ${(index % 28) + 1}, ${2025 + (index % 3)}`,
      end: index % 4 === 0 ? '2028' : '',
      lane: `l${(index % 10) + 1}`,
    })),
    {
      lanes: Array.from({ length: 10 }, (_, index) => `Team ${index + 1}`),
      eras: Array.from({ length: 10 }, (_, index) => [
        `Era ${index + 1}`,
        `${MONTHS[index]} 2025`,
        `${MONTHS[index]} 2027`,
      ]),
    },
  );

  test.each(
    LAYOUTS.flatMap((layout) => [
      [layout, WIDE],
      [layout, NARROW],
    ]),
  )('are all in %s at %ipx, and no titles overlap', (layout, width) => {
    const drawing = drawn(full, layout, { width });
    expect(new Set(idsOf(drawing)).size).toBe(300);
    expect(drawing.events).toHaveLength(300);
    expect(faultsOf(drawing, width)).toEqual([]);
  });

  test('draw in under a second', () => {
    const start = performance.now();
    for (const layout of LAYOUTS) drawn(full, layout);
    // Three drawings, so a second for each. It takes far less when nothing else runs.
    expect(performance.now() - start).toBeLessThan(3000);
  });
});

test('the words of the axis stay on the paper, and clear of "Today"', () => {
  const lines = (box) => [
    ...(box.lines ?? []),
    ...(box.kids ?? []).flatMap(lines),
  ];
  for (const last of [5, 12, 19, 26]) {
    const drawing = drawn(
      starts('March 2, 2027', `May ${last}, 2027`),
      'horizontal',
      {
        width: 1000,
      },
    );
    const all = boxesOf(drawing, { view: { from: 0, to: 1000 } });
    const words = drawing.ticks.map(({ long }) => long);
    const said = all
      .flatMap((box) => [box, ...(box.kids ?? [])])
      .filter(
        (box) =>
          box.x !== undefined && lines(box).some((one) => words.includes(one)),
      );
    expect(said.length).toBeGreaterThan(0);
    for (const { x } of said) expect(x + 11 * 6.5).toBeLessThanOrEqual(1000);
  }
});

// 77 days in 1,280 pixels, less 24 on both sides: 16 pixels for a day. January 1 is at
// 24, and today, March 14, is 72 days later at 1,176.
const WEEKS = ['January 1, 2027', 'March 18, 2027'];
const X = 'x'.repeat.bind('x');

describe('DESIGN: marks and bars, from left to right', () => {
  test.each(TO_SCALE)('are at their size and place in %s', (layout) => {
    const drawing = drawn(
      timelineOf([
        { start: WEEKS[0] },
        { start: 'January 11, 2027', end: 'January 15, 2027' },
        // The last day there is, so it can only be 12 pixels in a long time.
        { start: WEEKS[1] },
      ]),
      layout,
    );
    expect(drawing).toMatchObject({
      zoom: 16,
      least: 16,
      most: 40,
      width: WIDE,
    });
    const [first, bar, last] = drawing.events.map(({ mark }) => mark);
    // A circle of 12 in the middle of its day: 24 + 8 - 6.
    expect(first).toMatchObject({ x: 26, width: 12, height: 12 });
    // Ten days later, and five days long.
    expect(bar).toMatchObject({ x: 184, width: 80 });
    // It ends with its day, 24 pixels from the end: 1280 - 24 - 8 - 6.
    expect(last).toMatchObject({ x: 1242, width: 12 });
    // Two pixels in the middle of today: 24 + 72 x 16 + 8.
    expect(drawing.today).toEqual({ x: 1184, y: 0 });
  });

  test.each(TO_SCALE)('a bar is never too short to see in %s', (layout) => {
    const { events, zoom } = drawn(
      timelineOf([
        { start: '1', end: '2000' },
        { start: 'March 1, 1500', end: 'March 2, 1500' },
      ]),
      layout,
    );
    expect(zoom).toBeLessThan(0.01);
    expect(events[1].mark.width).toBe(12);
  });

  test.each(TO_SCALE)(
    'one day is in the middle of the paper in %s',
    (layout) => {
      const { events, zoom } = drawn(starts('March 14, 2027'), layout);
      expect(zoom).toBe(40);
      expect(events[0].mark.x + 6).toBe(WIDE / 2);
    },
  );

  test('today also shows on the first and on the last day', () => {
    for (const layout of LAYOUTS) {
      for (const width of [WIDE, NARROW]) {
        const at = (today) => drawn(starts(...WEEKS), layout, { width, today });
        // January 1 is 72 days before March 14, and March 18 is 4 days after it.
        expect(at(TODAY - 72).today).not.toBeNull();
        expect(at(TODAY + 4).today).not.toBeNull();
        expect(at(TODAY - 73).today).toBeNull();
        expect(at(TODAY + 5).today).toBeNull();
      }
    }
  });

  test('of a very wide drawing the marks on the axis are left for later', () => {
    // 200 days of 40 pixels are 8,000, and 600 are 24,000.
    const ticksOf = (last) =>
      drawn(starts(WEEKS[0], last), 'horizontal', { zoom: 40 }).ticks.length;
    expect(ticksOf('July 19, 2027')).toBeGreaterThan(0);
    expect(ticksOf('August 23, 2028')).toBe(0);
  });
});

describe('DESIGN: eras under the axis', () => {
  const erasOf = (eras, layout = 'horizontal') =>
    drawn(
      timelineOf(
        WEEKS.map((start) => ({ start })),
        { eras },
      ),
      layout,
    ).eras;

  test.each(TO_SCALE)(
    'are strips of 22 pixels in %s, under each other when they overlap',
    (layout) => {
      const eras = erasOf(
        [
          ['A', 'January 1, 2027', 'January 31, 2027'],
          // It overlaps the first, and the third follows the first.
          ['B', 'January 31, 2027', 'February 20, 2027'],
          ['C', 'February 1, 2027', 'March 18, 2027'],
        ],
        layout,
      );
      // 28 for the axis, and 4 between two strips.
      expect(eras.map(({ y, height }) => [y, height])).toEqual([
        [28, 22],
        [54, 22],
        [28, 22],
      ]);
      for (const { x, y, name } of eras) {
        expect(name.x).toBe(x + 8);
        expect(isInside(name, { x, y, width: 1000, height: 22 })).toBe(true);
      }
    },
  );

  test('a name longer than its strip counts as part of it', () => {
    const [a, b] = erasOf([
      [X(20), 'January 1, 2027', 'January 1, 2027'],
      ['B', 'January 2, 2027', 'March 2027'],
    ]);
    expect([a.y, b.y]).toEqual([28, 54]);
  });

  test('a long name at the end stays on the paper, with 8 pixels after it', () => {
    const [{ x, name }] = erasOf([[X(20), 'March 18, 2027', 'March 18, 2027']]);
    expect(x).toBe(1240);
    expect(name.x + name.width).toBe(WIDE - 8);
  });

  test('nothing else is as high on the paper', () => {
    const timeline = timelineOf(
      Array.from({ length: 30 }, () => ({ start: 'February 1, 2027' })),
      {
        eras: [
          ['A', '2027', '2027'],
          ['B', '2027', '2027'],
        ],
      },
    );
    for (const layout of TO_SCALE) {
      const { events } = drawn(timeline, layout);
      const tops = events.flatMap(({ mark, title }) =>
        title ? [mark.y, title.y] : [mark.y],
      );
      expect(Math.min(...tops)).toBeGreaterThan(76);
    }
  });
});

describe('DESIGN: horizontal', () => {
  const titleOf = (name, start = WEEKS[0], options = {}) => {
    const drawing = drawn(
      timelineOf([
        { name, start },
        ...WEEKS.map((one) => ({ start: one, name: 'x' })),
      ]),
      'horizontal',
      { today: 0, ...options },
    );
    return { drawing, ...eventOf(drawing, 'e1') };
  };

  test('three rows of marks: on the line, above it and under it', () => {
    const day = { start: 'February 1, 2027' };
    const { events, middle } = drawn(
      timelineOf([
        ...WEEKS.map((start) => ({ start })),
        { start: 'February 2027' },
        day,
        day,
        day,
      ]),
      'horizontal',
    );
    const rowOf = (id) => {
      const { mark } = events.find((one) => one.id === id);
      return mark.y + 6 - middle;
    };
    // The whole month goes last, and there is no fourth row.
    expect(['e1', 'e4', 'e5', 'e6', 'e3', 'e2'].map(rowOf)).toEqual([
      0, 0, -16, 16, 16, 0,
    ]);
  });

  test.each([
    // 8 pixels for a letter: 37 fit in 296, the widest a title can be.
    [37, 1],
    [38, 2],
    [74, 2],
    [75, 3],
    [111, 3],
  ])('a title of %i letters takes %i lines', (number, lines) => {
    const { title, drawing } = titleOf(X(number));
    expect(title.lines).toHaveLength(lines);
    expect(letters(title.lines)).toBe(X(number));
    expect(drawing.hidden).toBe(0);
  });

  test('a title that takes a fourth line is hidden', () => {
    const { title, stem, drawing } = titleOf(X(112));
    expect([title, stem, drawing.hidden]).toEqual([null, null, 1]);
  });

  test('a title starts 8 pixels right of the line to its event, or ends 8 left of it', () => {
    // January 1 is at 32, and March 18 at 1,248.
    const first = titleOf('Launch');
    expect(first.title.x).toBe(40);
    expect(first.stem.x + 1).toBe(32);
    const last = titleOf('Launch', WEEKS[1]);
    expect(last.title.x + last.title.width).toBe(1240);
    expect(last.stem.x + 1).toBe(1248);
  });

  test('a title that would cross today goes to the other side', () => {
    // March 8 is at 24 + 66 x 16 + 8 = 1,088. 160 to the right is over 1,184.
    const at = (today) => titleOf(X(20), 'March 8, 2027', { today }).title;
    expect(at(0).x).toBe(1096);
    const { x, width } = at(TODAY);
    expect(x + width).toBe(1080);
  });

  test.each([
    // At least 3 rows on each side, and at most 8, with a title on both sides of its
    // line.
    [100, 12],
    [2000, 32],
  ])('at %i pixels tall, %i of 40 titles on one day fit', (height, shown) => {
    const day = { name: 'x', start: 'March 14, 2027' };
    const drawing = drawn(timelineOf(Array(40).fill(day)), 'horizontal', {
      height,
      today: 0,
    });
    expect(titlesOf(drawing)).toHaveLength(shown);
    expect(drawing.height).toBeGreaterThanOrEqual(height);
    expect(faultsOf(drawing, WIDE)).toEqual([]);
    const above = titlesOf(drawing).filter(({ y }) => y < drawing.middle);
    expect(above).toHaveLength(shown / 2);
    // Each row is 24 pixels, and the two in it are 16 apart.
    const rows = [...new Set(above.map(({ y }) => y))].toSorted(
      (a, b) => a - b,
    );
    expect(rows).toEqual(rows.map((_, index) => rows[0] + index * 24));
    const [a, b] = above
      .filter(({ y }) => y === rows[0])
      .toSorted((one, two) => one.x - two.x);
    expect(b.x - a.x - a.width).toBe(16);
  });

  test('a title crosses no line of another one, and not the one of today', () => {
    fc.assert(
      fc.property(randomTimeline, boxes, ({ timeline }, { width, zoom }) => {
        const drawing = drawn(timeline, 'horizontal', {
          width: Math.max(700, width),
          zoom,
        });
        const shown = drawing.events.filter(({ title }) => title);
        for (const { title, stem, mark } of shown) {
          // From the title to the middle of the drawing.
          expect(isOver(title, { ...stem, x: stem.x + 0.5, width: 1 })).toBe(
            false,
          );
          expect(stem.x + 1).toBeCloseTo(mark.x + 6, 5);
          const ends = [stem.y, stem.y + stem.height];
          expect(ends.some((y) => Math.abs(y - drawing.middle) < NEAR)).toBe(
            true,
          );
          expect(stem.y < title.y + title.height && title.y < ends[1]).toBe(
            true,
          );
          for (const other of shown) {
            // Those of the same day share a line.
            if (Math.abs(other.stem.x - stem.x) < NEAR) continue;
            expect(isOver(title, other.stem)).toBe(false);
          }
          if (drawing.today) {
            const { x } = drawing.today;
            expect(title.x >= x || title.x + title.width <= x).toBe(true);
          }
        }
        // 16 pixels between two titles in a row.
        const wide = shown.map(({ title }) => ({
          ...title,
          x: title.x - 8,
          width: title.width + 16,
        }));
        expect(overlaps(wide)).toEqual([]);
      }),
      { numRuns: 40 },
    );
  });
});

describe('DESIGN: swimlane', () => {
  const lanes = ['IT', 'Office', 'Sales'];

  test('bars of 28 pixels, 4 between two rows and 8 above and under them', () => {
    const days = { start: 'January 11, 2027', end: 'January 15, 2027' };
    const drawing = drawn(
      timelineOf(
        [
          { start: WEEKS[0], lane: 'l3' },
          { ...days, lane: 'l1' },
          { ...days, lane: 'l1' },
          // With room after the first two, on the first row again.
          { start: 'March 1, 2027', lane: 'l1' },
          { start: WEEKS[1], lane: 'l3' },
        ],
        { lanes },
      ),
      'swimlane',
    );
    // 144 pixels for the names of the lanes, and 24 more.
    expect([drawing.left, drawing.start]).toEqual([144, 168]);
    expect(
      ['e2', 'e3', 'e4'].map((id) => {
        const { y, height } = eventOf(drawing, id).mark;
        return [y, height];
      }),
    ).toEqual([
      [36, 28],
      [68, 28],
      // A circle of 12 in the middle of 28.
      [44, 12],
    ]);
    // 8 + 28 + 4 + 28 + 8, and at least 44, also without events.
    expect(drawing.lanes.map(({ y, height }) => [y, height])).toEqual([
      [28, 76],
      [104, 44],
      [148, 44],
    ]);
    expect(drawing.height).toBe(192);
  });

  test('the name of a lane wraps in its column, and a tall name makes a tall lane', () => {
    const drawing = drawn(
      timelineOf([{ start: WEEKS[0], lane: 'l1' }], { lanes: [X(60)] }),
      'swimlane',
    );
    const [{ name, y, height }] = drawing.lanes;
    // 15 letters in 120 pixels, with 12 on each side.
    expect(name.lines).toHaveLength(4);
    expect([name.x, name.y]).toEqual([12, y + 12]);
    expect(height).toBe(80 + 24);
  });

  test('without a lane there is no column', () => {
    const drawing = drawn(starts(...WEEKS), 'swimlane');
    expect([drawing.left, drawing.start, drawing.lanes]).toEqual([0, 24, []]);
  });

  const titleOf = (name, start, end = '', options = {}) =>
    eventOf(
      drawn(
        timelineOf([
          { start: WEEKS[0] },
          { name, start, end },
          { start: WEEKS[1] },
        ]),
        'swimlane',
        options,
      ),
      'e2',
    );
  // Five days are 80 pixels, from 184 to 264.
  const BAR = ['January 11, 2027', 'January 15, 2027'];

  test('a title is in its bar when it fits with 8 pixels on both sides', () => {
    // 7 letters are 56, and 8 are 64.
    const inside = titleOf(X(7), ...BAR);
    expect(inside.title).toMatchObject({ x: 192, isInside: true });
    expect(isInside(inside.title, inside.mark)).toBe(true);
    const beside = titleOf(X(8), ...BAR);
    expect(beside.title.x).toBe(272);
    expect(beside.title.isInside).toBeFalsy();
    // On the line of its bar: the middle of both is the same.
    expect(beside.title.y + 10).toBe(beside.mark.y + 14);
  });

  test('and never in the circle of one day', () => {
    const { title, mark } = titleOf('x', 'February 1, 2027', '', { zoom: 40 });
    expect(title.x).toBe(mark.x + 12 + 8);
  });

  test('it is on the left when today would cross it, or when there is no room', () => {
    // March 8 is a circle from 1,082 to 1,094, and today is at 1,184.
    expect(titleOf(X(20), 'March 8, 2027', '', { today: 0 }).title.x).toBe(
      1102,
    );
    for (const [day, start, today] of [
      ['March 8, 2027', 1082, TODAY],
      ['March 18, 2027', 1242, 0],
    ]) {
      const { title } = titleOf(X(20), day, '', { today });
      expect(title.x + title.width).toBe(start - 8);
      expect(title.lines).toHaveLength(1);
    }
  });

  test.each([
    // 24 letters are 192 pixels, and 26 are 208. In 120 there is room for 15 on a
    // line, and in 176 for 22.
    [24, 1],
    [26, 2],
    [30, 2],
    [44, 2],
    // Three lines only at 296, with 37 on each.
    [75, 3],
  ])('beside a mark, %i letters take %i lines', (number, lines) => {
    const { title } = titleOf(X(number), 'February 1, 2027');
    expect(title.lines).toHaveLength(lines);
    expect(letters(title.lines)).toBe(X(number));
  });

  test('a title with more lines moves the next row down', () => {
    const day = { name: X(75), start: 'February 1, 2027' };
    const drawing = drawn(
      timelineOf([{ start: WEEKS[0] }, day, day, { start: WEEKS[1] }]),
      'swimlane',
    );
    const [a, b] = ['e2', 'e3'].map((id) => eventOf(drawing, id));
    expect(b.title.y).toBeGreaterThanOrEqual(a.title.y + a.title.height + 4);
    expect(drawing.height).toBeGreaterThanOrEqual(b.title.y + b.title.height);
  });

  test('no title or bar is over another one', () => {
    fc.assert(
      fc.property(randomTimeline, boxes, ({ timeline }, { width, zoom }) => {
        const drawing = drawn(timeline, 'swimlane', {
          width: Math.max(700, width),
          zoom,
        });
        const outside = drawing.events.filter(({ title }) => !title.isInside);
        expect(
          overlaps([
            ...drawing.events.map(({ mark }) => mark),
            ...outside.map(({ title }) => title),
          ]),
        ).toEqual([]);
        // Nor under the names of the lanes.
        for (const { title } of outside) {
          expect(title.x).toBeGreaterThanOrEqual(drawing.left);
        }
      }),
      { numRuns: 40 },
    );
  });
});

describe('DESIGN: vertical', () => {
  const textsOf = ({ texts }) => texts.map(({ lines }) => lines.join(' '));
  const bottomOf = ({ mark, title, texts }) =>
    Math.max(...[mark, title, ...texts].map(({ y, height }) => y + height));
  const topOf = ({ mark, title, texts }) =>
    Math.min(...[mark, title, ...texts].map(({ y }) => y));
  const FULL = timelineOf(
    [
      { start: 'March 1, 2027', lane: 'l2', detail: 'Ten years' },
      { start: 'March 5, 2027', end: 'April 2027', detail: X(300) },
      { start: 'May 2027' },
    ],
    { lanes: ['Office', 'IT'], today: 'no' },
  );

  test('the date is on the left, and the title, the lane and the detail on the right', () => {
    const [one, two, three] = drawn(FULL, 'vertical').events;
    expect(textsOf(one).toSorted()).toEqual([
      'IT',
      'March 1, 2027',
      'Ten years',
    ]);
    const lane = one.texts.find(({ lines }) => lines[0] === 'IT');
    const detail = one.texts.find(({ lines }) => lines[0] === 'Ten years');
    const date = one.texts.find(({ lines }) => lines[0] === 'March 1, 2027');
    expect(date.x + date.width).toBeLessThanOrEqual(one.mark.x);
    for (const { x } of [one.title, lane, detail]) {
      expect(x).toBeGreaterThanOrEqual(one.mark.x + 12);
    }
    expect(lane.y).toBeGreaterThanOrEqual(one.title.y + one.title.height);
    expect(detail.y).toBeGreaterThanOrEqual(lane.y + lane.height);
    // Two dates are under each other.
    const [from, to] = two.texts.filter(({ x }) => x === date.x);
    expect([from.lines, to.lines]).toEqual([
      ['March 5, 2027 to'],
      ['April 2027'],
    ]);
    expect(to.y).toBe(from.y + from.height);
    // At most 600 wide: 85 letters of 7 pixels, so four lines for 300.
    const long = two.texts.find(({ lines }) => letters(lines) === X(300));
    expect(long.lines).toHaveLength(4);
    // 16 pixels between two events.
    expect(topOf(two) - bottomOf(one)).toBe(16);
    // A circle for one day, and else a bar from 24 to 44 tall.
    expect([one, two, three].map(({ mark }) => mark.height)).toEqual([
      12, 44, 24,
    ]);
  });

  test('on a phone the date is above the title, and everything can be pressed', () => {
    const { events } = drawn(FULL, 'vertical', { width: NARROW });
    const [one] = events;
    const [date, ...others] = one.texts;
    expect([date, ...others].map(({ lines }) => lines[0])).toEqual([
      'March 1, 2027',
      'IT',
      'Ten years',
    ]);
    expect(one.title.y).toBeGreaterThanOrEqual(date.y + date.height);
    for (const { area, mark, title, texts } of events) {
      expect(area.height).toBeGreaterThanOrEqual(44);
      for (const part of [mark, title, ...texts]) {
        expect(isInside(part, area)).toBe(true);
      }
      expect(area.x + area.width).toBeLessThanOrEqual(NARROW - 12);
    }
    expect(overlaps(events.map(({ area }) => area))).toEqual([]);
  });

  test('horizontal on a phone leaves the lane and the detail for the box', () => {
    const { events } = drawn(FULL, 'horizontal', { width: NARROW });
    expect(events.map(textsOf)).toEqual([
      ['March 1, 2027'],
      ['March 5, 2027 to April 2027'],
      ['Some time in May 2027'],
    ]);
  });

  test('the line goes past every event', () => {
    for (const width of [WIDE, NARROW]) {
      const { lines, events } = drawn(FULL, 'vertical', { width });
      expect(lines).toHaveLength(1);
      const [{ x, y, height }] = lines;
      for (const { mark } of events) {
        expect(mark.x + 6).toBe(x);
        expect(mark.y).toBeGreaterThanOrEqual(y);
        expect(mark.y + mark.height).toBeLessThanOrEqual(y + height);
      }
    }
  });
});

describe('DESIGN: horizontal on a phone follows the time between two events', () => {
  // On the same day, 5 days later and 94 days after that.
  const timeline = timelineOf(
    ['March 1, 2027', 'March 1, 2027', 'March 6, 2027', 'June 8, 2027'].map(
      (start) => ({ start }),
    ),
    { today: 'no' },
  );
  const at = (zoom) => drawn(timeline, 'horizontal', { width: NARROW, zoom });
  const stepsOf = ({ events }) =>
    events.slice(1).map(({ mark }, index) => mark.y - events[index].mark.y);

  test('with up to 120 pixels more than they need, and then the line is dashed', () => {
    const drawing = at(null);
    const [least, some, most] = stepsOf(drawing);
    expect(some).toBeGreaterThan(least);
    expect(some).toBeLessThan(least + 120);
    expect(most).toBe(least + 120);
    expect(drawing.isShort).toBe(true);
    const dashed = drawing.lines.filter(({ isShort }) => isShort);
    expect(dashed).toHaveLength(1);
    // Between the last two.
    const [{ y, height }] = dashed;
    const [, , c, d] = drawing.events;
    expect(y).toBeGreaterThanOrEqual(c.title.y + c.title.height);
    expect(y + height).toBeLessThanOrEqual(d.mark.y);
  });

  test('zooming makes the distances larger, up to the same limit', () => {
    const [least, some] = stepsOf(at(null));
    const near = stepsOf(at(20));
    expect(near[0]).toBe(least);
    expect(near[1]).toBeGreaterThan(some);
    expect(stepsOf(at(40))).toEqual([least, least + 120, least + 120]);
    expect(at(400).zoom).toBe(40);
    expect(at(0.001).zoom).toBe(at(null).zoom);
    expect(at(null)).toMatchObject({ least: at(null).zoom, most: 40 });
  });

  test('without a long stretch nothing is dashed', () => {
    const drawing = drawn(
      starts('March 1, 2027', 'March 2, 2027'),
      'horizontal',
      { width: NARROW },
    );
    expect(drawing.lines).toHaveLength(1);
    expect(drawing.isShort).toBeFalsy();
  });

  test('the other layouts have no zoom', () => {
    for (const layout of ['vertical', 'swimlane']) {
      expect(drawn(timeline, layout, { width: NARROW }).most).toBeUndefined();
    }
    expect(drawn(timeline, 'vertical').most).toBeUndefined();
  });
});

describe('DESIGN: eras and today where time runs down', () => {
  const timeline = timelineOf(
    [
      { start: 'January 5, 2027' },
      { start: 'March 5, 2027' },
      { start: 'April 5, 2027' },
      { start: 'June 5, 2027' },
    ],
    {
      eras: [
        ['One', 'March 2027', 'April 2027'],
        ['Two', 'April 2027', 'April 2027'],
        ['Three', 'July 2027', 'August 2027'],
      ],
    },
  );

  test.each([WIDE, NARROW])(
    'an era has its name before its first event, and a line as far as it goes, at %ipx',
    (width) => {
      const { eras, events, height } = drawn(timeline, 'vertical', { width });
      const [a, b, c, d] = events.map(({ mark }) => mark.y);
      const [one, two, three] = eras;
      const endOf = (era) => era.y + era.height;
      expect(a).toBeLessThan(one.y);
      expect(one.name.y).toBeLessThan(b);
      expect(endOf(one)).toBeGreaterThan(c);
      expect(endOf(one)).toBeLessThan(d);
      // The second starts with the third event, and ends with the first era.
      expect(two.y).toBeGreaterThan(b);
      expect(two.name.y).toBeLessThan(c);
      expect(endOf(two)).toBe(endOf(one));
      // 8 pixels beside each other. The third can have the first place again.
      expect(two.x - one.x).toBe(8);
      expect(three.x).toBe(one.x);
      expect(three.y).toBeGreaterThan(d);
      expect(endOf(three)).toBeLessThanOrEqual(height);
      expect(three.height).toBeGreaterThanOrEqual(three.name.height);
      for (const { mark } of events) {
        expect(mark.x).toBeGreaterThanOrEqual(two.x + 4);
      }
    },
  );

  test.each([
    // January 1 is 72 days before March 14.
    ['January 20', TODAY - 53, 1],
    ['March 14', TODAY, 2],
    ['June 1', TODAY + 79, 3],
    ['June 5, after the event of that day', TODAY + 83, 4],
    ['June 20', TODAY + 98, 4],
  ])(
    'today, %s, is between the events before and after it',
    (_, today, place) => {
      for (const width of [WIDE, NARROW]) {
        const drawing = drawn(timeline, 'vertical', { width, today });
        const tops = drawing.events.map(({ area }) => area.y);
        expect(tops.filter((y) => y < drawing.today.y)).toHaveLength(place);
        expect(drawing.todays).toEqual([drawing.today]);
        // On a line of its own.
        const line = { ...drawing.today, width: 1000, height: 2 };
        const words = [
          ...drawing.events.flatMap(({ title, texts }) => [title, ...texts]),
          ...drawing.eras.map(({ name }) => name),
        ];
        expect(words.filter((one) => isOver(one, line))).toEqual([]);
        // Before each era that has yet to start, and after the others.
        expect(drawing.eras.map(({ y }) => y > drawing.today.y)).toEqual(
          drawing.eras.map(({ from }) => from > today),
        );
      }
    },
  );

  test('today in an era after the last event is under its name', () => {
    // July 15 is 123 days after March 14.
    const drawing = drawn(timeline, 'vertical', { today: TODAY + 123 });
    expect(drawing.today.y).toBeGreaterThan(drawing.eras[2].name.y);
    expect(drawing.today.y).toBeLessThan(drawing.height);
  });

  test('an era that follows another one has its line in the same place', () => {
    const [a, b] = drawn(
      timelineOf([{ start: 'May 2026' }], {
        eras: [
          ['One', '2027', '2027'],
          ['Two', '2028', '2028'],
        ],
      }),
      'vertical',
    ).eras;
    expect(b.x).toBe(a.x);
    expect(a.y + a.height).toBeLessThanOrEqual(b.y);
  });

  test('eras without any event have no line of events', () => {
    const only = timelineOf([], { eras: [['One', '2027', '2027']] });
    expect(drawn(only, 'vertical').lines).toEqual([]);
    expect(drawn(only, 'vertical').eras).toHaveLength(1);
  });

  test('without anything it is still the layout that was chosen', () => {
    const shapeOf = (layout, width = WIDE) => {
      const { isDown, isToScale, today } = drawn(timelineOf([]), layout, {
        width,
      });
      return [isDown, isToScale, today];
    };
    expect(shapeOf('horizontal')).toEqual([false, true, null]);
    expect(shapeOf('swimlane')).toEqual([false, true, null]);
    expect(shapeOf('vertical')).toEqual([true, false, null]);
    expect(shapeOf('horizontal', NARROW)).toEqual([true, false, null]);
  });
});

describe('DESIGN: a swimlane on a phone', () => {
  const timeline = timelineOf(
    [
      { start: 'March 1, 2027', lane: 'l1' },
      { start: 'March 20, 2027', lane: 'l1' },
      { start: 'March 5, 2027', end: 'March 6, 2027', lane: 'l2' },
      { start: 'March 25, 2027' },
    ],
    {
      lanes: ['Office', 'IT', 'Sales'],
      eras: [['One', 'March 2027', 'April 2027']],
    },
  );
  let drawing;
  beforeEach(() => {
    drawing = drawn(timeline, 'swimlane', { width: NARROW });
  });
  const event = (id) => eventOf(drawing, id);

  test('has the eras first, with their dates', () => {
    const [{ name, texts }] = drawing.eras;
    expect(name.lines).toEqual(['One']);
    expect(texts.map(({ lines }) => lines)).toEqual([
      ['March 2027 to April 2027'],
    ]);
    expect(texts[0].y).toBeGreaterThanOrEqual(name.y + name.height);
    expect(drawing.lanes[0].y).toBeGreaterThanOrEqual(
      texts[0].y + texts[0].height,
    );
  });

  test('has the date above the title, and its name above each lane', () => {
    const { texts, title } = event('e3');
    expect(texts.map(({ lines }) => lines[0])).toEqual([
      'March 5, 2027 to March 6, 2027',
    ]);
    expect(title.y).toBeGreaterThanOrEqual(texts[0].y + texts[0].height);
    for (const [id, lane] of [
      ['e1', 0],
      ['e3', 1],
      ['e4', 3],
    ]) {
      const { name } = drawing.lanes[lane];
      expect(event(id).area.y).toBeGreaterThanOrEqual(name.y + name.height);
    }
  });

  test('has today in each lane with events, at its place in time', () => {
    const [a, b, c, ...more] = drawing.todays.map(({ y }) => y);
    expect(more).toEqual([]);
    expect(a).toBeGreaterThan(event('e1').title.y);
    expect(a).toBeLessThan(event('e2').area.y);
    expect(b).toBeGreaterThan(event('e3').title.y);
    // In its own lane, and not in the next one.
    expect(b).toBeLessThan(drawing.lanes[2].y);
    expect(c).toBeLessThan(event('e4').area.y);
    expect(drawing.today).toEqual(drawing.todays[0]);
  });

  test('has 12 pixels between two events in a lane', () => {
    const [one, two] = drawn(
      timelineOf([{ start: '2026' }, { start: '2027' }], { today: 'no' }),
      'swimlane',
      { width: NARROW },
    ).events;
    expect(two.texts[0].y - one.title.y - one.title.height).toBe(12);
  });

  test('has a line beside the events of each lane that has them', () => {
    expect(drawing.lines).toHaveLength(3);
    const [{ x, y, height }] = drawing.lines;
    for (const id of ['e1', 'e2']) {
      const { mark } = event(id);
      expect(mark.x + 6).toBe(x);
      expect(mark.y).toBeGreaterThanOrEqual(y);
      expect(mark.y + mark.height).toBeLessThanOrEqual(y + height);
    }
    expect(y + height).toBeLessThanOrEqual(drawing.lanes[1].y);
  });

  test('has no names of lanes when there are none', () => {
    const one = drawn(starts('March 1, 2027'), 'swimlane', { width: NARROW });
    expect(one.lanes).toEqual([]);
  });
});

describe('AC-69, AC-71: the story layouts', () => {
  const words = ({ lines }) => lines.join(' ');
  const FULL = timelineOf(
    [
      { start: 'January 5, 2026', lane: 'l1', detail: 'Signed.' },
      { start: 'March 2026' },
      { start: 'June 1, 2026', end: 'June 9, 2026' },
      { start: 'December 1, 2026' },
      { start: 'May 1, 2027' },
    ],
    {
      lanes: ['Office'],
      eras: [
        ['Before', 'February 2026', 'December 2026'],
        ['Building', 'May 2026', 'July 2026'],
        ['Later', '2030', '2031'],
      ],
    },
  );

  test.each(STORIES)('%s has each event once, in order of time', (layout) => {
    for (const width of [WIDE, 700, 699, NARROW]) {
      const drawing = drawn(FULL, layout, { width });
      expect(idsOf(drawing)).toEqual(['e1', 'e2', 'e3', 'e4', 'e5']);
      const tops = drawing.events.map(({ mark }) => mark.y);
      expect(tops).toEqual(tops.toSorted((a, b) => a - b));
      expect(drawing).toMatchObject({ isDown: true, isToScale: false });
      expect(faultsOf(drawing, width)).toEqual([]);
    }
  });

  test('zigzag goes left and right in turns, with room between the marks', () => {
    const { events } = drawn(FULL, 'zigzag');
    const middle = WIDE / 2;
    expect(events.map(({ title }) => title.x < middle)).toEqual([
      true,
      false,
      true,
      false,
      true,
    ]);
    for (const { title, texts, mark } of events) {
      expect(mark.x + mark.width / 2).toBe(middle);
      const all = [title, ...texts];
      if (title.x > middle) expect(title.x).toBe(middle + 24);
      else {
        const right = Math.max(...all.map(({ x, width }) => x + width));
        expect(right).toBe(middle - 24);
      }
    }
    events.slice(1).forEach(({ mark }, index) => {
      const last = events[index].mark;
      expect(mark.y - last.y).toBeGreaterThanOrEqual(40);
      expect(mark.y).toBeGreaterThan(last.y + last.height);
    });
  });

  test('storyline has a chapter for each era, and again when it goes on', () => {
    const { eras, events } = drawn(FULL, 'storyline');
    expect(eras.map(({ name }) => words(name))).toEqual([
      'Before',
      'Building',
      'Before',
      'Later',
    ]);
    // Beside the first of its events. The first and the last event have no era.
    expect(eras[0].y).toBeLessThanOrEqual(events[1].mark.y);
    expect(eras[1].y).toBeLessThanOrEqual(events[2].mark.y);
    expect(eras[0].y).toBeGreaterThan(events[0].mark.y);
    const [{ texts }] = events;
    expect(texts.map(words)).toEqual(['January 5, 2026 · Office', 'Signed.']);
  });
  test('storyline without eras shows every event', () => {
    const drawing = drawn(starts('2025', '2026'), 'storyline');
    expect(idsOf(drawing)).toEqual(['e1', 'e2']);
    expect(drawing.eras).toEqual([]);
  });

  test('spine is one column in the middle with large titles', () => {
    const { events } = drawn(FULL, 'spine');
    for (const { title, mark } of events) {
      expect(title.kind).toBe('big');
      expect(title.x).toBe((WIDE - 560) / 2);
      expect(mark.x).toBe(title.x);
      expect(title.y).toBeGreaterThan(mark.y);
    }
  });

  test.each(STORIES)('no two boxes of %s have the same key', (layout) => {
    for (const width of [WIDE, NARROW]) {
      const boxes = boxesOf(drawn(FULL, layout, { width }), {});
      const keys = boxes.map(({ key }) => key);
      expect(new Set(keys).size).toBe(keys.length);
    }
  });
});

test('AC-27: a title is on the side of its own bar', () => {
  // All three start on the same day, one on the line, one above and one under it.
  const drawing = drawn(
    timelineOf(
      [
        { name: 'Build', start: 'March 1, 2027', end: 'May 30, 2027' },
        { name: 'Test', start: 'March 1, 2027', end: 'March 14, 2027' },
        { name: 'Training', start: 'March 2027' },
      ],
      { today: 'no' },
    ),
    'horizontal',
  );
  expect(drawing.hidden).toBe(0);
  for (const { mark, title } of drawing.events) {
    const isUp = mark.y + mark.height / 2 < drawing.middle;
    const isUnder = mark.y + mark.height / 2 > drawing.middle;
    if (isUp) expect(title.y).toBeLessThan(drawing.middle);
    if (isUnder) expect(title.y).toBeGreaterThan(drawing.middle);
  }
  expect(new Set(drawing.events.map(({ mark }) => mark.y)).size).toBe(3);
});
