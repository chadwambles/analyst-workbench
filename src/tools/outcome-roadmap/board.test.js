import { describe, expect, test } from 'vitest';
import { createItem, newRow } from '../../lib/sheet/work.js';
import { boardOf, boardText } from './board.js';
import { sheet } from './logic.js';

// rows: [text, when, result, seen]. Their ids are i1, i2.
const roadmapOf = (...rows) => ({
  ...createItem(sheet, 'a', '2027-05-20T09:00:00.000Z'),
  title: 'Bike store',
  items: rows.map(([text, when = '', result = '', seen = ''], index) =>
    newRow(sheet, 'items', `i${index + 1}`, { text, when, result, seen }),
  ),
});
// Without the empty lines, which make no difference to what it says.
const textLines = (roadmap) =>
  boardText(roadmap)
    .split('\n')
    .map((line) => line.trimEnd())
    .filter(Boolean);

describe('R13: the roadmap', () => {
  test('AC-23, AC-24: each item is in its column, and the others are named', () => {
    const roadmap = roadmapOf(
      ['Sell parts', 'later', 'People outside the city can buy', '9 orders'],
      ['Order by phone'],
      ['Send a message', 'now', 'People stop calling', 'Half the calls'],
      ['Ring the bell', 'now', '', '2 rings'],
      ['Paint the door', 'now', 'People find us'],
      ['  ', 'now', 'People smile', '3 smiles'],
      [''],
    );
    expect(boardOf(roadmap)).toEqual({
      columns: [
        {
          name: 'Now',
          items: [
            {
              id: 'i3',
              text: 'Send a message',
              lines: ['People stop calling', 'You will see: Half the calls'],
            },
            {
              id: 'i4',
              text: 'Ring the bell',
              lines: ['You will see: 2 rings'],
            },
            { id: 'i5', text: 'Paint the door', lines: ['People find us'] },
          ],
        },
        { name: 'Next', items: [] },
        {
          name: 'Later',
          items: [
            {
              id: 'i1',
              text: 'Sell parts',
              lines: [
                'People outside the city can buy',
                'You will see: 9 orders',
              ],
            },
          ],
        },
      ],
      missing: [2, 6, 7],
    });
  });

  test.each([
    ['no items', []],
    ['an item without a "When"', [['Order by phone']]],
    ['an item without text', [[' ', 'now', 'People smile', '3 smiles']]],
  ])('with only %s there is none', (_, rows) => {
    expect(boardOf(roadmapOf(...rows))).toBeNull();
    expect(boardText(roadmapOf(...rows))).toBe('');
  });

  test('spaces around the texts are left out', () => {
    const { columns } = boardOf(
      roadmapOf([' Order by phone ', 'now', ' People smile ', ' 3 smiles ']),
    );
    expect(columns[0].items[0]).toEqual({
      id: 'i1',
      text: 'Order by phone',
      lines: ['People smile', 'You will see: 3 smiles'],
    });
  });

  test('an item with only a text and a "When" is on it', () => {
    expect(boardOf(roadmapOf(['Order by phone', 'next']))).toEqual({
      columns: [
        { name: 'Now', items: [] },
        {
          name: 'Next',
          items: [{ id: 'i1', text: 'Order by phone', lines: [] }],
        },
        { name: 'Later', items: [] },
      ],
      missing: [],
    });
  });
});

test('AC-25: the text has a heading for each column with items', () => {
  const roadmap = roadmapOf(
    ['Sell parts', 'later', 'People outside the city can buy'],
    ['Send a message', 'now', 'People stop calling', 'Half the calls'],
    ['Order by phone'],
    ['Ring the bell', 'now', ' ', '2 rings'],
  );
  expect(textLines(roadmap)).toEqual([
    '# Bike store',
    '## Now',
    '- **Send a message**',
    '  People stop calling',
    '  You will see: Half the calls',
    '- **Ring the bell**',
    '  You will see: 2 rings',
    '## Later',
    '- **Sell parts**',
    '  People outside the city can buy',
  ]);
});
