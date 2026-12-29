import { describe, expect, test } from 'vitest';
import { isTyped, kindOf, saidBy, saysNames, saysText } from './look.js';

// R9, a heading and its cells together. Each of these once showed a small change in the
// code that no other test noticed.

describe('what a column looks like', () => {
  // The cells are written as [how many, the cell].
  test.each([
    [
      'Card notes',
      [
        [5, '5/3/2027'],
        [5, 'yes'],
      ],
      { kind: '', isTyped: true, saysNames: false, saidBy: [], saysText: true },
    ],
    [
      'fødselsdato',
      [[5, '4111 1111 1111 1111 exp 12/28']],
      {
        kind: 'card',
        isTyped: false,
        saysNames: false,
        saidBy: ['birth'],
        saysText: false,
      },
    ],
    [
      'Name',
      [
        [1, '#123456'],
        [1, 'Anonymous'],
      ],
      {
        kind: 'name',
        isTyped: false,
        saysNames: true,
        saidBy: [],
        saysText: false,
      },
    ],
    [
      'customerIDs',
      [[3, 'yes']],
      {
        kind: '',
        isTyped: false,
        saysNames: false,
        saidBy: ['id'],
        saysText: false,
      },
    ],
    [
      'Card holder',
      [
        [2, 'B1'],
        [1, '28A Oak Rd'],
      ],
      {
        kind: 'address',
        isTyped: false,
        saysNames: true,
        saidBy: [],
        saysText: false,
      },
    ],
    [
      'Call from',
      [[10, '']],
      {
        kind: '',
        isTyped: false,
        saysNames: false,
        saidBy: [],
        saysText: false,
      },
    ],
    [
      'Card holder',
      [[1, '4111 1111 1111 1111  exp.12/28']],
      {
        kind: 'card',
        isTyped: false,
        saysNames: true,
        saidBy: [],
        saysText: false,
      },
    ],
    [
      'Birth name',
      [
        [15, '2027-05-03'],
        [14, '$12'],
        [1, 'one two three four five'],
      ],
      {
        kind: 'name',
        isTyped: false,
        saysNames: true,
        saidBy: ['birth'],
        saysText: false,
      },
    ],
    [
      'to number',
      [
        [1, '2125550142.05'],
        [1, 'Anonymous'],
      ],
      {
        kind: '',
        isTyped: false,
        saysNames: false,
        saidBy: [],
        saysText: false,
      },
    ],
    [
      'Birth',
      [[2, '20']],
      {
        kind: 'birth',
        isTyped: false,
        saysNames: false,
        saidBy: ['birth'],
        saysText: false,
      },
    ],
    [
      'Message ID',
      [
        [1, '4111 1111 1111 1111 exp. 12/28 ok'],
        [1, '19840325'],
      ],
      {
        kind: 'phone',
        isTyped: false,
        saysNames: false,
        saidBy: ['id'],
        saysText: false,
      },
    ],
    [
      'DOB',
      [[1, '4111 1111 1111 1111 exp 12/28']],
      {
        kind: 'card',
        isTyped: false,
        saysNames: false,
        saidBy: ['birth'],
        saysText: false,
      },
    ],
    [
      'x Custom field (Owner)',
      [
        [3, '5/3/2027'],
        [1, '123456'],
      ],
      {
        kind: '',
        isTyped: false,
        saysNames: false,
        saidBy: [],
        saysText: false,
      },
    ],
    [
      'email',
      [[1, 'one two three four five six']],
      {
        kind: 'email',
        isTyped: false,
        saysNames: false,
        saidBy: [],
        saysText: false,
      },
    ],
    [
      'Address',
      [[1, 'one two three four five six']],
      {
        kind: 'address',
        isTyped: false,
        saysNames: false,
        saidBy: [],
        saysText: false,
      },
    ],
    [
      'thing',
      [[1, '']],
      {
        kind: '',
        isTyped: false,
        saysNames: false,
        saidBy: [],
        saysText: false,
      },
    ],
    [
      'Reviews',
      [
        [2, 'n/a'],
        [2, 'no'],
      ],
      {
        kind: 'text',
        isTyped: true,
        saysNames: false,
        saidBy: [],
        saysText: true,
      },
    ],
    [
      'thing',
      [
        [1, ' 212-555-0142'],
        [1, 'one two three four five six'],
      ],
      {
        kind: 'text',
        isTyped: true,
        saysNames: false,
        saidBy: [],
        saysText: false,
      },
    ],
  ])('%s: %j', (heading, runs, expected) => {
    const cells = runs.flatMap(([many, cell]) => Array(many).fill(cell));
    expect({
      kind: kindOf(heading, cells),
      isTyped: isTyped(heading, cells),
      saysNames: saysNames(heading),
      saidBy: saidBy(heading),
      saysText: saysText(heading),
    }).toEqual(expected);
  });
});
