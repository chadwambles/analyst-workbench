import { describe, expect, test } from 'vitest';
import { boxesOf, lineHeight } from './draw/paper.js';

const textAt = (kind, x, y, words) => ({
  kind,
  x,
  y,
  width: 60,
  height: 20,
  lines: [words],
});
const eventAt = (id, x, parts = {}) => ({
  id,
  name: 'Launch',
  when: 'March 14, 2027',
  color: 'red',
  isDay: true,
  isVague: false,
  x,
  width: 10,
  mark: { x: x - 1, y: 200, width: 12, height: 12 },
  title: textAt('title', x + 13, 150, 'Launch'),
  stem: null,
  texts: [],
  ...parts,
});
const ACROSS = {
  isDown: false,
  width: 2000,
  height: 400,
  left: 0,
  axis: 28,
  middle: 206,
  eras: [],
  lanes: [],
  ticks: [{ x: 24, words: 'Jan 2027', long: 'Jan 2027', isFirst: true }],
  today: null,
  events: [],
};
const DOWN = {
  isDown: true,
  width: 340,
  height: 900,
  lines: [],
  lanes: [],
  eras: [],
  todays: [],
  events: [],
};
const boxesIn = (drawing, options = {}) => boxesOf(drawing, options);
const allIn = (boxes) =>
  boxes.flatMap((box) => [box, ...allIn(box.kids ?? [])]);
const looks = (boxes, look) => allIn(boxes).filter((box) => box.look === look);
// The words on the axis, with the place of their mark.
const axisOf = (drawing) =>
  looks(boxesIn({ ...ACROSS, ...drawing }), 'axis')[0].kids.map(
    ({ kind, x, lines }) => [kind === 'now' ? x : x - 5, lines[0]],
  );
const tickAt = (x, words, long = `${words} 2027`) => ({
  x,
  words,
  long,
  isFirst: words === long,
});

describe('an event on the paper', () => {
  const only = (event, options) =>
    boxesIn({ ...ACROSS, events: [event] }, options).find(
      ({ look }) => look === 'event',
    );

  test('has a name for a screen reader, that says where a press goes', () => {
    const { event, color, key } = only(eventAt('e1', 100));
    expect({ event, color, key }).toEqual({
      event: { id: 'e1', label: 'Launch, March 14, 2027' },
      color: 'red',
      key: 'e1',
    });
    expect(
      only(eventAt('e1', 100, { name: '' }), { isGoing: true }).event.label,
    ).toBe('No title, March 14, 2027. Go to its row');
  });

  test.each([
    ['a day', {}, 'dot'],
    ['a start and an end', { isDay: false }, 'bar'],
    ['only a year or a month', { isDay: false, isVague: true }, 'vague'],
  ])('%s is a "%3$s"', (_, parts, look) => {
    const { kids } = only(eventAt('e1', 100, parts));
    expect(kids.filter(({ isMark }) => isMark)).toMatchObject([
      { look, x: 99, y: 200, width: 12, height: 12 },
    ]);
  });

  test('its title is beside the mark, or in its bar, where it stays in view', () => {
    const { kids } = only(eventAt('e1', 100));
    expect(kids[1]).toMatchObject({ kind: 'title', x: 113, isPale: false });
    const title = { ...textAt('title', 108, 4, 'Launch'), isInside: true };
    const bar = eventAt('e1', 100, { isDay: false, title });
    const inside = only(bar);
    expect(inside.kids).toHaveLength(1);
    const [words] = inside.kids[0].kids;
    expect(words).toMatchObject({ lines: ['Launch'], stick: { left: 8 } });
    expect(words.x).toBeUndefined();
    // Clear of the names of the lanes.
    const lanes = [
      { id: 'l1', y: 28, height: 44, name: textAt('title', 12, 40, 'IT') },
    ];
    const beside = boxesIn({ ...ACROSS, left: 144, lanes, events: [bar] }).find(
      ({ look }) => look === 'event',
    );
    expect(beside.kids[0].kids[0].stick).toEqual({ left: 152 });
  });

  test('"No title" is in the quiet color, but not on a bar', () => {
    const title = textAt('title', 113, 150, 'No title');
    const parts = { name: '', title };
    expect(only(eventAt('e1', 100, parts)).kids[1].isPale).toBe(true);
    const inside = { ...parts, title: { ...title, isInside: true } };
    expect(only(eventAt('e1', 100, inside)).kids[0].kids[0].isPale).toBe(false);
  });

  test('without room for its title it still has its mark', () => {
    const { kids } = only(eventAt('e1', 100, { title: null }));
    expect(kids.map(({ look }) => look)).toEqual(['dot']);
  });

  test('its other texts can be read, in the quiet color only without a title', () => {
    const texts = [
      textAt('quiet', 0, 170, 'IT'),
      textAt('text', 0, 190, 'Fun'),
    ];
    const { kids } = only(eventAt('e1', 100, { name: '', texts }));
    expect(kids.slice(2)).toMatchObject([
      { lines: ['IT'], isPale: false },
      { lines: ['Fun'], isPale: false },
    ]);
  });
});

test('R11: only what is in view is on the paper', () => {
  const drawing = {
    ...ACROSS,
    events: [
      eventAt('before', 490, { title: null }),
      eventAt('mark', 495, { title: null }),
      eventAt('title', 430),
      eventAt('stem', 480, {
        title: null,
        stem: { x: 500, y: 0, width: 2, height: 9 },
      }),
      eventAt('last', 599, { title: null }),
      eventAt('after', 600),
      eventAt('focus', 1500),
    ],
  };
  const idsIn = (options) =>
    looks(boxesIn(drawing, options), 'event').map(({ key }) => key);
  const view = { from: 500, to: 600 };
  expect(idsIn({ view })).toEqual(['mark', 'title', 'stem', 'last']);
  // The one with the focus is always there.
  expect(idsIn({ view, alwaysId: 'focus' })).toEqual([
    'mark',
    'title',
    'stem',
    'last',
    'focus',
  ]);
  expect(idsIn({})).toHaveLength(7);
  // Where time runs down there are no parts.
  const down = { ...DOWN, events: drawing.events };
  expect(looks(boxesIn(down, { view }), 'event')).toHaveLength(7);
});

describe('the axis', () => {
  test('has its words 5 pixels right of their mark, if they fit on the paper', () => {
    const ticks = [tickAt(24, 'Jan 2027', 'Jan 2027'), tickAt(900, 'Feb')];
    expect(axisOf({ ticks })).toEqual([
      [24, 'Jan 2027'],
      [900, 'Feb'],
    ]);
    expect(axisOf({ ticks: [...ticks, tickAt(1960, 'Mar')] })).toHaveLength(2);
  });

  test('one mark gets no words next to "Today", and the next one gets its year', () => {
    const ticks = [
      tickAt(100, 'Jan 2027', 'Jan 2027'),
      tickAt(200, 'Feb'),
      tickAt(300, 'Mar'),
    ];
    expect(axisOf({ ticks, today: { x: 110, y: 0 } })).toEqual([
      [200, 'Feb 2027'],
      [300, 'Mar'],
      [110, 'Today'],
    ]);
    // One without a year has nothing to pass on.
    expect(axisOf({ ticks, today: { x: 210, y: 0 } })).toEqual([
      [100, 'Jan 2027'],
      [300, 'Mar'],
      [210, 'Today'],
    ]);
  });

  test('a mark is a line down the whole drawing', () => {
    expect(looks(boxesIn({ ...ACROSS, middle: undefined }), 'rule')).toEqual([
      { key: 'tick 24', look: 'rule', x: 24, y: 28, width: 1, height: 372 },
    ]);
  });

  test('of a very wide drawing, only the marks in view are there', () => {
    // From January 1, 2027, at 10 pixels for a day: a mark for each month.
    const drawing = {
      ...ACROSS,
      width: 100_048,
      start: 24,
      zoom: 10,
      from: 739982,
      to: 749981,
      ticks: [],
    };
    const { x } = looks(
      boxesIn(drawing, { view: { from: 300, to: 700 } }),
      'rule',
    )[0];
    // February 1 is 31 days later.
    expect(x).toBe(334);
    expect(
      looks(boxesIn(drawing, { view: { from: 300, to: 700 } }), 'rule'),
    ).toHaveLength(2);
  });
});

describe('what lies behind the events', () => {
  const era = (id, x, y, name) => ({
    id,
    x,
    y,
    width: 200,
    height: 22,
    color: 'blue',
    name: textAt('small', x + 8, y + 2, name),
  });

  test('from back to front: eras, today, events, and the axis on top', () => {
    const boxes = boxesIn({
      ...ACROSS,
      eras: [era('r1', 100, 28, 'Before'), era('r2', 200, 54, 'After')],
      today: { x: 500, y: 0 },
      events: [
        eventAt('e1', 400, { stem: { x: 405, y: 170, width: 2, height: 36 } }),
      ],
    });
    expect(boxes.map(({ look }) => look)).toEqual([
      'band',
      'band',
      'rule',
      'strip',
      'strip',
      'line',
      'today',
      'stem',
      'event',
      'axis',
    ]);
    const [band] = boxes;
    // From its strip down to the end of the paper.
    expect(band).toMatchObject({ x: 100, y: 28, width: 200, height: 372 });
    const [strip] = looks(boxes, 'strip');
    expect(strip).toMatchObject({
      x: 100,
      y: 28,
      width: 200,
      height: 22,
      color: 'blue',
    });
    expect(strip.kids).toMatchObject([
      { lines: ['Before'], stick: { left: 8 }, shift: 0 },
    ]);
    expect(looks(boxes, 'line')[0]).toMatchObject({
      x: 0,
      y: 205,
      width: 2000,
      height: 2,
    });
    // Two pixels in the middle of its day, under the last strip, down to the end.
    const [today] = looks(boxes, 'today');
    expect(today).toMatchObject({ x: 499, width: 2 });
    expect(today.y).toBeGreaterThanOrEqual(76);
    expect(today.y + today.height).toBe(400);
    expect(looks(boxes, 'stem')[0]).toMatchObject({ x: 405.5, width: 1 });
  });

  test('a name that goes past the end of the paper starts before its strip', () => {
    const last = era('r1', 1950, 28, 'A long name');
    last.name.x = 1932;
    const [strip] = looks(boxesIn({ ...ACROSS, eras: [last] }), 'strip');
    // 1932 - 8 = 1924, and the strip is at 1950.
    expect(strip.kids[0].shift).toBe(-26);
  });

  test('only the bands in view are there', () => {
    const eras = [
      era('r1', 100, 28, 'A'),
      era('r2', 300, 28, 'B'),
      era('r3', 600, 28, 'C'),
    ];
    const boxes = boxesIn(
      { ...ACROSS, eras },
      { view: { from: 300, to: 600 } },
    );
    expect(looks(boxes, 'band').map(({ key }) => key)).toEqual(['band r2']);
  });
});

test('the names of the lanes are over the drawing, and stay in view', () => {
  const lane = (id, y, height, name) => ({
    id,
    y,
    height,
    name: textAt('title', 12, y + 12, name),
  });
  const boxes = boxesIn({
    ...ACROSS,
    left: 144,
    middle: undefined,
    ticks: [tickAt(200, 'Jan')],
    lanes: [lane('l1', 28, 44, 'IT'), lane('', 72, 108, 'No lane')],
  });
  // A line under each lane.
  expect(looks(boxes, 'rule').slice(1)).toMatchObject([
    { x: 0, y: 71, width: 2000, height: 1 },
    { x: 0, y: 179, width: 2000, height: 1 },
  ]);
  const front = boxes.slice(-3);
  expect(front.map(({ look }) => look)).toEqual(['lanes', 'axis', 'corner']);
  expect(front[0]).toMatchObject({ x: 0, width: 144, height: 400 });
  expect(front[2]).toMatchObject({ x: 0, width: 144, height: 28 });
  const names = looks(boxes, 'lane');
  expect(names).toMatchObject([
    { key: 'l1', y: 28, width: 144, height: 44 },
    { key: 'none', y: 72, width: 144, height: 108 },
  ]);
  // 12 pixels under the axis.
  expect(names.map(({ kids }) => kids[0])).toMatchObject([
    { lines: ['IT'], stick: { top: 40 } },
    { lines: ['No lane'], stick: { top: 40 } },
  ]);
  // Without lanes there is no column.
  const without = boxesIn(ACROSS);
  expect(['lanes', 'corner'].flatMap((look) => looks(without, look))).toEqual(
    [],
  );
});

describe('where time runs down', () => {
  test('the whole event can be pressed, and not only its mark', () => {
    const area = { x: 12, y: 40, width: 300, height: 60 };
    const events = [eventAt('e1', 20, { area })];
    expect(looks(boxesIn({ ...DOWN, events }), 'area')).toMatchObject([area]);
  });

  test('a stretch that is shortened has a dashed line', () => {
    const lines = [
      { x: 18, y: 16, height: 500 },
      { x: 18, y: 200, height: 128, isShort: true },
    ];
    expect(boxesIn({ ...DOWN, lines })).toMatchObject([
      { look: 'rule', x: 17, y: 16, width: 2, height: 500 },
      { look: 'dashed', x: 17, y: 200, width: 2, height: 128 },
    ]);
  });

  test('today is a line across, with its word in front', () => {
    const boxes = boxesIn({
      ...DOWN,
      todays: [
        { x: 40, y: 100 },
        { x: 40, y: 500 },
      ],
    });
    // Up to 12 pixels from the edge.
    expect(looks(boxes, 'today')).toMatchObject([
      { x: 40, y: 100, width: 288, height: 2 },
      { x: 40, y: 500, width: 288, height: 2 },
    ]);
    expect(looks(boxes, 'word').map(({ lines }) => lines)).toEqual([
      ['Today'],
      ['Today'],
    ]);
  });

  test('an era has its name on its color, and a line as far as it goes', () => {
    const era = {
      id: 'r1',
      x: 6,
      y: 50,
      width: 4,
      height: 200,
      color: 'blue',
      name: { ...textAt('small', 48, 53, 'Before'), height: 18 },
    };
    const boxes = boxesIn({ ...DOWN, eras: [era] });
    expect(looks(boxes, 'edge')).toMatchObject([
      { x: 6, y: 50, width: 2, height: 200, color: 'blue' },
    ]);
    // 3 pixels above and below the name.
    expect(looks(boxes, 'strip')).toMatchObject([
      { x: 40, y: 50, width: 76, height: 24, color: 'blue' },
    ]);
    expect(looks(boxes, 'text')).toMatchObject([
      { lines: ['Before'], x: 48, y: 53 },
    ]);
    // In a swimlane it has its dates in place of the line.
    const texts = [textAt('quiet', 48, 74, 'March 2027 to May 2027')];
    const other = boxesIn({ ...DOWN, eras: [{ ...era, height: 0, texts }] });
    expect(looks(other, 'edge')).toEqual([]);
    expect(looks(other, 'text').map(({ lines }) => lines[0])).toEqual([
      'Before',
      'March 2027 to May 2027',
    ]);
  });

  test('there is a line between two lanes, and none above the first', () => {
    const lanes = [
      { id: 'l1', y: 12, name: textAt('title', 12, 20, 'IT') },
      { id: '', y: 300, name: textAt('title', 12, 308, 'No lane') },
    ];
    const boxes = boxesIn({ ...DOWN, lanes });
    expect(looks(boxes, 'rule')).toMatchObject([
      { x: 0, y: 300, width: 340, height: 1 },
    ]);
    expect(looks(boxes, 'text').map(({ lines }) => lines[0])).toEqual([
      'IT',
      'No lane',
    ]);
  });
});

test('no two boxes next to each other have the same key', () => {
  const era = (id, y) => ({
    id,
    x: 6,
    y,
    width: 4,
    height: 9,
    name: textAt('small', 48, y, id),
    texts: [textAt('quiet', 48, y + 20, 'a'), textAt('quiet', 48, y + 40, 'b')],
  });
  const lane = (id, y) => ({
    id,
    y,
    height: 44,
    name: textAt('title', 12, y, id),
  });
  const parts = {
    eras: [era('r1', 28), era('r2', 154)],
    lanes: [lane('l1', 28), lane('l2', 200)],
    lines: [
      { x: 1, y: 1, height: 9 },
      { x: 1, y: 90, height: 9 },
    ],
    todays: [
      { x: 40, y: 100 },
      { x: 40, y: 500 },
    ],
    ticks: [tickAt(200, 'Jan'), tickAt(400, 'Feb')],
    today: { x: 900, y: 0 },
    left: 144,
    events: [
      eventAt('e1', 500, {
        texts: [textAt('quiet', 0, 1, 'a'), textAt('quiet', 0, 2, 'b')],
      }),
      eventAt('e2', 700, { stem: { x: 1, y: 1, width: 2, height: 2 } }),
    ],
  };
  const check = (boxes) => {
    const keys = boxes.map(({ key }) => key);
    expect(keys.every(Boolean)).toBe(true);
    expect(new Set(keys).size).toBe(keys.length);
    for (const { kids } of boxes) if (kids) check(kids);
  };
  check(boxesIn({ ...ACROSS, ...parts }));
  check(boxesIn({ ...DOWN, ...parts }));
});

test('the height of a line of each kind of text', () => {
  expect(lineHeight('now', false)).toBe(20);
  expect(lineHeight('title', false)).toBe(20);
  expect(lineHeight('quiet', false)).toBe(18);
  // On a phone the text is larger.
  expect(lineHeight('title', true)).toBe(22);
});

test('what the button of an event says is not read out again', () => {
  const texts = [
    { kind: 'quiet', isWhen: true, x: 0, y: 0, lines: ['2027'] },
    { kind: 'title', x: 0, y: 20, lines: ['Paint'] },
    { kind: 'quiet', x: 0, y: 40, lines: ['Office'] },
    { kind: 'text', x: 0, y: 60, lines: ['Two coats'] },
  ];
  const event = {
    ...{ id: 'a', name: 'Paint', when: '2027', texts, color: '' },
    ...{ y: 0, height: 80, mark: { x: 0, y: 0, width: 12, height: 12 } },
  };
  const all = (box) => [box, ...(box.kids ?? []).flatMap(all)];
  const hidden = boxesOf(
    { ...DOWN, events: [event] },
    { view: { from: 0, to: 1000 }, isNarrow: false },
  )
    .flatMap(all)
    .filter(({ isHidden }) => isHidden)
    .map(({ lines }) => lines[0]);
  expect(hidden).toEqual(['2027', 'Paint']);
});
