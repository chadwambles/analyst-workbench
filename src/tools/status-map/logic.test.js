import { describe, expect, test } from 'vitest';
import { counts, nextStep, sheet } from './logic.js';
import { mapOf, ORDER } from './testMap.js';

const DRAFT = ['Draft', 'start'];
const SENT = ['Sent'];
const HOLD = ['On hold'];
const PAID = ['Paid', 'end'];

const goToStatus = (number, part) => ({
  action: `Go to status ${number}`,
  goTo: { row: `s${number}`, part },
});
const goToMove = (number, part) => ({
  action: `Go to move ${number}`,
  goTo: { row: `m${number}`, part },
});
const addMove = (parts) => ({
  action: 'Add a move',
  goTo: { add: 'moves', parts },
});

test('the sheet has the names and limits of the spec', () => {
  expect(sheet).toMatchObject({
    key: 'maps',
    item: 'map',
    items: 'maps',
    untitled: 'Untitled map',
    column: 'map',
    ready: 'Ready',
    tables: {
      statuses: {
        item: 'status',
        items: 'statuses',
        limit: 30,
        parts: {
          name: { name: 'status', limit: 40 },
          kind: {
            name: 'kind',
            choices: { start: 'Start', middle: 'In between', end: 'End' },
            start: 'middle',
          },
        },
      },
      moves: {
        item: 'move',
        items: 'moves',
        limit: 100,
        parts: {
          from: { name: 'from', rowOf: 'statuses' },
          to: { name: 'to', rowOf: 'statuses' },
          who: { name: 'who', limit: 60 },
          when: { name: 'when', limit: 120 },
        },
      },
    },
  });
  expect(sheet.fields).toEqual({});
  // The order of the columns in the CSV.
  expect(Object.keys(sheet.tables)).toEqual(['statuses', 'moves']);
  expect(Object.keys(sheet.tables.statuses.parts)).toEqual(['name', 'kind']);
  expect(Object.keys(sheet.tables.moves.parts)).toEqual([
    'from',
    'to',
    'who',
    'when',
  ]);
});

describe('R1 and R3: the status and the callout', () => {
  test.each([
    [
      'a new map',
      mapOf([]),
      'Add a status',
      {
        message: 'What is the first status it gets?',
        action: 'Add a status',
        goTo: { add: 'statuses', parts: {} },
      },
    ],
    [
      'a status without a name',
      mapOf([DRAFT, ['']]),
      'Name every status',
      {
        message: 'Status 2 has no name. What do people call it?',
        ...goToStatus(2, 'name'),
      },
    ],
    [
      'a name of only spaces',
      mapOf([DRAFT, SENT, ['   ']]),
      'Name every status',
      {
        message: 'Status 3 has no name. What do people call it?',
        ...goToStatus(3, 'name'),
      },
    ],
    [
      'AC-14: a name twice',
      mapOf([DRAFT, SENT, ['Draft', 'end']]),
      'Say it once',
      {
        message:
          'Statuses 1 and 3 are both called "Draft". What is the difference?',
        ...goToStatus(3, 'name'),
      },
    ],
    [
      'AC-13: no start',
      mapOf([SENT, PAID], [[1, 2]]),
      'Choose where it starts',
      {
        message: 'Which status does a new one get?',
        ...goToStatus(1, 'kind'),
      },
    ],
    [
      'AC-13: no end',
      mapOf([DRAFT, SENT, HOLD], [[1, 2]]),
      'Choose where it ends',
      {
        message: 'Which status means it is finished?',
        action: 'Go to the last status',
        goTo: { row: 's3', part: 'kind' },
      },
    ],
    [
      'no moves, with a start that is not the first status',
      mapOf([PAID, SENT, DRAFT]),
      'Add a move',
      {
        message: 'What can happen after "Draft"?',
        ...addMove({ from: 's3' }),
      },
    ],
    [
      'no moves, with two starts',
      mapOf([DRAFT, ['Called in', 'start'], PAID]),
      'Add a move',
      {
        message: 'What can happen after "Draft"?',
        ...addMove({ from: 's1' }),
      },
    ],
    [
      'a move without a status to leave',
      mapOf(
        [DRAFT, PAID],
        [
          [1, 2],
          [0, 2],
        ],
      ),
      'Finish the moves',
      { message: 'Move 2 has no status to leave.', ...goToMove(2, 'from') },
    ],
    [
      'AC-23: a move without a status to go to',
      mapOf(
        [DRAFT, PAID],
        [
          [1, 2],
          [1, 0],
        ],
      ),
      'Finish the moves',
      {
        message: 'Move 2 leaves "Draft". Where does it go?',
        ...goToMove(2, 'to'),
      },
    ],
    [
      'a move without both',
      mapOf([DRAFT, PAID], [[0, 0]]),
      'Finish the moves',
      { message: 'Move 1 has no status to leave.', ...goToMove(1, 'from') },
    ],
    [
      'AC-15: a move to the status it leaves',
      mapOf(
        [DRAFT, PAID],
        [
          [1, 2],
          [1, 1],
        ],
      ),
      'Fix a move',
      {
        message: 'Move 2 goes from "Draft" to "Draft". Where should it go?',
        ...goToMove(2, 'to'),
      },
    ],
    [
      'AC-15: a move that leaves an end',
      mapOf(
        [DRAFT, PAID],
        [
          [1, 2],
          [2, 1],
        ],
      ),
      'Fix a move',
      {
        message:
          '"Paid" is an end, but move 2 leaves it. Is it really the end?',
        // The spec doesn't say which cell of the move.
        ...goToMove(2, expect.any(String)),
      },
    ],
    [
      'AC-15: a move that is there twice',
      mapOf(
        [DRAFT, SENT, PAID],
        [
          [1, 2],
          [2, 3],
          [1, 2],
        ],
      ),
      'Fix a move',
      {
        message:
          'Moves 1 and 3 are the same. Is one of them meant to be something else?',
        ...goToMove(3, expect.any(String)),
      },
    ],
    [
      'AC-17: a status that nothing leads to',
      mapOf([DRAFT, SENT, PAID], [[1, 2]]),
      'Reach every status',
      {
        message: 'Nothing leads to "Paid". How does it get there?',
        ...addMove({ to: 's3' }),
      },
    ],
    [
      'AC-18: a dead end',
      mapOf(
        [DRAFT, HOLD, PAID],
        [
          [1, 2],
          [1, 3],
        ],
      ),
      'Find a way out',
      {
        message: '"On hold" is a dead end. What can happen after it?',
        ...addMove({ from: 's2' }),
      },
    ],
    [
      'AC-19: two that only lead to each other',
      mapOf(
        [DRAFT, PAID, HOLD, ['Waiting']],
        [
          [1, 2],
          [1, 3],
          [3, 4],
          [4, 3],
        ],
      ),
      'Find a way out',
      {
        message:
          'You can never reach an end from "On hold". What is the way out?',
        ...addMove({ from: 's3' }),
      },
    ],
    [
      'AC-20: a move that nobody may make',
      mapOf(
        [DRAFT, SENT, PAID],
        [
          [1, 2, ''],
          [2, 3],
        ],
      ),
      'Say who',
      {
        message: 'Who can move it from "Draft" to "Sent"?',
        ...goToMove(1, 'who'),
      },
    ],
    [
      'only spaces for who',
      mapOf([DRAFT, PAID], [[1, 2, '  ']]),
      'Say who',
      {
        message: 'Who can move it from "Draft" to "Paid"?',
        ...goToMove(1, 'who'),
      },
    ],
    ['AC-21: nothing missing', ORDER, 'Ready', null],
  ])('%s', (_, map, status, next) => {
    expect(sheet.status(map)).toBe(status);
    expect(nextStep(map)).toEqual(next);
  });

  test('the first status that fits wins, whatever comes after it', () => {
    const four = [DRAFT, SENT, ['Lost'], PAID];
    // Each one puts right what the one before it says.
    const steps = [
      mapOf([]),
      mapOf([['Draft'], ['Draft'], ['']], [[1, 1, '']]),
      mapOf([['Draft'], ['Draft']], [[1, 1, '']]),
      mapOf([['Draft'], SENT], [[1, 1, '']]),
      mapOf([DRAFT, SENT]),
      mapOf(four),
      mapOf(four, [
        [1, 1, ''],
        [1, 0, ''],
      ]),
      mapOf(four, [[1, 1, '']]),
      mapOf(four, [[1, 2, '']]),
      mapOf(four, [
        [1, 2, ''],
        [1, 3, ''],
        [1, 4, ''],
      ]),
      mapOf(four, [
        [1, 2, ''],
        [2, 3, ''],
        [3, 4, ''],
      ]),
      mapOf(four, [
        [1, 2],
        [2, 3],
        [3, 4],
      ]),
    ];
    expect(steps.map(sheet.status)).toEqual([
      'Add a status',
      'Name every status',
      'Say it once',
      'Choose where it starts',
      'Choose where it ends',
      'Add a move',
      'Finish the moves',
      'Fix a move',
      'Reach every status',
      'Find a way out',
      'Say who',
      'Ready',
    ]);
  });

  test.each([
    ['another letter case', 'draft'],
    ['spaces around it', '  Draft '],
  ])('AC-14: a name with %s is the same name', (_, name) => {
    expect(sheet.status(mapOf([DRAFT, [name, 'end']], [[1, 2]]))).toBe(
      'Say it once',
    );
  });

  test('AC-14: a name that is part of another is not the same name', () => {
    expect(sheet.status(mapOf([DRAFT, ['Draft 2', 'end']], [[1, 2]]))).toBe(
      'Ready',
    );
  });

  test('the first row with the problem is named', () => {
    const message = (map) => nextStep(map).message;
    expect(message(mapOf([DRAFT, [''], ['']]))).toBe(
      'Status 2 has no name. What do people call it?',
    );
    expect(
      message(
        mapOf(
          [DRAFT, PAID],
          [
            [1, 2],
            [1, 0],
            [1, 0],
          ],
        ),
      ),
    ).toBe('Move 2 leaves "Draft". Where does it go?');
    expect(
      message(
        mapOf(
          [DRAFT, SENT, PAID],
          [
            [1, 2],
            [2, 3, ''],
            [1, 3, ''],
          ],
        ),
      ),
    ).toBe('Who can move it from "Sent" to "Paid"?');
  });

  test('a map with one status that is a start still needs an end', () => {
    expect(sheet.status(mapOf([DRAFT]))).toBe('Choose where it ends');
  });
});

describe('R8: moves to fix', () => {
  test.each([
    [
      'the first move with a problem counts, whatever the problem is',
      [
        [1, 2],
        [3, 1],
        [1, 1],
      ],
      '"Paid" is an end, but move 2 leaves it. Is it really the end?',
    ],
    [
      'also when that one is there twice',
      [
        [1, 2],
        [1, 2],
        [1, 1],
      ],
      'Moves 1 and 2 are the same. Is one of them meant to be something else?',
    ],
    [
      'going nowhere comes before leaving an end',
      [
        [1, 2],
        [3, 3],
      ],
      'Move 2 goes from "Paid" to "Paid". Where should it go?',
    ],
    [
      'leaving an end comes before being there twice',
      [
        [3, 1],
        [3, 1],
      ],
      '"Paid" is an end, but move 1 leaves it. Is it really the end?',
    ],
  ])('%s', (_, moves, message) => {
    const map = mapOf([DRAFT, SENT, PAID], moves);
    expect(sheet.status(map)).toBe('Fix a move');
    expect(nextStep(map).message).toBe(message);
  });

  test.each([
    ['another letter case', 'shop owner', 'Shop Owner', 'Fix a move'],
    ['more spaces', 'Shop owner', '  Shop   owner ', 'Fix a move'],
    ['AC-16: another person', 'Shop owner', 'Customer', 'Ready'],
    ['nobody for one of them', 'Shop owner', '', 'Say who'],
  ])('the same move with %s', (_, who, other, status) => {
    const map = mapOf(
      [DRAFT, PAID],
      [
        [1, 2, who],
        [1, 2, other],
      ],
    );
    expect(sheet.status(map)).toBe(status);
  });

  test('another "when" does not make it another move', () => {
    const map = mapOf(
      [DRAFT, PAID],
      [
        [1, 2, 'Customer', 'The total is over 0'],
        [1, 2, 'Customer', 'It is Monday'],
      ],
    );
    expect(sheet.status(map)).toBe('Fix a move');
  });

  test('there and back are two moves', () => {
    const map = mapOf(
      [DRAFT, SENT, PAID],
      [
        [1, 2],
        [2, 1],
        [2, 3],
      ],
    );
    expect(sheet.status(map)).toBe('Ready');
  });
});

describe('R4: the counts', () => {
  const words = (map) => counts(map).map((one) => `${one.count} ${one.words}`);

  test('AC-24: each has an id, a number and words', () => {
    // To refuse: 4 statuses with 3 others each, less 4 moves. 4 x 3 - 4 = 8
    expect(counts(ORDER)).toEqual([
      { id: 'statuses', count: 4, words: 'statuses' },
      { id: 'moves', count: 4, words: 'moves' },
      { id: 'refuse', count: 8, words: 'moves to refuse' },
    ]);
  });

  test('zero still shows', () => {
    expect(words(mapOf([]))).toEqual([
      '0 statuses',
      '0 moves',
      '0 moves to refuse',
    ]);
  });

  test('one is one', () => {
    expect(words(mapOf([DRAFT]))[0]).toBe('1 status');
    // "Paid" may not go back to "Draft".
    expect(words(mapOf([DRAFT, PAID], [[1, 2]]))).toEqual([
      '2 statuses',
      '1 move',
      '1 move to refuse',
    ]);
  });

  test('two people who may make a move are two moves, and refuse one less', () => {
    const map = mapOf(
      [DRAFT, PAID],
      [
        [1, 2],
        [1, 2, 'Shop owner'],
      ],
    );
    expect(words(map)).toEqual(['2 statuses', '2 moves', '1 move to refuse']);
  });
});

test('a status that nothing leads to comes before one that waits for it', () => {
  const lost = (...moves) =>
    nextStep(
      mapOf(
        [['Draft', 'start'], ['Approved'], ['Checked'], ['Paid', 'end']],
        moves,
      ),
    );
  expect(lost([1, 4], [3, 2], [2, 4])).toMatchObject({
    message: 'Nothing leads to "Checked". How does it get there?',
    goTo: { add: 'moves', parts: { to: 's3' } },
  });
  expect(lost([1, 4], [3, 2], [2, 3], [2, 4])).toMatchObject({
    message:
      'You can never reach "Approved" from a start. How does it get there?',
    goTo: { add: 'moves', parts: { to: 's2' } },
  });
});
