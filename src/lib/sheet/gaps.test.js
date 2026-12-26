import { describe, expect, test } from 'vitest';
import { countOf, earlierTwin, fromGaps } from './gaps.js';

const row = (id, text, other = 'x') => ({ id, text, other });
const list = (...lines) => ({ owner: 'Baker', lines });

const { status, nextStep, countOpen } = fromGaps(
  [
    {
      status: 'Add a line',
      when: ({ lines }) => lines.length === 0,
      ask: 'What is first?',
      action: 'Add a line',
      goTo: 'lines',
    },
    {
      status: 'Write every line',
      table: 'lines',
      when: ({ text }) => text === '',
      ask: (line, number, { owner }) =>
        `${owner}, line ${number} (${line.id}) is empty.`,
      part: 'text',
    },
    {
      status: 'Name the owner',
      when: ({ owner }) => owner === '',
      ask: ({ lines }) => `Who owns these ${lines.length}?`,
      action: ({ lines }) => `Go to the owner of ${lines[0].id}`,
      goTo: ({ owner }) => ({ part: `owner${owner}` }),
    },
    {
      status: 'Remove the duplicate',
      table: 'lines',
      when: (line, index, rows, { owner }) =>
        owner !== 'Anyone' && earlierTwin(rows, index, 'text') !== -1,
      ask: 'It is there twice.',
      part: (line, number, { owner }) => `${line.other}-${number}-${owner}`,
    },
  ],
  { rowNames: { lines: 'line' }, ready: 'Done' },
);

describe('the first gap', () => {
  test('about the item comes with its own button', () => {
    expect(status(list())).toBe('Add a line');
    expect(nextStep(list())).toEqual({
      message: 'What is first?',
      action: 'Add a line',
      goTo: 'lines',
    });
  });

  test('about a row goes to the first row that has it', () => {
    const item = list(row('a', 'One'), row('b', ''), row('c', ''));
    expect(status(item)).toBe('Write every line');
    expect(nextStep(item)).toEqual({
      message: 'Baker, line 2 (b) is empty.',
      action: 'Go to line 2',
      goTo: { row: 'b', part: 'text' },
    });
  });

  test('in the list wins, also when it is about a later row', () => {
    const item = { ...list(row('a', 'One'), row('b', '')), owner: '' };
    expect(status(item)).toBe('Write every line');
    expect(status({ ...item, lines: [row('a', 'One')] })).toBe(
      'Name the owner',
    );
  });

  test('gets the item for each of its words', () => {
    expect(nextStep({ owner: '', lines: [row('a', 'One')] })).toEqual({
      message: 'Who owns these 1?',
      action: 'Go to the owner of a',
      goTo: { part: 'owner' },
    });
  });

  test('gets the row, its place and the item', () => {
    const item = list(row('a', 'One'), row('b', ' ONE ', 'other'));
    expect(nextStep(item)).toEqual({
      message: 'It is there twice.',
      action: 'Go to line 2',
      goTo: { row: 'b', part: 'other-2-Baker' },
    });
    expect(status({ ...item, owner: 'Anyone' })).toBe('Done');
  });

  test('without one, it is ready', () => {
    const item = list(row('a', 'One'), row('b', 'Two'));
    expect(status(item)).toBe('Done');
    expect(nextStep(item)).toBeNull();
  });
});

test('rows with a gap are counted once, and gaps of the item are not', () => {
  const item = {
    ...list(row('a', 'One'), row('b', ''), row('c', 'one'), row('d', 'Two')),
    owner: '',
  };
  expect(countOpen(item, 'lines')).toBe(2);
  expect(countOpen(list(), 'lines')).toBe(0);
});

describe('an earlier row with the same words', () => {
  const rows = ['One', 'Two', ' one', '', '  ', 'two'].map((text, index) =>
    row(`${index}`, text),
  );
  test.each([
    [0, -1],
    [1, -1],
    [2, 0],
    [3, -1],
    [4, -1],
    [5, 1],
  ])('row %i: %i', (index, place) => {
    expect(earlierTwin(rows, index, 'text')).toBe(place);
  });
});

test('a twin can have to be the same in more than one part', () => {
  const rows = [
    row('a', 'Sales', 'Ohio'),
    row('b', 'Sales', 'Texas'),
    row('c', 'sales', 'texas'),
    row('d', 'sales', ' '),
  ];
  expect(earlierTwin(rows, 1, 'text', 'other')).toBe(-1);
  expect(earlierTwin(rows, 2, 'text', 'other')).toBe(1);
  expect(earlierTwin(rows, 3, 'text', 'other')).toBe(0);
});

test('one is written as one', () => {
  expect(countOf('all', 1, 'line')).toEqual({
    id: 'all',
    count: 1,
    words: 'line',
  });
  expect(countOf('all', 0, 'line').words).toBe('lines');
  expect(countOf('all', 2, 'story', 'stories').words).toBe('stories');
});

test('a row can have a button of its own, or the ordinary one', () => {
  const { nextStep } = fromGaps(
    [
      {
        status: 'Open',
        table: 'rows',
        when: () => true,
        ask: 'What now?',
        action: ({ text }, number) =>
          text ? `Add ${text} ${number}` : undefined,
        goTo: ({ text }) =>
          text ? { add: 'rows', parts: { text } } : undefined,
        part: 'text',
      },
    ],
    { rowNames: { rows: 'line' }, ready: 'Ready' },
  );
  expect(nextStep({ rows: [{ id: 'a', text: 'tea' }] })).toEqual({
    message: 'What now?',
    action: 'Add tea 1',
    goTo: { add: 'rows', parts: { text: 'tea' } },
  });
  expect(nextStep({ rows: [{ id: 'a', text: '' }] })).toEqual({
    message: 'What now?',
    action: 'Go to line 1',
    goTo: { row: 'a', part: 'text' },
  });
});
