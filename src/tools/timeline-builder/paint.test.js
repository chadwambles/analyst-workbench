// What is drawn on a slide and on a picture, stroke by stroke. The browser tests open
// the real files.
import { describe, expect, test } from 'vitest';
import { sceneOf } from './draw/scene.js';
import { DOWNLOADS } from './exportPages.js';
import { drawPicture, pictureOf } from './picture.js';
import { rememberView, viewOf } from './shown.js';
import { drawSlide, slidesOf } from './slides.js';
import { recorder } from './testCanvas.js';
// Read by hand, stroke for stroke.
import strokes from './testStrokes.json';

const measure = (text, isBold) => text.length * (isBold ? 8 : 7);
const event = (id, name, start, end, more) => ({
  ...{ id, name, start, end, lane: '', detail: '', color: '', why: '' },
  ...more,
});
const timeline = {
  ...{ title: 'Office move', theme: 'sage', today: 'no' },
  lanes: [{ id: 'a', name: 'IT', color: 'blue' }],
  eras: [{ id: 'x', name: 'Ready', start: '2026', end: '2027', color: '' }],
  events: [
    event('id-0', 'Sign', 'March 14, 2027', '', {
      ...{ lane: 'a', detail: 'Ten years, with a way out after five.' },
    }),
    event('id-1', 'Build', 'April 2027', 'August 6, 2027', { color: 'red' }),
    event('id-2', '', 'May 2027', ''),
  ],
};
const look = {
  theme: 'sage',
  token: (name) => name,
  fontOf: (size, isBold) => `${size}${isBold ? ' bold' : ''}`,
};
const was = {
  ...{ width: 600, height: 200, isNarrow: false },
  ...{ left: 0, top: 0, zoom: null },
};
const planOf = (kind, more) =>
  pictureOf({
    ...{ scene: sceneOf(timeline), layout: 'horizontal', kind },
    ...{ today: 0, measure, was: { ...was, ...more } },
  });
const drawn = (draw, ...args) => {
  const canvas = recorder();
  draw(canvas, ...args, look);
  return { size: [canvas.width, canvas.height], calls: canvas.calls };
};

describe('AC-80: slides', () => {
  const slides = slidesOf(sceneOf(timeline), {
    ...{ measure, numberOf: (id) => (id === 'id-2' ? 3 : 0) },
  });

  test('the title of each, and whether it has a detail', () => {
    expect(
      slides.map(({ id, title, hasDetail }) => [id, title, hasDetail]),
    ).toEqual([
      [null, 'Office move', undefined],
      ['id-0', 'Sign', true],
      ['id-1', 'Build', false],
      ['id-2', 'Event 3', false],
    ]);
  });

  test.each(slides.map((slide) => [slide.file, slide]))(
    '%s is drawn like this',
    (file, slide) => {
      const { size, calls } = drawn(drawSlide, slide);
      expect(size).toEqual([1080, 1350]);
      expect(calls).toEqual(strokes[file]);
    },
  );

  const partsOf = (texts, more) => {
    const scene = sceneOf({
      ...timeline,
      events: [event('a', 'A', '2027', '', texts)],
      ...more,
    });
    return slidesOf(scene, { measure }).map(
      ({ blocks }) =>
        blocks &&
        Object.fromEntries(
          Object.entries(blocks).map(
            ([name, { lines, size, line, height }]) => [
              name,
              [lines.length, size, line, height],
            ],
          ),
        ),
    );
  };

  test('AC-81: how many lines each part gets, how large and how high', () => {
    for (const [words, detail] of strokes.sizes) {
      expect([
        words,
        partsOf({ detail: 'word '.repeat(words).trim() })[1],
      ]).toEqual([words, detail]);
    }
  });

  test('AC-81: a title of 120 letters fits, on the cover and on its slide', () => {
    const long = 'Moving every team to the other side of town '
      .repeat(3)
      .trim();
    const [cover, slide] = partsOf({ name: long }, { title: long });
    // At 96 its nine lines leave no room for the date and the count.
    expect(cover.title[1]).toBe(90);
    expect(slide.title[1]).toBe(72);
    expect(cover.title[0]).toBeGreaterThan(3);
  });
});

describe('AC-72: a picture', () => {
  test.each(['view', 'whole'])('of the %s is drawn like this', (kind) => {
    const { size, calls } = drawn(drawPicture, planOf(kind));
    expect(size).toEqual(kind === 'view' ? [1920, 952] : [1920, 1147]);
    expect(calls).toEqual(strokes[kind]);
  });

  test('of what is on screen starts where the screen does', () => {
    expect(planOf('view', { left: 30, top: 40 }).view).toEqual({
      ...{ left: 30, top: 40, width: 600, height: 200 },
    });
    // The drawing is 266 high here, so 66 is as far as it goes.
    expect(planOf('view', { top: 500 }).view.top).toBe(66);
    expect(planOf('view', { height: 900, top: 20 }).view).toMatchObject({
      ...{ top: 0, height: planOf('view', { height: 900 }).drawing.height },
    });
    expect(planOf('whole', { left: 30, top: 40 }).view).toMatchObject({
      ...{ left: 0, top: 0 },
    });
  });

  test('is twice as sharp as the page, unless that is less than 1920 wide', () => {
    expect(planOf('whole', { width: 1200 }).scale).toBe(2);
    expect(planOf('whole', { width: 1200 }).size[0]).toBe(2 * 1248);
    expect(planOf('whole').scale).toBeCloseTo(1920 / 648, 9);
  });

  test('of a phone is only drawn as on a computer when it is the whole', () => {
    const phone = { width: 350, isNarrow: true };
    expect(planOf('view', phone)).toMatchObject({
      ...{ isOther: false, isNarrow: true },
    });
    expect(planOf('whole', phone)).toMatchObject({
      ...{ isOther: true, isNarrow: false, view: { width: 952 } },
    });
    expect(planOf('whole', { width: 0 }).isOther).toBe(true);
    expect(planOf('whole').isOther).toBe(false);
  });
});

test('what is on screen is only known while it is there', () => {
  const view = { left: 0, top: 0, width: 600, height: 200 };
  expect(viewOf('a')).toBe(null);
  const forget = rememberView('a', () => view);
  expect(viewOf('a')).toBe(view);
  expect(viewOf('b')).toBe(null);
  // Another one took its place before this one went away.
  const forgetOther = rememberView('b', () => ({ ...view, width: 0 }));
  forget();
  expect(viewOf('a')).toBe(null);
  expect(viewOf('b')).toBe(null);
  const forgetLast = rememberView('b', () => view);
  forgetOther();
  expect(viewOf('b')).toBe(view);
  forgetLast();
  expect(viewOf('b')).toBe(null);
});

test('a timeline without an event on it has nothing to download', () => {
  expect(DOWNLOADS.map(({ words }) => words)).toEqual([
    'Download picture',
    'Download web page',
    'Download slides',
  ]);
  const undated = { ...timeline, events: [event('a', 'Some day', '', '')] };
  for (const { isShown } of DOWNLOADS) {
    expect(isShown(timeline)).toBe(true);
    expect(isShown(undated)).toBe(false);
  }
  const forget = rememberView('t', () => ({ width: 5 }));
  expect(DOWNLOADS[0].before({ id: 't' })).toEqual({ width: 5 });
  forget();
});
