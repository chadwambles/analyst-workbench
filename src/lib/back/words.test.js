import { expect, test } from 'vitest';
import {
  damagedWords,
  inSentence,
  listOf,
  previewWords,
  things,
} from './words.js';

const names = { a: 'Risk log', b: 'KPI cards' };
const tool = (more) => ({
  name: 'Risk log',
  add: [],
  here: 0,
  changed: 0,
  broken: [],
  ...more,
});
const say = (plans, more = {}) =>
  previewWords(
    {
      plans,
      unknown: [],
      pins: [],
      pinsLeft: [],
      unknownPins: [],
      hasPins: false,
      ...more,
    },
    names,
  );

test('numbers and names in a sentence', () => {
  expect(things(1)).toBe('1 thing');
  expect(things(1200)).toBe('1,200 things');
  expect(inSentence('Risk log')).toBe('risk log');
  expect(inSentence('KPI cards')).toBe('KPI cards');
  expect([[], ['a'], ['a', 'b'], ['a', 'b', 'c']].map(listOf)).toEqual([
    '',
    'a',
    'a and b',
    'a, b and c',
  ]);
});

test('names the tools whose work can not be read', () => {
  expect(damagedWords(['Story map'])).toBe(
    "The saved work of the story map can't be read, so it isn't in the backup. You can download its old file in the tool.",
  );
  expect(damagedWords(['Story map', 'KPI cards'])).toBe(
    "The saved work of the story map and the KPI cards can't be read, so it isn't in the backup. You can download the old files in the tools.",
  );
});

test('says what will be added, and what is here', () => {
  const { summary, button, can, here, cannot } = say([
    tool({ add: [1, 2, 3], here: 1, changed: 2 }),
    tool({ name: 'KPI cards', here: 2 }),
  ]);
  expect(summary).toBe('3 things can be added. 3 are here already.');
  expect(button).toBe('Add 3 things');
  const many = say([tool({ here: 1200, add: Array(1500).fill(1) })]);
  expect(many.summary).toBe(
    '1,500 things can be added. 1,200 are here already.',
  );
  expect(many.can[0].detail).toBe(
    '1,500 will be added, 1,200 are here already',
  );
  expect(can).toEqual([
    {
      title: 'Risk log',
      detail: '3 will be added, 1 is here already',
      note: '2 of these are here in another version. You will have both.',
    },
  ]);
  expect(here).toEqual([{ title: 'KPI cards', detail: '2 are here already' }]);
  expect(cannot).toEqual([]);
});

test('says it for one', () => {
  const one = say([tool({ add: [1], changed: 1 })]);
  expect(one.summary).toBe('1 thing can be added.');
  expect(one.can[0].note).toBe(
    'This one is here in another version. You will have both.',
  );
  const two = say([tool({ add: [1, 2], here: 2, changed: 1 })]);
  expect(two.can[0]).toMatchObject({
    detail: '2 will be added, 2 are here already',
    note: '1 of these is here in another version. You will have both.',
  });
  expect(say([tool({ add: [1] })]).can[0].note).toBe(false);
});

test('names what is left out, with the reason', () => {
  const { summary, button, cannot } = say(
    [
      tool({ broken: ['Office move', 3] }),
      ...['damaged', 'newer', 'unread'].map((why) => ({ ...tool(), why })),
    ],
    { unknown: ['later-tool'], pinsLeft: ['a', 'b'] },
  );
  expect(summary).toBe('Nothing here can be added.');
  expect(button).toBeNull();
  expect(cannot.map(({ title }) => title)).toEqual([
    'later-tool',
    'Risk log: Office move',
    'Risk log: number 3 in the file',
    'Risk log',
    'Risk log',
    'Risk log',
    'Pinned tools: Risk log and KPI cards',
  ]);
  const starts = [
    "This site doesn't have this tool",
    "This one can't be read",
    "This one can't be read",
    "This can't be read",
    'This was made by a newer version',
    "What is saved here can't be read",
    'You can pin 8 tools',
  ];
  cannot.forEach(({ detail }, index) =>
    expect(detail.startsWith(starts[index])).toBe(true),
  );
});

test('says when there is nothing to do', () => {
  expect(say([]).summary).toBe('There is nothing in this backup.');
  expect(say([tool({ here: 2 })]).summary).toBe(
    'Everything in this backup is here already.',
  );
  expect(say([], { hasPins: true }).summary).toBe(
    'Everything in this backup is here already.',
  );
});

test('a pin for a tool that is not here is named', () => {
  const { summary, cannot } = say([], {
    unknownPins: ['later'],
    hasPins: true,
  });
  expect(cannot).toEqual([
    {
      title: 'Pinned tool: later',
      detail: "This site doesn't have this tool, so it is left out.",
    },
  ]);
  expect(summary).toBe('Nothing here can be added.');
});

test('pins can be all there is', () => {
  const { summary, button, can } = say([tool({ here: 1 })], {
    pins: ['a'],
    hasPins: true,
  });
  expect(summary).toBe('1 pin can be added. 1 is here already.');
  expect(button).toBe('Add 1 pin');
  expect(can).toEqual([{ title: 'Pinned tools', detail: '1 will be added' }]);
  expect(say([], { pins: ['a', 'b'] }).button).toBe('Add 2 pins');
});

test('only capitals at the start stay', () => {
  expect(inSentence('Old KPI cards')).toBe('old KPI cards');
});

test('says nothing about what is not there', () => {
  const { can, here, summary } = say([
    tool({ add: [1], changed: 0 }),
    tool({ name: 'KPI cards' }),
  ]);
  expect(can).toEqual([
    { title: 'Risk log', detail: '1 will be added', note: false },
  ]);
  expect(here).toEqual([]);
  expect(summary).toBe('1 thing can be added.');
});

test('one of a few in another version is no "This one"', () => {
  const { can } = say([
    tool({ add: [1, 2], changed: 1 }),
    tool({ name: 'KPI cards', add: [1, 2], changed: 2 }),
  ]);
  expect(can.map(({ note }) => note)).toEqual([
    '1 of these is here in another version. You will have both.',
    '2 of these are here in another version. You will have both.',
  ]);
});

test('items count before pins, also with something that can not be read', () => {
  const some = say([tool({ add: [1], broken: ['Bad'] })], { pins: ['a'] });
  expect(some.summary).toBe('1 thing can be added.');
  expect(some.button).toBe('Add 1 thing');
  const none = say([tool({ here: 1 })]);
  expect(none.summary).toBe('Everything in this backup is here already.');
});

test('names each one of a kind that is not open here, with the reason', () => {
  const { cannot } = say([
    tool({ add: [1], closed: [{ title: 'Map', why: 'A drawing.' }] }),
    tool({ closed: [{ title: 2, why: 'A drawing.' }] }),
  ]);
  expect(cannot).toEqual([
    { title: 'Risk log: Map', detail: 'A drawing.' },
    { title: 'Risk log: number 2 in the file', detail: 'A drawing.' },
  ]);
});
