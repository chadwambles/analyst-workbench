import { describe, expect, test } from 'vitest';
import { linesOf } from './findings.js';
import { maskText, planOf } from './testPlan.js';

// What a sixth breaker got past the check.

const inCsv = (text) => `"${text.replaceAll('"', '""')}"`;
// rows: [hidden cell, kept cell].
function matchesFor(heading, rows, use = 'mask') {
  const { matches, problem } = maskText(
    `${inCsv(heading)},Other\n${rows.map((cells) => `${cells.map(inCsv).join(',')}\n`).join('')}`,
    [{ name: heading, use, word: 'Zz' }, 'Other'],
  );
  expect(problem).toBeUndefined();
  return matches;
}
const one = (heading, hidden, cell) =>
  matchesFor(heading, [
    [hidden, ''],
    ['', cell],
    ['', 'cash'],
    ['', 'cash'],
  ]);

describe('numbers in text that people typed', () => {
  const EMAIL = 'Write to mary.okonkwo@example.com most of the day please';
  describe.each(['mask', 'remove'])('with "%s"', (use) => {
    test.each([
      [
        'Please call me back on 212-555-0142 after five today',
        'Missed call 2125550142',
        false,
      ],
      [
        'Please call me back on 2125550142 after five today',
        'Missed call 212-555-0142',
        false,
      ],
      [
        'My card is 4111111111111111 and it was charged twice',
        'refund 4111111111111111',
        false,
      ],
      [
        'My member number is 48239175 and it was charged twice',
        '48239175',
        true,
      ],
      ['My social is 123-45-6789 in case you need it', 'ssn 123456789', true],
    ])('%s', (hidden, cell, canAnswer) => {
      for (const other of [EMAIL, 'All good now, so you can close it']) {
        expect(
          matchesFor(
            'Message',
            [
              [other, ''],
              [hidden, ''],
              ['', cell],
            ],
            use,
          ),
        ).toMatchObject([{ kind: 'whole', canAnswer, rows: [4] }]);
      }
    });
  });

  test('not a date in it', () => {
    expect(
      one(
        'Message',
        'It broke on 2026-03-04 10:15 and on 20260305 again',
        '2026-03-04 10:15',
      ),
    ).toEqual([]);
    expect(
      one(
        'Message',
        'It broke on 2026-03-04 10:15 and on 20260305 again',
        '20260305',
      ),
    ).toEqual([]);
  });

  test('the page says that names were not looked for, also with an email address in it', () => {
    const plan = planOf({ unique: '0' }, [
      { name: 'Message', use: 'remove', found: 'email' },
      'city',
    ]);
    expect(linesOf(plan, ['Message', 'city'])).toContain(
      'People typed the text in "Message". Names in it weren\'t looked for in the other columns.',
    );
  });
});

describe('the name in a hidden username', () => {
  test.each([
    ['User', 'jane_whitcombe', 'Whitcombe reset it', 'Whitcombe'],
    ['Login', 'jane.whitcombe84', 'Jane Whitcombe', 'Jane Whitcombe'],
    ['Username', 'omar-haddad', 'Haddad reset it', 'Haddad'],
    ['Username', 'r_clutterbuck', 'Clutterbuck reset it', 'Clutterbuck'],
    ['Username', 'sven.lindqvist.ext', 'Lindqvist reset it', 'Lindqvist'],
    ['Folder', 'Whitcombe_Jane', 'waiting for Whitcombe', 'Whitcombe'],
    ['Folder', '10482391-Okonkwo', 'waiting for Okonkwo', 'Okonkwo'],
    [
      'Email',
      'adawhitlock@example.com',
      'Thanks, Ada Whitlock',
      'Ada Whitlock',
    ],
  ])('%s %s in "%s"', (heading, hidden, cell, text) => {
    expect(
      one(heading, hidden, cell)
        .map((match) => match.text)
        .join(' '),
    ).toBe(text);
  });
});

test.each([
  'VISA1111',
  'CARD1111',
  'Visa x1111',
  'x1111',
  '*1111',
  'Visa *1111',
  'Visa (1111)',
  'Visa, 1111',
  '1111 Visa',
  'Visa Debit 1111',
  'Debit 1111',
  'Card no 1111',
  'Card number 1111',
  'CARD PURCHASE 1111',
  'last digits 1111',
  'MC 1111',
  'Maestro 1111',
  'Discover 1111',
  'CB 1111',
  'Carte 1111',
  'EC-Karte 1111',
  'Tarjeta 1111',
])('the last 4 digits of a card in "%s"', (cell) => {
  expect(one('Card number', '4111111111111111', cell)).toMatchObject([
    { kind: 'last4', text: '1111' },
  ]);
});

test.each([
  ['Marta da Silva Santos', 'mdasilvasantos'],
  ['Anna van der Berg', 'avdberg'],
])('%s is %s', (name, username) => {
  expect(one('Employee', name, username)).toMatchObject([
    { kind: 'username', text: username },
  ]);
});

test.each(['Last Contact Method', 'Pupil Premium'])(
  '"%s" holds no names',
  (heading) => {
    expect(maskText(`${heading}\nYes\nNo\n`, [heading]).found[heading]).toBe(
      '',
    );
  },
);
