import { describe, expect, test } from 'vitest';
import { maskText } from './testPlan.js';

// What the reviewer of the whole milestone got past the check.

// rows: [hidden cell, kept cell].
function matchesFor(heading, rows, other = 'notes') {
  const { matches, problem } = maskText(
    `${heading},${other}\n${rows.map(([a, b]) => `"${a}","${b}"\n`).join('')}`,
    [{ name: heading, use: 'mask', word: 'Zz' }, other],
  );
  expect(problem).toBeUndefined();
  return matches;
}
const textsFor = (...all) => matchesFor(...all).map(({ text }) => text);

test('AC-70: every birth date in a cell is a match of its own', () => {
  expect(
    textsFor('dob', [
      ['1984-03-25', ''],
      ['1990-11-02', ''],
      ['', 'DOB 1984-03-25, brother 1990-11-02'],
    ]),
  ).toEqual(['1984-03-25', '1990-11-02']);
});

describe('AC-71: a phone number is never a coincidence, in any order of the rows', () => {
  const [bare, dashes] = ['5550101234', 'Call 555-010-1234'];
  test.each([
    [bare, dashes],
    [dashes, bare],
  ])('"%s", then "%s"', (first, second) => {
    expect(
      matchesFor('member_id', [
        [bare, ''],
        ['', first],
        ['', second],
      ]),
    ).toMatchObject([
      { value: 'phone', canAnswer: false, rows: [3, 4], text: '555-010-1234' },
    ]);
  });
});

describe('one odd cell does not turn off the rules for the others', () => {
  test('AC-67: the last 4 digits of a phone number', () => {
    expect(
      matchesFor(
        'phone',
        [
          ['555-010-6789', ''],
          ['ask ann@example.com', ''],
          ['', '6789'],
          ['', '1200'],
        ],
        'pin',
      ),
    ).toMatchObject([{ kind: 'last4', text: '6789' }]);
  });

  test.each([
    ['884213010', '3010'],
    ['1042', '1042'],
    ['GB29NWBK60161331926819', '31926819'],
  ])('an ID, %s and %s', (id, cell) => {
    expect(
      textsFor('account number', [
        [id, ''],
        ['ask ann@example.com', ''],
        ['', cell],
      ]),
    ).toEqual([cell]);
  });

  test.each(['call 555-010-1234', 'ask ann@example.com'])(
    'a birth date, next to "%s"',
    (odd) => {
      expect(
        matchesFor('dob', [
          ['1984-03-25', ''],
          [odd, ''],
          ['', 'Born 3/25/1984'],
        ]),
      ).toMatchObject([{ kind: 'birth', text: '3/25/1984' }]);
    },
  );
});

test.each([
  ['Doris Day', 'Day called back', 'common', 'Day'],
  ['Doris Day', 'dday', 'username', 'dday'],
  ['Heung-min Son', 'Son called back', 'common', 'Son'],
])('the last name in "%s" is in "%s"', (hidden, cell, kind, text) => {
  expect(
    matchesFor('employee', [
      [hidden, ''],
      ['', cell],
    ]),
  ).toMatchObject([{ kind, text }]);
});

test('AC-77: every name in a heading is a match', () => {
  expect(
    textsFor(
      'employee',
      [
        ['Ann Lee', '1'],
        ['Mary Okonkwo', '2'],
      ],
      'Lee okonkwoScore',
    ).map((text) => text.toLowerCase()),
  ).toEqual(['lee', 'okonkwo']);
});
