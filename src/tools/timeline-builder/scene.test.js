import { describe, expect, test } from 'vitest';
import { sceneOf } from './draw/scene.js';

const eventAt = (start, end = '', parts = {}) => ({
  id: 'e1',
  name: 'Launch',
  start,
  end,
  lane: '',
  detail: '',
  color: '',
  why: '',
  ...parts,
});
const sceneWith = (events, { lanes = [], eras = [] } = {}) =>
  sceneOf({ title: 'Office move', today: 'yes', events, lanes, eras });
const eventIn = (event, parts) => sceneWith([event], parts).events[0];
const eraAt = (id, start, end) => ({ id, name: id, color: '', start, end });

describe('R7, R12: the dates of an event, and how long it took', () => {
  test.each([
    ['3/14/2027', '', 'March 14, 2027', ''],
    ['March 2027', '', 'Some time in March 2027', ''],
    ['2027', '', 'Some time in 2027', ''],
    [
      '3/14/2027',
      '3/16/2027',
      'March 14, 2027 to March 16, 2027',
      'Took 3 days',
    ],
    [
      '3/14/2027',
      '3/14/2027',
      'March 14, 2027 to March 14, 2027',
      'Took 1 day',
    ],
    // 7 x 365, with leap days in 2020 and 2024, and the first day itself.
    [
      '1/1/2020',
      '1/1/2027',
      'January 1, 2020 to January 1, 2027',
      'Took 2,558 days',
    ],
    // The same month or year twice is all of it.
    ['February 2027', '2/2027', 'All of February 2027', ''],
    ['2027', '2027', 'All of 2027', ''],
    // Nobody knows how many days.
    ['3/14/2027', 'April 2027', 'March 14, 2027 to April 2027', ''],
    ['March 2027', 'April 1, 2027', 'March 2027 to April 1, 2027', ''],
    // This end can't be right, so it isn't said.
    ['3/14/2027', '3/13/2027', 'March 14, 2027', ''],
  ])('%s to "%s"', (start, end, when, took) => {
    expect(eventIn(eventAt(start, end))).toMatchObject({ when, took });
  });

  test('what is one day, and what is some time in a stretch', () => {
    const shapeOf = (...dates) => {
      const { isDay, isVague } = eventIn(eventAt(...dates));
      return { isDay, isVague };
    };
    expect(shapeOf('3/14/2027')).toEqual({ isDay: true, isVague: false });
    expect(shapeOf('March 2027')).toEqual({ isDay: false, isVague: true });
    expect(shapeOf('March 2027', '2028')).toEqual({
      isDay: false,
      isVague: false,
    });
  });
});

test('spaces around a text are not on the timeline, and a reason never is', () => {
  const scene = sceneWith(
    [
      eventAt('2027', '', {
        name: ' Launch ',
        detail: ' Big day\n',
        why: 'Secret',
      }),
      eventAt('soon', '', { name: 'Secret' }),
    ],
    {
      lanes: [{ id: 'l1', name: ' IT ', one: 'yes', color: 'red' }],
      eras: [{ ...eraAt('r1', 'March 2027', '2027'), name: ' The move ' }],
    },
  );
  expect(scene.events).toMatchObject([{ name: 'Launch', detail: 'Big day' }]);
  expect(scene.lanes).toEqual([{ id: 'l1', name: 'IT', color: 'red' }]);
  // March 1 is day 740041, and December 31 day 740346. See dates.test.js.
  expect(scene.eras).toEqual([
    {
      id: 'r1',
      name: 'The move',
      color: '',
      from: 740041,
      to: 740346,
      when: 'March 2027 to 2027',
    },
  ]);
  expect(JSON.stringify(scene)).not.toContain('Secret');
});

test('R14: the color of an event goes before that of its lane', () => {
  const lanes = [
    { id: 'l1', name: 'IT', color: 'red' },
    { id: 'l2', name: 'Office', color: '' },
  ];
  const colorOf = (lane, color) =>
    eventIn(eventAt('2027', '', { lane, color }), { lanes }).color;
  expect(colorOf('l1', 'blue')).toBe('blue');
  expect(colorOf('l1', '')).toBe('red');
  expect(colorOf('l2', '')).toBe('');
  expect(colorOf('', '')).toBe('');
});

describe('R8: eras', () => {
  test('are in order of time, without the ones that have a date to fix', () => {
    const { eras } = sceneWith([], {
      eras: [
        eraAt('c', 'May 2027', '2028'),
        eraAt('no start', '', 'July 2027'),
        eraAt('no end', '2026', 'soon'),
        eraAt('the wrong way around', 'May 2027', 'April 2027'),
        eraAt('a', '2026', '2026'),
        // One day long.
        eraAt('b', 'March 14, 2027', 'March 14, 2027'),
      ],
    });
    expect(eras.map(({ id }) => id)).toEqual(['a', 'b', 'c']);
  });

  const ERAS = [
    eraAt('long', 'January 10, 2027', 'June 30, 2027'),
    eraAt('short', 'March 1, 2027', 'March 31, 2027'),
  ];
  test.each([
    ['January 9, 2027', '', ''],
    ['January 10, 2027', '', 'long'],
    ['February 28, 2027', '', 'long'],
    // Of two, the one that started last.
    ['March 1, 2027', '', 'short'],
    ['March 31, 2027', '', 'short'],
    ['April 1, 2027', '', 'long'],
    ['June 30, 2027', '', 'long'],
    ['July 1, 2027', '', ''],
    // It starts before every era, and goes on in one.
    ['January 1, 2027', 'January 9, 2027', ''],
    ['January 1, 2027', 'January 10, 2027', 'long'],
    ['2027', '', 'long'],
  ])('an event from %s to "%s" is in the era "%s"', (start, end, era) => {
    expect(eventIn(eventAt(start, end), { eras: ERAS }).era).toBe(era);
  });
});
