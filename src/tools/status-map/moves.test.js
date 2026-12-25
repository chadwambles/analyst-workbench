import { describe, expect, test } from 'vitest';
import {
  canBeReached,
  hasWayOut,
  refusals,
  showsRefusals,
  toTable,
} from './moves.js';
import { mapOf, ORDER } from './testMap.js';

const A = ['A', 'start'];
const B = ['B'];
const C = ['C'];
const D = ['D'];
const END = ['End', 'end'];

describe('R9: the way in and the way out', () => {
  test.each([
    ['nothing', [], [], [], []],
    ['a start is reached, and an end has a way out', [A, END], [], [1], [2]],
    ['a start alone has no way out', [A], [], [1], []],
    [
      'a line of moves, in any order',
      [END, C, B, A],
      [
        [2, 1],
        [3, 2],
        [4, 3],
      ],
      [1, 2, 3, 4],
      [1, 2, 3, 4],
    ],
    [
      'AC-17: a move only counts in its own direction',
      [A, B, END],
      [
        [1, 3],
        [2, 3],
      ],
      [1, 3],
      [1, 2, 3],
    ],
    [
      'AC-18: a dead end',
      [A, B, END],
      [
        [1, 2],
        [1, 3],
      ],
      [1, 2, 3],
      [1, 3],
    ],
    [
      'AC-19: a circle without a way out',
      [A, B, C, END],
      [
        [1, 2],
        [2, 3],
        [3, 2],
        [1, 4],
      ],
      [1, 2, 3, 4],
      [1, 4],
    ],
    [
      'a circle with a way out',
      [A, B, C, END],
      [
        [1, 2],
        [2, 3],
        [3, 2],
        [3, 4],
      ],
      [1, 2, 3, 4],
      [1, 2, 3, 4],
    ],
    [
      'a circle that nothing leads to',
      [A, B, C, END],
      [
        [1, 4],
        [2, 3],
        [3, 2],
        [3, 4],
      ],
      [1, 4],
      [1, 2, 3, 4],
    ],
    [
      'two starts, each with an end of its own',
      [A, ['Too', 'start'], END, ['Off', 'end']],
      [
        [1, 3],
        [2, 4],
      ],
      [1, 2, 3, 4],
      [1, 2, 3, 4],
    ],
    [
      'a status leads to a dead end',
      [A, B, C, END],
      [
        [1, 2],
        [2, 3],
        [1, 4],
      ],
      [1, 2, 3, 4],
      [1, 4],
    ],
    [
      'AC-23: moves without a "from" or a "to" lead nowhere',
      [A, B, END],
      [
        [1, 0],
        [0, 2],
        [0, 0],
      ],
      [1],
      [3],
    ],
  ])('%s', (_, statuses, moves, reached, out) => {
    const map = mapOf(statuses, moves);
    const ids = (numbers) => new Set(numbers.map((number) => `s${number}`));
    expect(canBeReached(map)).toEqual(ids(reached));
    expect(hasWayOut(map)).toEqual(ids(out));
  });
});

describe('R10: moves to refuse', () => {
  test('AC-24: each status has where it may go and what must be refused', () => {
    expect(refusals(ORDER)).toEqual([
      {
        from: 'Draft',
        may: ['Sent', 'Canceled'],
        refuse: ['Paid'],
        isEnd: false,
      },
      {
        from: 'Sent',
        may: ['Paid', 'Canceled'],
        refuse: ['Draft'],
        isEnd: false,
      },
      {
        from: 'Paid',
        may: [],
        refuse: ['Draft', 'Sent', 'Canceled'],
        isEnd: true,
      },
      {
        from: 'Canceled',
        may: [],
        refuse: ['Draft', 'Sent', 'Paid'],
        isEnd: true,
      },
    ]);
  });

  test('the order is that of the list, not of the moves', () => {
    const [first] = refusals(
      mapOf(
        [A, B, C, D, END],
        [
          [1, 5],
          [1, 3],
          [1, 3, 'Another person'],
        ],
      ),
    );
    expect(first).toEqual({
      from: 'A',
      may: ['C', 'End'],
      refuse: ['B', 'D'],
      isEnd: false,
    });
  });

  test('a move to the same status is in neither column', () => {
    const [first] = refusals(
      mapOf(
        [A, END],
        [
          [1, 1],
          [1, 2],
        ],
      ),
    );
    expect(first).toEqual({
      from: 'A',
      may: ['End'],
      refuse: [],
      isEnd: false,
    });
  });

  test('two statuses with the same name show twice', () => {
    expect(refusals(mapOf([A, B, ['B', 'end']], [[1, 2]]))).toEqual([
      { from: 'A', may: ['B'], refuse: ['B'], isEnd: false },
      { from: 'B', may: [], refuse: ['A', 'B'], isEnd: false },
      { from: 'B', may: [], refuse: ['A', 'B'], isEnd: true },
    ]);
  });

  test('a status without a name has no row', () => {
    const rows = refusals(mapOf([A, [''], ['  '], END], [[1, 4]]));
    expect(rows.map(({ from }) => from)).toEqual(['A', 'End']);
  });

  test('30 statuses and 100 moves are all counted', () => {
    // From each of the first 25 to the 4 after it, 25 x 4 = 100.
    const statuses = Array.from({ length: 30 }, (_, i) => [`S${i + 1}`]);
    const moves = Array.from({ length: 100 }, (_, i) => {
      const from = Math.floor(i / 4) + 1;
      return [from, from + 1 + (i % 4)];
    });
    const rows = refusals(mapOf(statuses, moves));
    expect(rows).toHaveLength(30);
    // 30 x 29 - 100 = 770
    expect(rows.flatMap(({ refuse }) => refuse)).toHaveLength(770);
  });

  test.each([
    ['nothing', [], [], false],
    ['two statuses without a move', [A, END], [], false],
    ['two statuses and a move', [A, END], [[1, 2]], true],
    ['a move without a "to"', [A, END], [[1, 0]], false],
    ['a move without a "from"', [A, END], [[0, 2]], false],
    ['one with a name and one without', [A, ['  ']], [[1, 2]], false],
    ['two with the same name', [A, ['A', 'end']], [[1, 2]], true],
  ])('it shows or not: %s', (_, statuses, moves, shows) => {
    expect(showsRefusals(mapOf(statuses, moves))).toBe(shows);
  });
});

describe('AC-25: the table as Markdown', () => {
  const lines = (map) => toTable(map).trimEnd().split('\n');

  test('has the three columns, and a row for each status', () => {
    expect(lines(ORDER)).toEqual([
      '| From | May go to | Must be refused |',
      '| --- | --- | --- |',
      '| Draft | Sent, Canceled | Paid |',
      '| Sent | Paid, Canceled | Draft |',
      '| Paid | Nothing, it is an end | Draft, Sent, Canceled |',
      '| Canceled | Nothing, it is an end | Draft, Sent, Paid |',
    ]);
  });

  test('says when there is nothing, and keeps odd names in their cell', () => {
    const map = mapOf(
      [A, ['On | hold'], ['Café \u{1F680}', 'end']],
      [
        [1, 2],
        [1, 3],
      ],
    );
    expect(lines(map).slice(2)).toEqual([
      '| A | On \\| hold, Café \u{1F680} | Nothing |',
      '| On \\| hold | Nothing yet | A, Café \u{1F680} |',
      '| Café \u{1F680} | Nothing, it is an end | A, On \\| hold |',
    ]);
  });
});
