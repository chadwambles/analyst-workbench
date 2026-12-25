import { expect, test } from 'vitest';
import { layOut, toShapes } from './diagram.js';
import { nextStep } from './logic.js';
import { refusals } from './moves.js';
import { mapOf } from './testMap.js';

// Two whole diagrams, down to the pixel. They were looked at on the screen first.
// When the look changes on purpose, look again and write down the new numbers.

const measure = (text) => text.length * 7;
const inWords = ({ type, shapes, data, ...rest }) => [
  [
    type,
    ...Object.entries({ ...rest, ...data }).map(
      ([name, value]) => `${name}=${JSON.stringify(value)}`,
    ),
  ].join(' '),
  ...(shapes ?? []).flatMap(inWords).map((line) => `  ${line}`),
];
const drawn = (map) => {
  const { width, height, ...rest } = layOut(map, measure);
  return [`${width} x ${height}`, ...toShapes(rest).flatMap(inWords)];
};

test('a map with arrows down, further down and up', () => {
  const map = mapOf(
    [
      [' New ', 'start'],
      ['Waiting for the customer to answer', 'middle'],
      ['Open again', 'start'],
      ['', 'middle'],
      ['Closed', 'end'],
    ],
    [
      [1, 2],
      [1, 3],
      [1, 4],
      [1, 5],
      [2, 5],
      [3, 1],
      [3, 5],
      [4, 1],
      [4, 2],
      [4, 3],
      [3, 2],
    ],
  );
  expect(drawn(map)).toMatchInlineSnapshot(`
    [
      "320 x 451",
      "line points=[[92,21],[92,35]]",
      "shape points=[[92,42],[87.1,32.9],[96.9,32.9]] fill="ink"",
      "dot x=92 y=21 radius=5 fill="ink" start=""",
      "line points=[[92,203],[92,217]]",
      "shape points=[[92,224],[87.1,214.9],[96.9,214.9]] fill="ink"",
      "dot x=92 y=203 radius=5 fill="ink" start=""",
      "line points=[[160,90],[160,119]] move="s1 s2"",
      "shape points=[[160,126],[155.1,116.9],[164.9,116.9]] fill="ink"",
      "line points=[[256,78],[280,78],[280,240],[263,240]] move="s1 s3"",
      "shape points=[[256,240],[265.1,244.9],[265.1,235.1]] fill="ink"",
      "line points=[[256,66],[292,66],[292,332],[263,332]] move="s1 s4"",
      "shape points=[[256,332],[265.1,336.9],[265.1,327.1]] fill="ink"",
      "line points=[[256,54],[304,54],[304,413.5],[263,413.5]] move="s1 s5"",
      "shape points=[[256,413.5],[265.1,418.4],[265.1,408.6]] fill="ink"",
      "line points=[[256,157],[304,157],[304,413.5],[263,413.5]] move="s2 s5"",
      "shape points=[[256,413.5],[265.1,418.4],[265.1,408.6]] fill="ink"",
      "line points=[[64,248],[16,248],[16,66],[57,66]] move="s3 s1"",
      "shape points=[[64,66],[54.9,61.1],[54.9,70.9]] fill="ink"",
      "line points=[[256,256],[304,256],[304,413.5],[263,413.5]] move="s3 s5"",
      "shape points=[[256,413.5],[265.1,418.4],[265.1,408.6]] fill="ink"",
      "line points=[[64,344],[16,344],[16,66],[57,66]] move="s4 s1"",
      "shape points=[[64,66],[54.9,61.1],[54.9,70.9]] fill="ink"",
      "line points=[[64,332],[28,332],[28,157],[57,157]] move="s4 s2"",
      "shape points=[[64,157],[54.9,152.1],[54.9,161.9]] fill="ink"",
      "line points=[[64,320],[40,320],[40,260],[57,260]] move="s4 s3"",
      "shape points=[[64,260],[54.9,255.1],[54.9,264.9]] fill="ink"",
      "line points=[[64,236],[28,236],[28,157],[57,157]] move="s3 s2"",
      "shape points=[[64,157],[54.9,152.1],[54.9,161.9]] fill="ink"",
      "group status="s1"",
      "  box x=64 y=42 width=192 height=48 radius=8 fill="panel" line="ink"",
      "  text text="New" x=160 y=70.5 isBold=false align="middle"",
      "group status="s2"",
      "  box x=64 y=126 width=192 height=62 radius=8 fill="panel" line="ink"",
      "  text text="Waiting for the customer" x=160 y=152 isBold=false align="middle"",
      "  text text="to answer" x=160 y=171 isBold=false align="middle"",
      "group status="s3"",
      "  box x=64 y=224 width=192 height=48 radius=8 fill="panel" line="ink"",
      "  text text="Open again" x=160 y=252.5 isBold=false align="middle"",
      "group status="s4"",
      "  box x=64 y=308 width=192 height=48 radius=8 fill="panel" line="ink"",
      "  text text="Status 4" x=160 y=336.5 isBold=false align="middle"",
      "group status="s5"",
      "  box x=64 y=392 width=192 height=43 radius=8 fill="panel" line="ink"",
      "  box x=67 y=395 width=186 height=37 radius=5 fill="panel" line="ink"",
      "  text text="Closed" x=160 y=418 isBold=false align="middle"",
    ]
  `);
});

test('a map with nothing beside the boxes', () => {
  expect(drawn(mapOf([['Draft'], ['Sent', 'end']], [[1, 2]])))
    .toMatchInlineSnapshot(`
    [
      "224 x 154",
      "line points=[[112,59],[112,88]] move="s1 s2"",
      "shape points=[[112,95],[107.1,85.9],[116.9,85.9]] fill="ink"",
      "group status="s1"",
      "  box x=16 y=16 width=192 height=43 radius=8 fill="panel" line="ink"",
      "  text text="Draft" x=112 y=42 isBold=false align="middle"",
      "group status="s2"",
      "  box x=16 y=95 width=192 height=43 radius=8 fill="panel" line="ink"",
      "  box x=19 y=98 width=186 height=37 radius=5 fill="panel" line="ink"",
      "  text text="Sent" x=112 y=121 isBold=false align="middle"",
    ]
  `);
});

test('names are shown without the spaces around them', () => {
  const map = mapOf(
    [
      [' New ', 'start'],
      [' Done ', 'end'],
    ],
    [
      [1, 2],
      [2, 1],
    ],
  );
  expect(nextStep(map)).toMatchObject({
    message: '"Done" is an end, but move 2 leaves it. Is it really the end?',
    goTo: { row: 'm2', part: 'from' },
  });
  expect(refusals(map)[1]).toEqual({
    from: 'Done',
    may: ['New'],
    refuse: [],
    isEnd: true,
  });
});

test('a move that is there twice is opened at its first cell', () => {
  const map = mapOf(
    [
      ['New', 'start'],
      ['Done', 'end'],
    ],
    [
      [1, 2],
      [1, 2],
    ],
  );
  expect(nextStep(map).goTo).toEqual({ row: 'm2', part: 'from' });
});

test('a name that is there twice is said without spaces around it', () => {
  const map = mapOf([['New', 'start'], [' new '], ['Done', 'end']]);
  expect(nextStep(map).message).toBe(
    'Statuses 1 and 2 are both called "new". What is the difference?',
  );
});
