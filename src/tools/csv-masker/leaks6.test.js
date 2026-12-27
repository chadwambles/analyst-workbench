import { describe, expect, test } from 'vitest';
import { maskText } from './testPlan.js';

// What a fifth breaker got past the check, and its untrue labels.

const inCsv = (text) => `"${text.replaceAll('"', '""')}"`;
// rows: [hidden cell, kept cell].
function matchesFor(heading, rows) {
  const { matches, problem } = maskText(
    `${inCsv(heading)},Other\n${rows.map((cells) => `${cells.map(inCsv).join(',')}\n`).join('')}`,
    [{ name: heading, use: 'mask', word: 'Zz' }, 'Other'],
  );
  expect(problem).toBeUndefined();
  return matches;
}
const one = (heading, hidden, cell) =>
  matchesFor(heading, [
    [hidden, ''],
    ['', cell],
  ]);

describe('headings that say last or first name', () => {
  test.each([
    'Nachname',
    'Familienname',
    'Zuname',
    'Achternaam',
    'Nom',
    'Nom de famille',
    'Apellidos',
    'Primer Apellido',
    'Apellido Paterno',
    'Cognome',
    'Sobrenome',
    'Apelido',
    'Nazwisko',
    'Efternavn',
    'Etternavn',
    'Efternamn',
    'Soyad',
    'Příjmení',
    'Last',
    'LAST_NM',
    'Emp Last',
    'PatLast',
    'Last (Legal)',
    'First',
    'Prénom',
    'Vorname',
  ])('%s', (heading) => {
    const { found } = maskText(`${heading}\nMüller\nMontgomery-Hughes\n`, [
      heading,
    ]);
    expect(found[heading]).toBe('name');
  });

  test.each(['Last seen', 'Last updated', 'First visit', 'Nom du produit'])(
    'not %s',
    (heading) => {
      const { found } = maskText(`${heading}\nblue\ngreen\n`, [heading]);
      expect(found[heading]).toBe('');
    },
  );

  test('so half of the name is found', () => {
    expect(
      one('Nachname', 'Montgomery-Hughes', '4200 Montgomery'),
    ).toMatchObject([{ kind: 'part', text: 'Montgomery' }]);
  });
});

describe('numbers that a program saved with ".0"', () => {
  test.each([
    ['Member ID', '88421397.0', '1397', 'last4'],
    ['Member ID', '88421397.0', '1397.0', 'last4'],
    ['Member ID', '1042.0', '1042', 'last4'],
    ['Phone', '2125550142.0', 'call 555-0142', 'tail'],
    ['Phone', '2125550142.0', '+12125550142', 'whole'],
  ])('%s %s and %s', (heading, hidden, cell, kind) => {
    expect(one(heading, hidden, cell)).toMatchObject([{ kind }]);
  });

  test('the zero is no digit of it', () => {
    expect(one('Member ID', '88421397.0', '3970')).toEqual([]);
  });
});

test.each(['jmueller', 'muellerj', 'jmuller'])(
  '"%s" from a name in two columns',
  (username) => {
    const { matches } = maskText(
      `First Name,Last Name,Login\nJürgen,Müller,${username}\n`,
      [
        { name: 'First Name', use: 'mask', word: 'Aa' },
        { name: 'Last Name', use: 'mask', word: 'Bb' },
        'Login',
      ],
    );
    expect(matches).toMatchObject([{ kind: 'username', text: username }]);
  },
);

test.each([
  '{"brand":"visa","last4":"4242"}',
  'last4: 4242',
  'last-4: 4242',
  'card_last4=4242',
  'PURCHASE 04/03 LIDL CARD 4242 DE',
  'paid with Visa #4242',
])('the last 4 digits of a card in "%s"', (cell) => {
  expect(one('Card Number', '4242424242424242', cell)).toMatchObject([
    { kind: 'last4', text: '4242' },
  ]);
});

test.each(['card payment of 4242', 'discard 4242'])('not in "%s"', (cell) => {
  expect(
    matchesFor('Card Number', [
      ['4242424242424242', ''],
      ['', cell],
      ['', 'cash'],
      ['', 'cash'],
    ]),
  ).toEqual([]);
});

test.each([
  ['OKONKWO_88421397.pdf', ['OKONKWO', '88421397']],
  ['88421397-okonkwo.pdf', ['88421397', 'okonkwo']],
])('a whole ID next to a name in "%s" is a match of its own', (cell, texts) => {
  const { matches } = maskText(
    `Patient,MRN,File\nMary Okonkwo,88421397,scan\nRaj Patel,77312204,${cell}\n`,
    [
      { name: 'Patient', use: 'mask', word: 'Aa' },
      { name: 'MRN', use: 'mask', word: 'Bb' },
      'File',
    ],
  );
  expect(matches.map(({ text }) => text).sort()).toEqual(texts.sort());
  expect(matches.map(({ kind }) => kind).sort()).toEqual(['part', 'whole']);
});

test('"Okonkwo/Ifeoma" is one name', () => {
  expect(one('Worker', 'Okonkwo/Ifeoma', 'Okonkwo team')).toMatchObject([
    { kind: 'part', text: 'Okonkwo' },
  ]);
});
