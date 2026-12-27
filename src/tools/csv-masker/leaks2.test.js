import { describe, expect, test } from 'vitest';
import { maskText } from './testPlan.js';

// What a second, fresh breaker got past the check, and its false alarms.

const inCsv = (text) => `"${text.replaceAll('"', '""')}"`;
// The matches of one kept column next to a hidden one. all: the hidden cells.
function matchesFor(heading, all, cells, use = 'mask') {
  const { matches, problem } = maskText(
    `${heading},Note\n${[all]
      .flat()
      .map((one) => `${inCsv(one)},\n`)
      .join('')}${[cells]
      .flat()
      .map((one) => `,${inCsv(one)}\n`)
      .join('')}`,
    [{ name: heading, use, word: 'Zz' }, 'Note'],
  );
  expect(problem).toBeUndefined();
  return matches;
}
const textsFor = (...all) => matchesFor(...all).map(({ text }) => text);

describe('one odd value does not turn off the search for names', () => {
  test.each(['someone@example.com', 'reception 212-555-0142', '192.168.1.20'])(
    'with "%s" in the column',
    (odd) => {
      expect(
        textsFor(
          'Contact',
          ['Dr. Achterberg', 'Hollingsworth, B', 'Etxeberria M.', odd],
          ['call Achterberg', 'Hollingsworth rang', 'see Etxeberria'],
        ),
      ).toEqual(['Achterberg', 'Hollingsworth', 'Etxeberria']);
    },
  );
});

test.each([
  ['212-555-0111', 'call 212-555-0111x22'],
  ['212-555-0114', '212-555-0114ext22'],
  ['+1 (212) 555-0112', '(212) 555-0112x204'],
  ['212-555-0134', '555-0134x4'],
])(
  'a phone number with its extension stuck to it: %s in "%s"',
  (hidden, cell) => {
    expect(matchesFor('Phone', hidden, cell)).toHaveLength(1);
  },
);

test.each([
  'jd1984',
  'mo2',
  'j1234',
  'ab123',
  'kd7',
  'okw1',
  'jdk22',
  'k.b22',
  'jd_84',
])('the login "%s" of a hidden email address', (login) => {
  expect(textsFor('Email', `${login}@example.com`, login)).toEqual([login]);
});

test.each([
  'D.O.B.',
  'd.o.b',
  'D O B',
  'DoB (dd/mm/yyyy)',
  'Bdate',
  'B-day',
  'Geburtsdatum',
  'Geboortedatum',
  'Date de naissance',
  'Fecha de nacimiento',
  'Data di nascita',
])('birth dates under "%s"', (heading) => {
  expect(
    textsFor(
      heading,
      ['03/04/1987', '28/02/1990'],
      ['03/04/1987', '28 Feb 1990'],
    ),
  ).toHaveLength(2);
});

test.each(['87-08-14', '87/08/14', '87.08.14'])(
  'a birth date with its short year in front: "%s"',
  (cell) => {
    expect(matchesFor('Date of birth', '14/08/1987', cell)).toHaveLength(1);
  },
);

test.each([
  ['Contact no', '2125550142', 'call 212-555-0142'],
  ['Contact number', '2125550142', 'call 212-555-0142'],
  ['Customer', '2125550142', '(212) 555-0142 z'],
  ['Thing', '2125550142', 'call 212-555-0142'],
])('AC-71: under "%s" a whole phone number is one', (heading, hidden, cell) => {
  expect(matchesFor(heading, [hidden, 'Bo Yang'], cell)).toMatchObject([
    { value: 'phone', canAnswer: false },
  ]);
});

test.each([
  ['Parents', 'mum: Sunita, dad: Vikram', 'Vikram'],
  ['Parents', 'mum: Sunita, dad: Vikram', 'Sunita'],
  ['Parent', 'Ngozi (mum) Kwame (dad)', 'Kwame'],
  ['Patient', 'Rabinowitz (Dov)', 'Dov'],
  ['Patient', 'Kateryna (Katya) Shevchenko', 'Katya'],
  ['Patient', 'Tindall:Milo', 'Tindall'],
])('under "%s", "%s" has "%s" in it', (heading, hidden, name) => {
  expect(textsFor(heading, hidden, `${name} rang`)).toEqual([name]);
});

test.each([
  ['Member ID', 'AC-774123-7', '7741237'],
  ['Policy', 'PL-204413', '204413'],
  ['Badge', 'PL-204413', '204413'],
])('the digits of an ID under "%s": %s is %s', (heading, hidden, cell) => {
  expect(matchesFor(heading, hidden, cell)).toHaveLength(1);
});

test('card endings with a word behind them', () => {
  expect(
    textsFor(
      'Card',
      ['6011111111111117', '5200828282828210'],
      ['1117 (Discover)', '8210 / Visa', '1234'],
    ),
  ).toEqual(['1117', '8210']);
});

test('a phone number without its area code, behind another number', () => {
  expect(matchesFor('Phone', '212-555-0132', 'room 5 555-0132')).toHaveLength(
    1,
  );
});

test.each([
  ['1st name', '2nd name'],
  ['Known as', 'Surname'],
])('a username from "%s" and "%s"', (first, last) => {
  const own = { use: 'mask', found: 'name' };
  const { matches } = maskText(
    `${first},${last},login\nIngeborg,Halvorsen,ihalvorsen\n`,
    [{ name: first, ...own }, { name: last, ...own }, 'login'],
  );
  expect(matches.map(({ text }) => text)).toEqual(['ihalvorsen']);
});

describe('false alarms', () => {
  test.each([
    ['Front desk', 'front door'],
    ['Not provided', 'not provided yet'],
    ['No contact', 'no contact'],
    ['Same as above', 'same day'],
    ['Previous tenant', 'previous visit'],
    ['Lindqvist family', 'family visit'],
    ['Ann Lee - Manager', 'ask the manager'],
    ['Ann Lee (mother)', 'mother rang'],
  ])('"%s" says nothing about "%s"', (hidden, cell) => {
    const kinds = matchesFor('Contact', [hidden, 'Bo Yang'], cell).map(
      ({ kind }) => kind,
    );
    expect(kinds.filter((kind) => kind !== 'whole')).toEqual([]);
  });

  test.each([
    'Close',
    'Bill',
    'Free',
    'Order',
    'Head',
    'Glass',
    'Frank',
    'Austin',
    'Paris',
    'London',
  ])('"%s" is also an everyday word', (name) => {
    expect(matchesFor('Last name', name, name)).toMatchObject([
      { kind: 'common' },
    ]);
  });

  test('one odd ID does not make a column of IDs into phone numbers', () => {
    const { found } = maskText(
      'Member ID\n12.345.679-B\n1234567\n12-345-678-90\n',
      ['Member ID'],
    );
    expect(found['Member ID']).toBe('id');
  });
});
