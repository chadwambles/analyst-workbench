// The picture, the web page and the slides. The browser tests open the real files.
import { expect, test } from 'vitest';
import { lay } from './draw/lay.js';
import { sceneOf } from './draw/scene.js';
import { sheet } from './logic.js';
import { asData, asPart, contentsOf, script } from './page/bundle.js';
import { pictureOf } from './picture.js';
import { slidesOf } from './slides.js';

const measure = (text, isBold) => text.length * (isBold ? 8 : 7);
const timelineOf = (events, more = {}) => ({
  ...{ title: 'Office move', theme: 'sage', today: 'no' },
  ...{ lanes: [], eras: [] },
  events: events.map(([name, start, end = '', extra = {}], index) => ({
    ...{ id: `id-${index}`, name, start, end },
    ...{ lane: '', detail: '', color: '', why: '', ...extra },
  })),
  ...more,
});
const sceneFor = (...args) => sceneOf(timelineOf(...args));
const was = {
  ...{ width: 952, height: 400, isNarrow: false },
  ...{ left: 0, top: 0, zoom: null },
};
const LAYOUTS = Object.keys(sheet.fields.layout.choices);

test.each(LAYOUTS)(
  'AC-72: a picture of %s is wide and sharp enough',
  (layout) => {
    const scene = sceneFor([
      ['Sign', 'March 14, 2027'],
      ['Build', 'April 2027', 'August 2027'],
    ]);
    for (const kind of ['view', 'whole']) {
      const plan = pictureOf({ scene, layout, kind, was, today: 0, measure });
      expect(plan.isTooLong).toBe(false);
      expect(plan.size[0]).toBeGreaterThanOrEqual(1920);
      expect(plan.size[0] * plan.size[1]).toBeLessThanOrEqual(16_000_000);
      expect(plan.scale * 13).toBeGreaterThanOrEqual(20);
    }
  },
);

test('AC-73: a picture that would get small text is too long', () => {
  const events = Array.from({ length: 300 }, (_, index) => [
    ...[`Event ${index}`, String(1000 + index), ''],
    { detail: 'word '.repeat(150) },
  ]);
  const plan = pictureOf({
    ...{ scene: sceneFor(events), layout: 'vertical', kind: 'whole' },
    ...{ was, today: 0, measure },
  });
  expect(plan.isTooLong).toBe(true);
});

test('the whole timeline on a phone is drawn as on a computer', () => {
  const scene = sceneFor([['Sign', '2027']]);
  const plan = pictureOf({
    ...{ scene, layout: 'swimlane', kind: 'whole', today: 0, measure },
    was: { ...was, width: 350, isNarrow: true },
  });
  expect(plan.isNarrow).toBe(false);
  expect(plan.drawing.isDown).toBeFalsy();
});

test('AC-78: the web page gets only what is on the timeline', () => {
  const contents = contentsOf(
    sceneFor(
      [
        ['Sign', '2027', '', { lane: 'secret-lane', why: 'Secret' }],
        ['Secret', ''],
      ],
      { lanes: [{ id: 'secret-lane', name: 'IT', one: 'yes', color: '' }] },
    ),
  );
  expect(JSON.stringify(contents)).not.toMatch(/secret|why/i);
  expect(contents.events).toHaveLength(1);
  expect(contents.events[0]).toMatchObject({ id: 'e1', lane: 'l1' });
  // It draws the same.
  const drawing = lay(contents, {
    layout: 'swimlane',
    today: 0,
    measure,
    ...was,
  });
  expect(drawing.events).toHaveLength(1);
});

test('AC-76: data can never end its part of the page', () => {
  const typed = `</script><!--<script>'"&\u2028\u2029`;
  const data = asData({ typed });
  expect(data).not.toMatch(/[<>&'\u2028\u2029]/);
  expect(JSON.parse(data)).toEqual({ typed });
});

test('the script is whole: nothing is imported, and it can be read', () => {
  const code = script();
  expect(code).not.toMatch(/^\s*(import|export) /m);
  // A sign that would end the script in the page.
  expect(code).not.toMatch(/<\/script|<!--/i);

  expect(() => new Function(code)).not.toThrow();
});
test('a part gives what its file exports, and gets what it imports', () => {
  const code = [
    asPart(
      'one',
      'export const a = 1;\nexport function b() {\n  return a;\n}\n',
    ),
    asPart(
      'two',
      "import { a as c, b } from './one.js';\nconst d = c + b();\nexport { d };\n",
    ),
  ].join('');

  expect(new Function(`const parts = {};${code}return parts.two.d;`)()).toBe(2);
});

test('AC-80: the slides are in order of time, with names that sort', () => {
  const slides = slidesOf(
    sceneFor([
      ['Move in!', '2028'],
      ['Été / plan', 'March 2027'],
      ['', '2029'],
      ['Some day', ''],
    ]),
    { measure },
  );
  expect(slides.map(({ file }) => file)).toEqual([
    '01-cover.png',
    '02-été-plan.png',
    '03-move-in.png',
    '04-event.png',
  ]);
  expect(slides[0].blocks.when.lines).toEqual(['March 2027 to 2029']);
  expect(slides[0].blocks.count.lines).toEqual(['3 events']);
});
test('AC-80: 100 slides or more have numbers of three digits', () => {
  const events = Array.from({ length: 99 }, (_, index) => [
    'A',
    String(1900 + index),
  ]);
  expect(slidesOf(sceneFor(events), { measure })[1].file).toBe('002-a.png');
});
test('AC-80: one event has one date on the cover', () => {
  const [{ blocks }] = slidesOf(sceneFor([['A', '2027']]), { measure });
  expect(blocks.when.lines).toEqual(['2027']);
  expect(blocks.count.lines).toEqual(['1 event']);
});

test('AC-81: the detail gets smaller first, and the title only after it', () => {
  const sizes = (words) => {
    const detail = 'word '.repeat(words).trim();
    const [, { blocks }] = slidesOf(
      sceneFor([['Launch', '2027', '', { detail }]]),
      {
        measure,
      },
    );
    return blocks && [blocks.title.size, blocks.detail.size];
  };
  expect(sizes(5)).toEqual([72, 40]);
  const [title, detail] = sizes(190);
  expect(title).toBe(72);
  expect(detail).toBeLessThan(40);
  expect(detail).toBeGreaterThanOrEqual(28);
  expect(sizes(2000)).toBe(null);
});
test('AC-81: every word of a detail is on its slide', () => {
  const detail = `${'word '.repeat(60)}${'x'.repeat(300)}`;
  const scene = sceneFor([['Launch', '2027', '', { detail }]]);
  const [, { blocks }] = slidesOf(scene, { measure });
  expect(blocks.detail.lines.join('').replaceAll(' ', '')).toBe(
    detail.replaceAll(' ', ''),
  );
  const off = slidesOf(scene, { measure, without: new Set(['id-0']) });
  expect(off[1].blocks.detail.lines).toEqual([]);
});
