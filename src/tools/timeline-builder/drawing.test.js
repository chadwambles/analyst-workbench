import * as fc from 'fast-check';
import { describe, expect, test } from 'vitest';
import { boxesOf } from './draw/paper.js';
import { draw, hiddenWords } from './drawing.js';

const LAYOUTS = ['horizontal', 'vertical', 'swimlane'];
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
            expect(drawing.isDown).toBe(layout === 'vertical' || width < 700);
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
      layout === 'vertical',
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
