import { describe, expect, test } from 'vitest';
import { maskText } from './testPlan.js';

// What a tenth breaker found: cells that hold two things.

const inCsv = (text) => `"${text.replaceAll('"', '""')}"`;
function matchesFor(heading, hidden, cell, use = 'mask') {
  const { matches, problem } = maskText(
    `${inCsv(heading)},Other\n${inCsv(hidden)},\n,${inCsv(cell)}\n,cash\n`,
    [{ name: heading, use, word: 'Zz' }, 'Other'],
  );
  expect(problem).toBeUndefined();
  return matches;
}
const textsOf = (...args) => matchesFor(...args).map(({ text }) => text);

describe('a name and a birth date in one cell', () => {
  test.each([
    ['Name / DOB', 'Mary Okonkwo 4/26/1967'],
    ['Patient name and date of birth', 'Mary Okonkwo, 26 April 1967'],
    ['Pt DOB', 'Okonkwo, Mary 1967-04-26'],
    ['Student birthday', 'Mary Okonkwo - Apr 26, 1967'],
    ['Patient (DOB)', 'Mary Okonkwo (4/26/1967)'],
    ['DOB', 'Mary Okonkwo 04/26/1967'],
  ])('%s: %s', (heading, hidden) => {
    for (const use of ['mask', 'year', 'remove']) {
      expect(textsOf(heading, hidden, 'mokonkwo', use)).toEqual(['mokonkwo']);
      expect(textsOf(heading, hidden, 'Okonkwo.pdf', use)).toEqual(['Okonkwo']);
      expect(textsOf(heading, hidden, 'from Mary Okonkwo', use)).toEqual([
        'Mary Okonkwo',
      ]);
      expect(textsOf(heading, hidden, 'born 26 Apr 1967', use)).toHaveLength(1);
    }
  });

  test('a month is no name', () => {
    expect(matchesFor('DOB', 'born 12 May 1984', 'May was born here')).toEqual(
      [],
    );
  });
});

describe('a name and something else in a cell that looks like nothing', () => {
  test.each([
    'Mary Okonkwo, 12 Elm Street, Leeds',
    '28A Mary Okonkwo',
    'Tue 14:00 Mary Okonkwo',
    '2nd line: Mary Okonkwo',
    'Mary Okonkwo LS1 4AB',
    'MARY OKONKWO 1/2',
  ])('%s', (hidden) => {
    // Whole, or as its two parts.
    expect(textsOf('Ship to', hidden, 'Mary Okonkwo 1/1').join(' ')).toContain(
      'Mary Okonkwo',
    );
    expect(textsOf('Ship to', hidden, 'mokonkwo')).toEqual(['mokonkwo']);
    expect(textsOf('Ship to', hidden, 'Mrs Okonkwo rang')).toEqual(['Okonkwo']);
  });

  test.each([
    ['Building 7 North', 'North door'],
    ['Room 12 on the left side', 'left the side open'],
    ['12 Elm Street, Leeds', 'Street parking'],
  ])('%s has no name in it', (hidden, cell) => {
    expect(matchesFor('Slot', hidden, cell)).toEqual([]);
  });

  test.each(['Mailing address', 'Name and address'])(
    'also in front of an address, under "%s"',
    (heading) => {
      const hidden = 'Mary Okonkwo, 12 Elm Street, Leeds';
      expect(textsOf(heading, hidden, 'mokonkwo')).toEqual(['mokonkwo']);
      expect(textsOf(heading, hidden, 'Mrs Okonkwo')).toEqual(['Okonkwo']);
    },
  );

  test('a town is no name', () => {
    expect(matchesFor('Address', 'New York, NY 10001', 'York office')).toEqual(
      [],
    );
  });
});

describe('a phone number with an extension stuck to it', () => {
  test.each([
    '212-555-0142x204',
    '212-555-0142ext204',
    '(212) 555-0142X204',
    '212-555-0142 desk',
  ])('%s, in a column with IDs', (hidden) => {
    for (const cell of [
      'Rang 212-555-0142 twice',
      '212-555-0142x204 rang',
      '+1 212 555 0142',
    ]) {
      const matches = matchesFor('Cust ID', hidden, cell);
      expect(matches).toHaveLength(1);
      expect(matches[0]).toMatchObject({ value: 'phone', canAnswer: false });
    }
  });
});

describe('the last 4 digits, when something follows the number', () => {
  test.each([
    ['Card number', '4539 1104 3090 9134 12/27', '9134'],
    ['Card number', '4539-1104-3090-9134 exp 12/27', '9134'],
    ['Card number', '4539110430909130 (Visa)', '9130'],
    ['Card number', '3782 822463 10005 03/28', '0005'],
    ['SSN', '796-78-7442 (verified)', '7442'],
    ['Member ID', '796787442 (verified)', '7442'],
    ['Member ID', 'AB-796787442, old', '7442'],
  ])('%s: %s', (heading, hidden, last) => {
    for (const cell of [`VISA ${last}`, `card ending ${last}`]) {
      expect(matchesFor(heading, hidden, cell)).toMatchObject([
        { kind: 'last4', text: last },
      ]);
    }
  });
});

test.each([
  'scan_1967_04_26.pdf',
  '26_04_1967',
  '26,4,1967',
  '1967, 4, 26',
  'scan_26_Apr_1967',
])('a birth date in "%s"', (cell) => {
  expect(matchesFor('DOB', '1967-04-26', cell)).toMatchObject([
    { kind: 'birth' },
  ]);
});

test('part of a long number is no card number', () => {
  const matches = matchesFor('Visit key', '45391104-3090913400', '45391104');
  expect(matches.filter(({ value }) => value === 'card')).toEqual([]);
});
