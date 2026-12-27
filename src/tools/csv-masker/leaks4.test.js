import { describe, expect, test } from 'vitest';
import { maskText } from './testPlan.js';

// What a fourth breaker got past the check, and its false alarms.

const inCsv = (text) => `"${text.replaceAll('"', '""')}"`;
function matchesFor(heading, hidden, cells, use = 'keep') {
  const { matches, problem } = maskText(
    `${inCsv(heading)},Other\n${inCsv(hidden)},\n${[cells]
      .flat()
      .map((one) => `,${inCsv(one)}\n`)
      .join('')}`,
    [
      { name: heading, use: 'mask', word: 'Zz' },
      { name: 'Other', use },
    ],
  );
  expect(problem).toBeUndefined();
  return matches;
}
const textsFor = (...all) => matchesFor(...all).map(({ text }) => text);

describe('usernames from two last names', () => {
  test.each([
    ['José García López', 'jgarcialopez'],
    ['García López, José', 'jgarcialopez'],
    ['Helena Bonham Carter', 'hbonhamcarter'],
    ['Ana Sofía Ruiz Soto', 'aruizsoto'],
    ['Aoife Ní Dhuibhne', 'anidhuibhne'],
    ['José García López', 'garcialopezj'],
    ['José García López', 'garcialopez'],
  ])('%s is %s', (name, username) => {
    expect(matchesFor('employee', name, username)).toMatchObject([
      { kind: 'username', text: username },
    ]);
  });

  test('from two columns', () => {
    const { matches } = maskText(
      'first_name,last_name,updated_by\nJosé,García López,jgarcialopez\n',
      [
        { name: 'first_name', use: 'mask', word: 'Aa' },
        { name: 'last_name', use: 'mask', word: 'Bb' },
        'updated_by',
      ],
    );
    expect(matches).toMatchObject([{ kind: 'username', sameRows: [2] }]);
  });
});

describe('usernames from a short name', () => {
  test.each([
    ['Jenny Wu', 'jwu'],
    ['Jenny Wu', 'JWU'],
    ['Jenny Wu', 'wuj'],
    ['Wei Zhang', 'wei97'],
    ['Tuan Le', 'tle2'],
    ['Bo Yang', 'bo91'],
    ['Xiao Li', 'li1956'],
  ])('%s is %s, as a whole cell', (name, username) => {
    expect(matchesFor('employee', name, username)).toMatchObject([
      { kind: 'username', text: username },
    ]);
  });

  test('not in a text, because it is in too many of them', () => {
    expect(matchesFor('employee', 'Jenny Wu', 'sent to jwu today')).toEqual([]);
  });
});

describe('part of a hidden number', () => {
  test.each([
    ['iban', 'GB29NWBK60161331926819', 'TFR TO 31926819 RENT', '31926819'],
    ['iban', 'GB29 NWBK 6016 1331 9268 19', '31926819', '31926819'],
    ['iban', 'DE89370400440532013000', '0532013000', '0532013000'],
  ])('%s: the end of %s in "%s"', (heading, hidden, cell, text) => {
    expect(matchesFor(heading, hidden, cell)).toMatchObject([
      { kind: 'end', text, canAnswer: true },
    ]);
  });

  test.each([
    ['XYZ-884213009-01', '884213009'],
    ['884213010-02', 'CLM884213010'],
  ])('a policy number: %s in "%s"', (hidden, cell) => {
    expect(textsFor('policy_number', hidden, cell)).toEqual([cell]);
  });

  test('not 7 digits at the end, because they are too often the same', () => {
    expect(matchesFor('account_no', '8669592418', '9592418')).toEqual([]);
  });
});

describe('a phone number with its area code in brackets', () => {
  test('somebody else with the same last digits is no match', () => {
    expect(matchesFor('phone', '(503) 555-0146', '(617) 555-0146')).toEqual([]);
  });

  test('without its area code it can be a coincidence', () => {
    expect(
      matchesFor('phone', '(212) 555-0111', 'main 555-0111'),
    ).toMatchObject([{ kind: 'tail', text: '555-0111', canAnswer: true }]);
  });

  test('the whole number still never can', () => {
    expect(matchesFor('phone', '(212) 555-0111', '212.555.0111')).toMatchObject(
      [{ kind: 'whole', value: 'phone', canAnswer: false }],
    );
  });
});

test('a whole email address in a link is never a coincidence', () => {
  expect(
    matchesFor(
      'email',
      'mary.okonkwo@example.com',
      'https://portal.example.com/u?e=mary.okonkwo%40example.com',
    ),
  ).toMatchObject([
    {
      kind: 'whole',
      value: 'email',
      text: 'mary.okonkwo%40example.com',
      canAnswer: false,
    },
  ]);
});

test.each(['SELF', 'Spouse', 'Roommate', 'Billing'])(
  '"%s" in a column of names is nobody',
  (word) => {
    expect(matchesFor('guarantor_name', word, `${word} Pay`)).toEqual([]);
  },
);

test.each(['tens', 'hundreds', 'thousands'])(
  'an amount rounded to %s is not the end of a number',
  (use) => {
    expect(matchesFor('phone', '212-555-3000', '3000', use)).toEqual([]);
  },
);
