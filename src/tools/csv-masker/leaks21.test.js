import process from 'node:process';
import { describe, expect, test } from 'vitest';
import { maskText } from './testPlan.js';

// What the privacy check of milestone 68 got out without a question.

const inCsv = (text) => `"${text.replaceAll('"', '""')}"`;
function asked(heading, found, hidden, cell) {
  const { matches, problem } = maskText(
    // Short cells too, because one long one alone is text that people typed.
    `${inCsv(heading)},Other\n${inCsv(hidden)},\n,${inCsv(cell)}\n${'Bo Yang,\n'.repeat(found ? 0 : 20)}`,
    [{ name: heading, use: 'mask', found, word: 'Zz' }, 'Other'],
  );
  expect(problem).toBeUndefined();
  return matches.map(({ kind, text }) => `${kind}: ${text}`);
}

test.each([
  ['Parent', 'Okonkwo, Mary (mother), Patel, Raj (father)'],
  ['Student', 'Okonkwo, Mary, Patel, Raj'],
  ['Student', 'Okonkwo, Mary, Quimby, Tove, Patel, Raj'],
])(
  'more people with their last name first, under %s: %s',
  (heading, hidden) => {
    for (const login of ['rpatel', 'mokonkwo']) {
      expect(asked(heading, 'name', hidden, login)).toEqual([
        `username: ${login}`,
      ]);
    }
    expect(asked(heading, 'name', hidden, 'Raj Patel')).toEqual([
      'whole: Raj Patel',
    ]);
  },
);

describe('the last 4 digits', () => {
  test.each([
    // Already cut in the file.
    ['Card number', 'card', '****7014 exp 12/27', '7014'],
    ['Card number', 'card', '****7014 12/27', '7014'],
    ['Card number', 'card', 'Visa ****7014; MC ****8822', '7014'],
    ['Card number', 'card', 'Visa ****7014; MC ****8822', '8822'],
    ['Card number', 'card', 'Visa 7014, Amex 8822', '7014'],
    ['Payment', '', 'Visa 7014 / Amex 8822', '7014'],
    // Next to an email address.
    [
      'Emergency contact',
      'email',
      'Mary Okonkwo, mokon@example.com, 212-555-0143',
      '0143',
    ],
    ['Ref', 'email', 'mokon@example.com 123-45-6789', '6789'],
    // Next to a name.
    ['Employee', 'name', 'Mary Okonkwo (4823917)', '3917'],
    ['Employee', 'name', 'Mary Okonkwo HF-4823917', '3917'],
    ['Employee', 'name', 'Okonkwo, Mary [4823917]', '3917'],
    ['Patient', 'name', 'OKONKWO^MARY MRN 4823917', '3917'],
    ['Cardholder', 'name', 'Mary Okonkwo 4539110430909134 12/27', '9134'],
    ['Cardholder', 'name', 'Mary Okonkwo 4539 1104 3090 9134 12/27', '9134'],
    ['Employee', 'name', 'Mary Okonkwo 4539110430909135', '9135'],
    // Next to a number that is cut.
    ['member_id', 'id', 'Visa 7014, 4823917', '3917'],
    ['member_id', 'id', 'Visa 7014, 4823917', '7014'],
    ['Mobile', 'phone', '****0142, 555-0188', '0188'],
    ['member_id', 'id', '4823917: ****7014', '3917'],
    ['Mobile', 'phone', '555-0142 - ****7014', '0142'],
    ['Payment', '', '2125550143 Visa ****7014', '0143'],
    ['Card number', 'card', '****8822, 4539110430909135', '9135'],
    // Two numbers with "/" in between.
    ['Mobile', 'phone', '212-555-0143/212-555-0187', '0143'],
    ['Mobile', 'phone', '212-555-0143/212-555-0187', '0187'],
    ['Mobile', 'phone', '2125550143 / 2125550187', '0143'],
    ['Mobile', 'phone', '212-555-0143/0187', '0143'],
    ['Mobile', 'phone', '212-555-0143/0187', '0187'],
  ])('%s (%s): "%s" ends in %s', (heading, found, hidden, last) => {
    expect(asked(heading, found, hidden, `ending in ${last}`)).toEqual([
      `last4: ${last}`,
    ]);
  });

  test.each([
    ['Cardholder', 'name', 'Mary Okonkwo 4539 1104 3090 9134 12/27', '1227'],
    ['Card number', 'card', '****7014 exp 12/27', '1227'],
    ['Card number', 'card', '4111 1111 1111 1111 12/27; ****7014', '1227'],
    ['Ref', 'id', '4111 1111 1111 1111 12/27 & ****7014 12/27', '1227'],
    ['Ref', 'id', '4111 1111 1111 1111 exp 12/27, AB-778-899', '1227'],
    // A date has none.
    ['Employee', 'name', 'Mary Okonkwo 2027-05-03', '0503'],
    ['Employee', 'name', 'Mary Okonkwo 20270503', '0503'],
    ['Employee', 'name', 'Mary Okonkwo 04261967', '1967'],
    ['Employee', 'name', 'Mary Okonkwo 26041967', '1967'],
    ['Notes', 'text', 'Visa 2027, approved', '2027'],
    ['Employee', 'name', 'Mary Okonkwo, room 4823', '4823'],
  ])('%s (%s): "%s" does not end in %s', (heading, found, hidden, last) => {
    expect(asked(heading, found, hidden, `ending in ${last}`)).toEqual([]);
  });
});

test.each([
  'zzork & bpatel',
  'zzork and bpatel',
  'zzork + bpatel',
  'zzork AND bpatel',
])('more logins in a cell: %s', (hidden) => {
  for (const login of ['zzork', 'bpatel']) {
    expect(asked('Username', 'id', hidden, `/home/${login}`)).toEqual([
      `whole: ${login}`,
    ]);
  }
});

test.each([
  'OKONKWO^MARY 4823917',
  'OKONKWO^MARY 04/26/1967',
  '4823917^OKONKWO^MARY',
  '4823917^^OKONKWO^MARY',
  'OKONKWO^MARY^^DR 4823917',
  '4823917^^^HOSP^MR~OKONKWO^MARY',
])('a name of another system, next to a number: %s', (hidden) => {
  expect(asked('Patient', 'name', hidden, 'mokonkwo')).toEqual([
    'username: mokonkwo',
  ]);
  expect(asked('Patient', 'name', hidden, 'Okonkwo rang')).toEqual([
    'part: Okonkwo',
  ]);
});

test.skipIf(process.env.TOOL)('long cells take no time', () => {
  const start = performance.now();
  for (const one of [
    '^a',
    'a^1',
    '1/2 ',
    '4111 ',
    '& ',
    'Ann, ',
    '**** 1 ',
    '*',
    '.',
  ]) {
    asked('Owner', 'name', one.repeat(30_000 / one.length), 'x');
  }
  expect(performance.now() - start).toBeLessThan(5000);
});

test.each([
  ['Garcia Lopez, Maria, Patel, Raj', 'mgarcia'],
  ['Garcia Lopez, Maria, Patel, Raj', 'rpatel'],
  ['Okonkwo, Mary, Garcia Lopez, Maria', 'mgarcia'],
])('a last name of two words among more people: %s, %s', (hidden, login) => {
  expect(asked('Owner', 'name', hidden, login)).toEqual([`username: ${login}`]);
  expect(asked('Phone', 'phone', `${hidden} 212-555-0143`, login)).toEqual([
    `username: ${login}`,
  ]);
});
test('four people with whole names stay four', () => {
  const hidden = 'Ann Garrick, Bo Quimby, Raj Patel, Tove Pell';
  expect(asked('Owner', 'name', hidden, 'bgarrick')).toEqual([]);
});

test.each([
  ['Black & Decker', 'Black'],
  ['Sales and Marketing', 'Marketing'],
  ['blue and green', 'green'],
])('words among IDs that are no logins: %s', (hidden, cell) => {
  expect(asked('Account', 'id', hidden, cell)).toEqual([]);
});

test('one word in square brackets', () => {
  expect(
    asked('Contact', 'phone', '[Mimi] & 212-555-0143', 'Mimi rang'),
  ).toEqual(['whole: Mimi']);
});

test.each(['desk/desk', 'home / VIP', 'home/x204', 'VIP/4823917'])(
  'the check goes on after a cell with only words that are no name: %s',
  (hidden) => {
    expect(asked('Owner', 'name', hidden, 'Leeds')).toEqual([]);
    expect(asked('Contact', 'phone', hidden, 'Leeds')).toEqual([]);
  },
);
